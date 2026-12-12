'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function BusinessIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="14" x="2" y="7" rx="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  );
}

function PreferencesIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3" />
      <path d="M14 2v4M8 10v4M16 18v4" />
    </svg>
  );
}

interface RailLink {
  href: string;
  label: string;
  icon: (props: { className?: string }) => React.ReactElement;
}

const MAIN_LINKS: RailLink[] = [
  { href: '/calendar', label: 'Calendar', icon: CalendarIcon },
  { href: '/business', label: 'Business', icon: BusinessIcon },
];

const BOTTOM_LINKS: RailLink[] = [
  { href: '/preferences', label: 'Preferences', icon: PreferencesIcon },
];

function RailButton({ link, active }: { link: RailLink; active: boolean }) {
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      title={link.label}
      aria-label={link.label}
      aria-current={active ? 'page' : undefined}
      className={
        active
          ? 'rounded-xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
          : 'rounded-xl p-3 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
      }
    >
      <Icon className="h-5 w-5" />
      <span className="sr-only">{link.label}</span>
    </Link>
  );
}

/** Fixed left icon rail: logo → calendar, business; preferences pinned to the bottom. */
export function AppRail() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-zinc-200 bg-white py-3 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <Link
        href="/calendar"
        title="Bookwise"
        aria-label="Bookwise home"
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm"
      >
        B<span className="sr-only">Bookwise</span>
      </Link>

      {MAIN_LINKS.map((link) => (
        <RailButton key={link.href} link={link} active={pathname.startsWith(link.href)} />
      ))}

      <div className="mt-auto flex flex-col gap-1">
        {BOTTOM_LINKS.map((link) => (
          <RailButton key={link.href} link={link} active={pathname.startsWith(link.href)} />
        ))}
      </div>
    </nav>
  );
}
