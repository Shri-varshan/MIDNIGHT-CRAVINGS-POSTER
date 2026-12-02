'use client';

import { useParams } from 'next/navigation';
import { PosterStudioEditor } from '@/components/poster-editor';

export default function PosterEditorPage() {
  const params = useParams();
  return <PosterStudioEditor mode="poster" entityId={params.id as string} />;
}
