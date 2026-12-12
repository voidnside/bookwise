'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

interface ConfirmActionButtonProps {
  label: string;
  confirmLabel?: string;
  className?: string;
  /** Extra class for the armed (second-click) state. */
  armedClassName?: string;
  children?: ReactNode;
}

/**
 * Two-step submit button: first click arms it ("Cancel appointment" →
 * "Confirm?"), second click submits. Disarms after 5 seconds. Used for
 * destructive actions (cancel, delete) that have no undo.
 */
export function ConfirmActionButton({
  label,
  confirmLabel,
  className,
  armedClassName,
  children,
}: ConfirmActionButtonProps) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!armed) return;
    timer.current = setTimeout(() => setArmed(false), 5000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [armed]);

  if (!armed) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setArmed(true);
        }}
        className={className}
      >
        {label}
      </button>
    );
  }

  return (
    <button type="submit" className={`${className ?? ''} ${armedClassName ?? ''}`.trim()}>
      {confirmLabel ?? `Confirm — ${label.toLowerCase()}`}
      {children}
    </button>
  );
}
