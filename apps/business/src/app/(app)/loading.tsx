/** Route-level skeleton shown while the calendar/business page streams in. */
export default function AppLoading() {
  return (
    <div className="flex h-full flex-1 flex-col gap-4 p-4" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="flex items-center justify-between">
        <div className="h-7 w-52 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
        <div className="h-8 w-64 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
      </div>
      <div
        className="min-h-0 flex-1 animate-pulse rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0, transparent 55px, rgb(228 228 231 / 0.6) 55px, rgb(228 228 231 / 0.6) 56px)',
        }}
      />
    </div>
  );
}
