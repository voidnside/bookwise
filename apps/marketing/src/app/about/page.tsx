import type { Metadata } from 'next';
import Link from 'next/link';
import { BUSINESS_URL } from '@/lib/urls';

export const metadata: Metadata = { title: 'About' };

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-4xl font-bold tracking-tight">About Bookwise</h1>

      <div className="mt-8 space-y-5 leading-relaxed text-zinc-700">
        <p>
          Bookwise exists because booking an appointment with a local business is still too often a
          phone call, a message thread, or a game of chance. Customers want to see when something is
          open and book it in seconds. Businesses want a calendar that stays correct without
          babysitting it.
        </p>
        <p>
          So Bookwise does two things well: it computes <em>real-time availability</em> from a
          business&apos;s own hours and bookings — no stale slot tables — and it makes{' '}
          <em>double-bookings structurally impossible</em> by enforcing the rule at the database
          level. Customers book without accounts; owners get a dashboard for services, hours,
          closures, and appointments.
        </p>
        <p>
          Under the hood it is a deliberate stack: Next.js, TypeScript, PostgreSQL with a GiST
          exclusion constraint, Drizzle ORM, and a pure, heavily tested availability engine that
          handles timezones and daylight-saving transitions correctly.
        </p>
      </div>

      <div className="mt-10 rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="font-semibold">For business owners</h2>
        <p className="mt-2 text-sm text-zinc-600">
          Creating an account takes about a minute, and your booking page is live as soon as you add
          your first service.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href={`${BUSINESS_URL}/signup`}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            List your business
          </Link>
          <Link
            href={`${BUSINESS_URL}/login`}
            className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:border-zinc-400"
          >
            Owner login
          </Link>
        </div>
      </div>
    </div>
  );
}
