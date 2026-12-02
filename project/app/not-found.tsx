import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Flame, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-100 px-4">
      <div className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-yellow-400 text-zinc-950">
          <Flame aria-hidden="true" className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-white">404 — Page not found</h1>
          <p className="text-sm text-zinc-400">
            The poster, template, or page you requested could not be found.
          </p>
        </div>
        <div className="pt-2">
          <Link href="/">
            <Button className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold">
              <Home aria-hidden="true" className="h-4 w-4 mr-2" /> Back to Studio Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
