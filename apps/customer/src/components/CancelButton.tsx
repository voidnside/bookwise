'use client';

import { useActionState, useEffect, useState } from 'react';
import { type CancelFormState, cancelAppointment } from '@/lib/actions/booking';

export function CancelButton({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<CancelFormState, FormData>(
    cancelAppointment,
    {},
  );
  const [armed, setArmed] = useState(false);

  // Auto-disarm if the customer hesitates.
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);

  if (state.done) {
    return (
      <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
        Your appointment has been cancelled. The time is available again.
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <p
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
          role="alert"
        >
          {state.error}
        </p>
      )}
      <button
        type={armed ? 'submit' : 'button'}
        disabled={pending}
        onClick={
          armed
            ? undefined
            : (e) => {
                e.preventDefault();
                setArmed(true);
              }
        }
        className={
          armed
            ? 'rounded-lg border border-red-400 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-500/50 dark:bg-red-500/15 dark:text-red-300'
            : 'rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-500/40 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-500/10'
        }
      >
        {pending ? 'Cancelling…' : armed ? 'Confirm — cancel appointment' : 'Cancel appointment'}
      </button>
    </form>
  );
}
