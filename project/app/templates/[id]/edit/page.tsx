'use client';

import { useParams } from 'next/navigation';
import { PosterStudioEditor } from '@/components/poster-editor';

export default function TemplateEditorPage() {
  const params = useParams();
  return <PosterStudioEditor mode="template" entityId={params.id as string} />;
}
