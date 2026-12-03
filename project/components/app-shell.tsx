'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-mongo';
import { PosterFontLoader } from '@/lib/fonts';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Flame,
  LayoutDashboard,
  Images,
  FileStack,
  Library,
  Sparkles,
  Palette,
  CalendarClock,
  Trash2,
  History,
  Users,
  Settings,
  LogOut,
  Loader2,
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';

const DAILY_NAV = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/templates', label: 'Templates', icon: Images },
  { href: '/import', label: 'Reuse Other Poster', icon: Sparkles },
  { href: '/posters', label: 'My Posters', icon: FileStack },
  { href: '/library', label: 'Food Photos', icon: Library },
  { href: '/branding', label: 'Branding', icon: Palette },
];

const EXTRA_NAV = [
  { href: '/schedule', label: 'Scheduling', icon: CalendarClock },
  { href: '/trash', label: 'Trash', icon: Trash2 },
  { href: '/history', label: 'Activity', icon: History },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  children,
  fullBleed = false,
}: {
  children: ReactNode;
  fullBleed?: boolean;
}) {
  const { loading, profile, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const secondaryRoutes = ['/schedule', '/trash', '/history', '/settings', '/users'];
  const onSecondaryRoute = secondaryRoutes.some((r) => pathname.startsWith(r));

  useEffect(() => {
    if (!loading && !profile) router.replace('/login');
  }, [loading, profile, router]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  if (loading || !profile) {
    return (
      <div role="status" aria-live="polite" className="min-h-screen flex items-center justify-center bg-zinc-950">
        <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-yellow-400" />
        <span className="sr-only">Loading Midnight Cravings Studio...</span>
      </div>
    );
  }

  const extraItems =
    profile.role === 'admin'
      ? [...EXTRA_NAV, { href: '/users', label: 'Team Accounts', icon: Users }]
      : EXTRA_NAV;

  const showMore = moreOpen || onSecondaryRoute;

  const initials = (profile.name || 'MC')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const sidebarBody = (
    <>
      <div className="flex items-center justify-between px-5 h-16 border-b border-zinc-800/80">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-yellow-400 text-zinc-950 shadow-sm">
            <Flame className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="font-bold text-white text-sm tracking-tight">Midnight Cravings</p>
            <p className="text-[11px] text-yellow-400/90 font-medium">AI Poster Studio</p>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-zinc-400 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {DAILY_NAV.map((item) => {
          const active =
            pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-yellow-400 text-zinc-950 font-semibold shadow-sm'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100'
              )}
            >
              <item.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}

        <div className="pt-3 mt-3 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={showMore}
            className="flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/70 transition-colors"
          >
            <span>More Tools</span>
            <ChevronDown
              aria-hidden="true"
              className={cn('h-3.5 w-3.5 transition-transform', showMore && 'rotate-180')}
            />
          </button>
          {showMore && (
            <div className="mt-1 space-y-0.5">
              {extraItems.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'bg-yellow-400 text-zinc-950 font-semibold shadow-sm'
                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                    )}
                  >
                    <item.icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      <div className="border-t border-zinc-800/80 p-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Account menu for ${profile.name}`}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-zinc-900 transition-colors"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-yellow-400/20 text-yellow-400 text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-100">{profile.name}</p>
                <p className="truncate text-[11px] text-zinc-500">{profile.phone}</p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side="top"
            className="w-56 bg-zinc-900 border-zinc-800 text-zinc-200"
          >
            <DropdownMenuLabel className="flex items-center justify-between">
              <span className="truncate">{profile.name}</span>
              <Badge
                variant="secondary"
                className="bg-yellow-400/20 text-yellow-300 border-0 text-[10px]"
              >
                {profile.role === 'admin' ? 'Admin' : 'Client Manager'}
              </Badge>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-zinc-800" />
            <DropdownMenuItem asChild className="cursor-pointer focus:bg-zinc-800">
              <Link href="/settings">
                <Settings className="h-4 w-4 mr-2" /> Account settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => signOut()}
              className="text-red-400 focus:text-red-300 focus:bg-zinc-800 cursor-pointer"
            >
              <LogOut className="h-4 w-4 mr-2" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-zinc-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-yellow-400 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-zinc-950 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <PosterFontLoader />

      {/* Mobile header bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between h-14 px-4 bg-zinc-950 text-white border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-yellow-400 text-zinc-950">
            <Flame aria-hidden="true" className="h-4 w-4" />
          </div>
          <span className="font-bold text-sm">Midnight Cravings</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 text-zinc-300 hover:text-white"
          aria-label="Open menu"
          aria-expanded={mobileOpen}
        >
          <Menu aria-hidden="true" className="h-5 w-5" />
        </button>
      </header>

      {/* Desktop sidebar */}
      <aside aria-label="Studio sidebar" className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-60 flex-col bg-zinc-950 text-zinc-300 border-r border-zinc-800">
        {sidebarBody}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="lg:hidden fixed inset-0 z-50 flex"
        >
          <div className="fixed inset-0 bg-black/60" aria-hidden="true" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col bg-zinc-950 text-zinc-300">
            {sidebarBody}
          </aside>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="lg:pl-60 outline-none">
        {fullBleed ? (
          children
        ) : (
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 sm:py-8">{children}</div>
        )}
      </main>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {action && <div className="flex items-center gap-2 flex-wrap">{action}</div>}
    </div>
  );
}

export function ShellButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-semibold"
    >
      {children}
    </Button>
  );
}
