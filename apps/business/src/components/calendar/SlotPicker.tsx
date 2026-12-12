'use client';

import { useEffect, useRef, useState } from 'react';
import { formatTime, minutesOfDay } from './helpers';

interface SlotPickerProps {
  date: string; // YYYY-MM-DD
  serviceId: string;
  timezone: string;
  value: number | null; // selected start (epoch ms)
  excludeId?: string; // appointment whose slot should stay bookable
  preferredMinutes?: number | null; // prefill: wall-clock minutes since midnight
  onDateChange: (date: string) => void;
  onChange: (startMs: number | null) => void;
}

/**
 * Date + time selects backed by /api/availability. Loads the slot list for
 * the chosen date/service, auto-selects the first start (or the one nearest
 * to `preferredMinutes` when the owner clicked an empty grid slot).
 */
export function SlotPicker({
  date,
  serviceId,
  timezone,
  value,
  excludeId,
  preferredMinutes,
  onDateChange,
  onChange,
}: SlotPickerProps) {
  const [starts, setStarts] = useState<number[] | null>(null);
  const [failed, setFailed] = useState(false);
  const preferredRef = useRef(preferredMinutes);
  preferredRef.current = preferredMinutes;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `value` only seeds the initial selection; refetching on it would loop
  useEffect(() => {
    if (!date || !serviceId) {
      setStarts(null);
      return;
    }
    const cancelled = false;
    setStarts(null);
    setFailed(false);
    const params = new URLSearchParams({ date, serviceId });
    if (excludeId) params.set('exclude', excludeId);
    fetch(`/api/availability?${params}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { starts: number[] }) => {
        if (cancelled) return;
        setStarts(j.starts);
        // Auto-select: nearest to the preferred slot, else the first one.
        const list = j.starts;
        if (list.length === 0) {
          onChange(null);
          return;
        }
        const preferred = preferredRef.current;
        if (preferred == null) {
          if (value === null || !list.includes(value)) onChange(list[0]);
          return;
        }
        let best = list[0];
        let bestDist = Infinity;
        for (const s of list) {
          const dist = Math.abs(minutesOfDay(s, timezone) - preferred);
          if (dist < bestDist) {
            bestDist = dist;
            best = s;
          }
        }
        if (value === null || !list.includes(value)) onChange(best);
      })
      .catch(() => {
        if (!cancelled) {
          setStarts([]);
          setFailed(true);
        }
      });
    // `value` intentionally excluded: it only seeds the initial selection.
  }, [date, serviceId, excludeId, timezone, onChange]);

  const loading = starts === null && !failed;

  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="text-sm">
        <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">Date</span>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">Time</span>
        <select
          required
          value={value ?? ''}
          disabled={loading || starts?.length === 0}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm disabled:opacity-60 dark:border-zinc-700"
        >
          {loading && <option value="">Loading times…</option>}
          {!loading && starts?.length === 0 && (
            <option value="">{failed ? 'Could not load times' : 'No times available'}</option>
          )}
          {starts?.map((s) => (
            <option key={s} value={s}>
              {formatTime(s, timezone)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
