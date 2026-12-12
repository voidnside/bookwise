'use client';

import { useState } from 'react';

interface PriceInputProps {
  /** Stored price in cents; the field itself edits dollars. */
  defaultDollars?: number | null;
  name?: string;
  placeholder?: string;
  /** Unique id so the surrounding <label htmlFor> can reference it. */
  id?: string;
}

/** Price field with a live "→ $35.00" preview so the unit is never ambiguous. */
export function PriceInput({
  defaultDollars,
  name = 'priceCents',
  placeholder,
  id,
}: PriceInputProps) {
  const [value, setValue] = useState(
    defaultDollars === null || defaultDollars === undefined ? '' : String(defaultDollars),
  );

  const parsed = Number.parseFloat(value);
  const showHint = value.trim() !== '' && Number.isFinite(parsed) && parsed >= 0;

  return (
    <>
      <input
        id={id}
        name={name}
        type="number"
        min={0}
        step="0.01"
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
      />
      <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400" aria-live="polite">
        {showHint ? `→ $${parsed.toFixed(2)}` : 'Amount in dollars'}
      </span>
    </>
  );
}
