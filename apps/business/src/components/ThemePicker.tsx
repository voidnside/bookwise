'use client';

import { useState } from 'react';

export type Theme = 'light' | 'dark' | 'system';

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function SystemIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

const OPTIONS: { value: Theme; label: string; hint: string; icon: () => React.ReactElement }[] = [
  { value: 'light', label: 'Light', hint: 'Bright surfaces', icon: SunIcon },
  { value: 'dark', label: 'Dark', hint: 'Easy on the eyes', icon: MoonIcon },
  { value: 'system', label: 'System', hint: 'Match your device', icon: SystemIcon },
];

let systemListener: ((e: MediaQueryListEvent) => void) | null = null;

function applyTheme(theme: Theme): void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (systemListener) {
    mq.removeEventListener('change', systemListener);
    systemListener = null;
  }
  const dark = theme === 'dark' || (theme === 'system' && mq.matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  if (theme === 'system') {
    systemListener = () => applyTheme('system');
    mq.addEventListener('change', systemListener);
  }
}

/** Light / dark / system selector. Persisted in a cookie so SSR renders the right theme. */
export function ThemePicker({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState<Theme>(initial);

  const choose = (value: Theme) => {
    setTheme(value);
    // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API lacks Safari/Firefox support; this is a non-sensitive UI preference.
    document.cookie = `bookwise_theme=${value}; path=/; max-age=31536000; samesite=lax`;
    applyTheme(value);
  };

  return (
    <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
      {OPTIONS.map((option) => {
        const Icon = option.icon;
        const active = theme === option.value;
        return (
          <label
            key={option.value}
            className={`flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 has-[:focus-visible]:ring-offset-2 dark:has-[:focus-visible]:ring-offset-zinc-900 ${
              active
                ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-500 dark:bg-indigo-500/15'
                : 'border-zinc-200 bg-white hover:border-indigo-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-500/50'
            }`}
          >
            <input
              type="radio"
              name="theme"
              value={option.value}
              checked={active}
              onChange={() => choose(option.value)}
              className="sr-only"
            />
            <span
              className={
                active ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-500 dark:text-zinc-400'
              }
            >
              <Icon />
            </span>
            <span className="text-sm font-medium dark:text-zinc-100">{option.label}</span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{option.hint}</span>
          </label>
        );
      })}
    </div>
  );
}
