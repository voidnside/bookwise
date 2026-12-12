'use client';

import { useState } from 'react';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Display order Monday-first.
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export interface HoursRow {
  weekday: number;
  open: string; // HH:MM
  close: string; // HH:MM
  closed?: boolean;
}

interface WeeklyHoursEditorProps {
  rows: HoursRow[]; // one per weekday (0=Sunday)
}

/**
 * Weekly schedule editor. The "Closed" checkbox is authoritative (matching
 * the server contract): when a day is closed its time inputs are disabled and
 * visually dimmed, so a day can never read "Closed + 09:00–19:00" at once.
 */
export function WeeklyHoursEditor({ rows }: WeeklyHoursEditorProps) {
  const byWeekday = new Map(rows.map((r) => [r.weekday, r]));
  const [closed, setClosed] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(rows.map((r) => [r.weekday, r.closed === true])),
  );

  return (
    <div className="space-y-3">
      {DISPLAY_ORDER.map((wd) => {
        const row = byWeekday.get(wd);
        const isClosed = closed[wd] ?? true;
        const disabled = isClosed;
        return (
          <div
            key={wd}
            className="grid grid-cols-[110px_1fr] items-center gap-3 sm:grid-cols-[130px_auto_1fr]"
          >
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              {DAY_NAMES[wd]}
            </span>

            <label
              className={`flex items-center gap-2 text-sm ${isClosed ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-500 dark:text-zinc-400'}`}
            >
              <input
                type="checkbox"
                name={`closed_${wd}`}
                defaultChecked={isClosed}
                onChange={(e) => setClosed((prev) => ({ ...prev, [wd]: e.target.checked }))}
                className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600"
              />
              {isClosed ? 'Closed' : 'Open'}
            </label>

            <div
              className={`flex items-center gap-2 ${disabled ? 'opacity-40' : ''}`}
              aria-hidden={disabled}
            >
              <input
                type="time"
                name={`open_${wd}`}
                defaultValue={row?.open ?? '09:00'}
                step={900}
                disabled={disabled}
                tabIndex={disabled ? -1 : undefined}
                className="rounded-lg border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700"
              />
              <span className="text-zinc-400 dark:text-zinc-500">–</span>
              <input
                type="time"
                name={`close_${wd}`}
                defaultValue={row?.close ?? '17:00'}
                step={900}
                disabled={disabled}
                tabIndex={disabled ? -1 : undefined}
                className="rounded-lg border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-700"
              />
            </div>
          </div>
        );
      })}
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Check <span className="font-medium">Closed</span> to close a day — its hours are ignored.
      </p>
    </div>
  );
}
