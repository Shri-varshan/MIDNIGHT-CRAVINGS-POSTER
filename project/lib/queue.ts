import { connectToDatabase } from './mongodb';
import {
  Activity,
  BackgroundJob,
  FoodImage,
  Poster,
  ScheduledPost,
  Template,
  TrashItem,
} from './models';
import { deleteStoredObject } from './storage';

export interface CleanupSummary {
  purgedPosters: number;
  purgedTemplates: number;
  purgedFoodImages: number;
  skippedRestored: number;
}

/**
 * Permanently purges trashed items whose 30-day retention period has expired.
 * Never deletes items that have been restored (deletedAt === null or TrashItem.restoredAt != null).
 */
export async function runTrashCleanup(now = new Date()): Promise<CleanupSummary> {
  await connectToDatabase();
  const summary: CleanupSummary = {
    purgedPosters: 0,
    purgedTemplates: 0,
    purgedFoodImages: 0,
    skippedRestored: 0,
  };

  const expiredPosters = await Poster.find({
    deletedAt: { $ne: null },
    scheduledPurgeAt: { $lte: now },
  });

  for (const poster of expiredPosters) {
    const restoredRecord = await TrashItem.findOne({
      entityType: 'poster',
      entityId: poster._id,
      restoredAt: { $ne: null },
    }).lean();
    if (restoredRecord) {
      summary.skippedRestored++;
      continue;
    }
    await Poster.deleteOne({ _id: poster._id });
    await TrashItem.updateMany(
      { entityType: 'poster', entityId: poster._id, restoredAt: null },
      { purgedAt: now }
    );
    summary.purgedPosters++;
  }

  const expiredTemplates = await Template.find({
    deletedAt: { $ne: null },
    scheduledPurgeAt: { $lte: now },
  });

  for (const tpl of expiredTemplates) {
    const restoredRecord = await TrashItem.findOne({
      entityType: 'template',
      entityId: tpl._id,
      restoredAt: { $ne: null },
    }).lean();
    if (restoredRecord) {
      summary.skippedRestored++;
      continue;
    }
    await Template.deleteOne({ _id: tpl._id });
    await TrashItem.updateMany(
      { entityType: 'template', entityId: tpl._id, restoredAt: null },
      { purgedAt: now }
    );
    summary.purgedTemplates++;
  }

  const expiredImages = await FoodImage.find({
    deletedAt: { $ne: null },
    scheduledPurgeAt: { $lte: now },
  });

  for (const img of expiredImages) {
    if (img.storageKey) {
      await deleteStoredObject(img.storageKey);
    }
    await FoodImage.deleteOne({ _id: img._id });
    await TrashItem.updateMany(
      { entityType: 'food_image', entityId: img._id, restoredAt: null },
      { purgedAt: now }
    );
    summary.purgedFoodImages++;
  }

  return summary;
}

/**
 * Transitions due scheduled posts to 'reminder_ready' without falsely claiming third-party social publication.
 */
export async function runScheduleReminders(now = new Date()): Promise<number> {
  await connectToDatabase();
  const duePosts = await ScheduledPost.find({
    status: 'scheduled',
    publishAt: { $lte: now },
  });

  let updated = 0;
  for (const post of duePosts) {
    post.status = 'reminder_ready';
    post.history.push({
      action: 'reminder_ready',
      at: now,
      note: 'Scheduled time reached; ready for manual export/publishing (external social integration not configured).',
    });
    await post.save();
    await Poster.updateOne({ _id: post.posterId }, { scheduleStatus: 'reminder_ready' });
    if (post.createdBy) {
      await Activity.create({
        userId: post.createdBy,
        action: 'schedule reminder ready',
        entityType: 'schedule',
        entityId: String(post.posterId),
        entityName: 'Scheduled poster',
        details: `Due at ${post.publishAt.toISOString()} (${post.timezone})`,
      }).catch(() => {});
    }
    updated++;
  }
  return updated;
}

export async function enqueueBackgroundJob(
  type: 'ai_analysis' | 'trash_cleanup' | 'schedule_reminder' | 'bulk_export',
  payload: Record<string, unknown>
) {
  await connectToDatabase();
  return BackgroundJob.create({
    type,
    payload,
    status: 'queued',
    attempts: 0,
    maxAttempts: 3,
    runAt: new Date(),
  });
}
