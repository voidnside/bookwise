'use client';

import { type ReactNode, useActionState, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { setFormDirty } from '@/lib/unsavedChanges';

export interface ActionState {
  error?: string;
  ok?: boolean;
  message?: string;
}

/**
 * Thin client wrapper around a state-returning server action. Shows validation
 * errors inline, success as a toast (with scroll-into-view for long forms),
 * a pending affordance on the submit button, and an unsaved-changes warning.
 */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** Called once when the action completes successfully (e.g. close a panel). */
  onSuccess?: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const { toast } = useToast();
  const [dirty, setDirty] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const seen = useRef<ActionState | null>(null);
  const formId = useRef(Symbol('action-form'));

  // Publish dirty state to the shared navigation guard.
  useEffect(() => {
    setFormDirty(formId.current, dirty);
    return () => setFormDirty(formId.current, false);
  }, [dirty]);

  // New action result → clear dirty, toast success, reveal inline error.
  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    setDirty(false);
    if (state.ok && state.message) toast(state.message);
    if (state.ok && onSuccess) onSuccess();
    if (state.error) errorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [state, toast, onSuccess]);

  // Warn before closing/navigating the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  return (
    <form
      action={formAction}
      className={className}
      onChange={() => setDirty(true)}
      onSubmit={() => setDirty(true)}
    >
      {state.error && (
        <p
          ref={errorRef}
          className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-400"
          role="alert"
        >
          {state.error}
        </p>
      )}
      {dirty && !pending && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
          Unsaved changes
        </p>
      )}
      <fieldset disabled={pending} data-pending={pending || undefined} className="contents">
        {children}
      </fieldset>
    </form>
  );
}
