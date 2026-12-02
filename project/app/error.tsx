'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  return (
    <main
      role="alert"
      className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-100 px-4"
    >
      <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
          <AlertTriangle aria-hidden="true" className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-white">Something went wrong</h1>
          <p className="text-sm text-zinc-400">
            {error.message || 'An unexpected error interrupted this view. Your saved work remains safe.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button
            onClick={() => reset()}
            className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4 mr-2" /> Try again
          </Button>
          <Link href="/">
            <Button variant="outline" className="border-zinc-700 text-zinc-200 hover:bg-zinc-800">
              <Home aria-hidden="true" className="h-4 w-4 mr-2" /> Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
