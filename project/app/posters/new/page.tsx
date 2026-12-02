'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell, PageHeader } from '@/components/app-shell';
import { NewPosterDialog } from '@/components/new-poster-dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FilePlus2, Sparkles } from 'lucide-react';
import Link from 'next/link';

export default function NewPosterPage() {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  return (
    <AppShell>
      <PageHeader
        title="New Poster"
        description="Choose a built-in Midnight Cravings template, custom blank canvas, or AI reference import."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
        <Card className="border-zinc-200 hover:border-yellow-400 transition-colors">
          <CardContent className="p-6 space-y-3">
            <FilePlus2 className="h-8 w-8 text-yellow-500" />
            <h2 className="text-lg font-bold text-zinc-900">Method A: Template or Blank Canvas</h2>
            <p className="text-sm text-zinc-500">
              Start from a structured Midnight Cravings template or define custom pixel dimensions.
            </p>
            <Button
              onClick={() => setOpen(true)}
              className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
            >
              Choose template / dimensions
            </Button>
          </CardContent>
        </Card>
        <Card className="border-zinc-200 hover:border-yellow-400 transition-colors">
          <CardContent className="p-6 space-y-3">
            <Sparkles className="h-8 w-8 text-yellow-500" />
            <h2 className="text-lg font-bold text-zinc-900">Method B: AI Reference Poster Import</h2>
            <p className="text-sm text-zinc-500">
              Upload an external poster, detect layers, auto-swap Midnight Cravings branding, and selectively replace promos.
            </p>
            <Link href="/import">
              <Button variant="outline">Open AI Poster Import</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
      <NewPosterDialog
        open={open}
        onClose={() => {
          setOpen(false);
          router.push('/posters');
        }}
      />
    </AppShell>
  );
}
