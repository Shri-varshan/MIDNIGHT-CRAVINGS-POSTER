import mongoose from 'mongoose';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is required to run background worker.');
  process.exit(1);
}

await mongoose.connect(uri);
console.log('[worker] Connected to MongoDB. Polling for Trash purge & Schedule reminders every 60s...');

const Poster = mongoose.models.Poster || mongoose.model('Poster', new mongoose.Schema({}, { strict: false }));
const Template = mongoose.models.Template || mongoose.model('Template', new mongoose.Schema({}, { strict: false }));
const TrashItem = mongoose.models.TrashItem || mongoose.model('TrashItem', new mongoose.Schema({}, { strict: false }));
const ScheduledPost =
  mongoose.models.ScheduledPost || mongoose.model('ScheduledPost', new mongoose.Schema({}, { strict: false }));

async function tick() {
  const now = new Date();
  const expiredPosters = await Poster.find({ deletedAt: { $ne: null }, scheduledPurgeAt: { $lte: now } });
  for (const p of expiredPosters) {
    const restored = await TrashItem.findOne({ entityType: 'poster', entityId: p._id, restoredAt: { $ne: null } });
    if (restored) continue;
    await Poster.deleteOne({ _id: p._id });
    await TrashItem.updateMany({ entityType: 'poster', entityId: p._id, restoredAt: null }, { purgedAt: now });
  }

  const expiredTemplates = await Template.find({ deletedAt: { $ne: null }, scheduledPurgeAt: { $lte: now } });
  for (const t of expiredTemplates) {
    const restored = await TrashItem.findOne({ entityType: 'template', entityId: t._id, restoredAt: { $ne: null } });
    if (restored) continue;
    await Template.deleteOne({ _id: t._id });
    await TrashItem.updateMany({ entityType: 'template', entityId: t._id, restoredAt: null }, { purgedAt: now });
  }

  const dueSchedules = await ScheduledPost.find({ status: 'scheduled', publishAt: { $lte: now } });
  for (const s of dueSchedules) {
    await ScheduledPost.updateOne(
      { _id: s._id },
      {
        $set: { status: 'reminder_ready' },
        $push: { history: { action: 'reminder_ready', at: now, note: 'Reminder triggered by background worker' } },
      }
    );
    await Poster.updateOne({ _id: s.posterId }, { $set: { scheduleStatus: 'reminder_ready' } });
  }
}

await tick();
setInterval(() => {
  tick().catch((err) => console.error('[worker] tick error:', err));
}, 60_000);
