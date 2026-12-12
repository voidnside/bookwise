import type { Metadata } from 'next';
import Link from 'next/link';
import { BUSINESS_URL } from '@/lib/urls';

export const metadata: Metadata = { title: 'Features' };

const SECTIONS = [
  {
    title: 'Availability that is always right',
    body: 'Bookwise never stores pre-computed slots. Every time a customer opens your page, availability is calculated fresh from your weekly hours, one-off closures, the service duration, lead time, and booking window. Change your hours and the next visitor sees the change immediately.',
    points: [
      'Slot grid from 5 to 60 minutes',
      'Lead time and booking window you control',
      'Full-day and partial-day closures',
      'Past times and full days disappear automatically',
    ],
  },
  {
    title: 'Double-bookings are impossible',
    body: 'Race conditions are handled at the database level, not with hopeful application checks. A Postgres exclusion constraint makes it physically impossible for two confirmed appointments to overlap — even if two customers submit the same slot at the exact same millisecond. The loser simply sees "that time was just booked".',
    points: [
      'Database-level guarantee, not an app-level check',
      'Back-to-back appointments allowed',
      'Cancelled bookings immediately free their slot',
    ],
  },
  {
    title: 'Booking without friction',
    body: 'Customers do not create an account. They choose a service, pick a time, type their name and email, and book. Fewer steps means more completed bookings.',
    points: [
      'No signup, no password, no email confirmation loop',
      'Availability re-checked on the server at submit time',
      'Every booking gets a private manage link',
    ],
  },
  {
    title: 'Timezones and daylight saving, handled',
    body: 'Your hours are stored as local wall-clock times and appointments as UTC instants. When daylight saving starts or ends, your 9:00 opening stays 9:00 — including on the day the clock jumps.',
    points: [
      'Any IANA timezone',
      'DST gaps and repeated hours covered by tests',
      'Customers see times in your timezone',
    ],
  },
  {
    title: 'A dashboard that runs your book',
    body: 'See upcoming appointments grouped by day, cancel in one click, manage services and prices, edit weekly hours, mark time off, and tune your booking rules — slot interval, lead time, and how far ahead customers can book.',
    points: [
      'Upcoming and recently-cancelled appointments',
      'Services with duration, price, and active toggles',
      'One-click share/copy of your booking link',
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">Features</h1>
        <p className="mx-auto mt-4 max-w-2xl text-zinc-600">
          The scheduling fundamentals, done properly — so your calendar stays correct while you
          work.
        </p>
      </div>

      <div className="mt-14 space-y-10">
        {SECTIONS.map((s) => (
          <section
            key={s.title}
            className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm"
          >
            <h2 className="text-xl font-bold tracking-tight">{s.title}</h2>
            <p className="mt-3 text-zinc-600">{s.body}</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {s.points.map((p) => (
                <li key={p} className="flex items-start gap-2 text-sm text-zinc-700">
                  <span className="mt-0.5 font-bold text-indigo-600" aria-hidden>
                    ✓
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-14 rounded-2xl bg-indigo-600 p-8 text-center text-white">
        <h2 className="text-2xl font-bold">Ready to open your calendar?</h2>
        <p className="mx-auto mt-2 max-w-md text-indigo-100">
          Create your booking page, add your services, and share the link.
        </p>
        <Link
          href={`${BUSINESS_URL}/signup`}
          className="mt-6 inline-block rounded-lg bg-white px-6 py-3 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
        >
          List your business — free
        </Link>
      </div>
    </div>
  );
}
