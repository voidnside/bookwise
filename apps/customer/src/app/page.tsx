import Link from 'next/link';
import { MARKETING_URL } from '@/lib/urls';

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Bookwise</p>
      <h1 className="mt-3 max-w-xl text-3xl font-bold tracking-tight">
        You followed a business booking link
      </h1>
      <p className="mt-4 max-w-md text-zinc-600">
        Businesses share their own page address — open the link they gave you to see their services
        and book a time.
      </p>
      <Link
        href={MARKETING_URL}
        className="mt-8 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
      >
        What is Bookwise?
      </Link>
    </main>
  );
}
