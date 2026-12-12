'use client';

import { useEffect } from 'react';

/**
 * Shared registry of forms with unsaved edits. A single capture-phase click
 * guard (mounted once in the app shell) intercepts internal link navigations
 * while any form is dirty and asks for confirmation — covering rail clicks,
 * which `beforeunload` alone cannot catch.
 */
const dirtyForms = new Set<symbol>();

export function setFormDirty(id: symbol, dirty: boolean): void {
  if (dirty) dirtyForms.add(id);
  else dirtyForms.delete(id);
}

export function hasUnsavedChanges(): boolean {
  return dirtyForms.size > 0;
}

export function useUnsavedChangesGuard(): void {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (dirtyForms.size === 0) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank') return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin) return;
      // Same page (e.g. section anchors) — never block.
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (!window.confirm('You have unsaved changes. Leave this page?')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
}
