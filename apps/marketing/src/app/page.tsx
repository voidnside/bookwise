import Link from 'next/link';
import { BUSINESS_URL } from '@/lib/urls';

const FEATURES = [
  {
    title: 'Real-time availability',
    body: 'Slots are computed from your working hours, breaks, and existing bookings — always up to date, never stale.',
  },
  {
    title: 'No double-bookings',
    body: 'A database-level guarantee blocks overlapping appointments, even when two customers race for the same slot.',
  },
  {
    title: 'Customers book without accounts',
    body: 'No signups, no passwords. Customers pick a time, enter their name and email, and they are booked.',
  },
  {
    title: 'Private manage-your-booking link',
    body: 'Every booking gets a private link customers can use to view or cancel — no support emails needed.',
  },
  {
    title: 'Timezone-safe scheduling',
    body: 'Hours are stored in your local time and appointments in UTC, so daylight-saving changes never shift your day.',
  },
  {
    title: 'One dashboard for everything',
    body: 'Services, prices, weekly hours, closures, and upcoming appointments — all in one place.',
  },
];

const STEPS = [
  {
    title: '1. Create your page',
    body: 'Sign up with your business name and timezone. Your booking page is ready in under a minute.',
  },
  {
    title: '2. Add services & hours',
    body: 'Set what you offer, how long it takes, what it costs, and when you are open.',
  },
  {
    title: '3. Share your link',
    body: 'Post your booking page anywhere — Instagram, Google, WhatsApp. Customers book themselves.',
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:py-28">
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">
          Appointment booking for local businesses
        </p>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
          Book local services in&nbsp;seconds
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-600">
          See real-time availability, pick a time, and you&apos;re booked. No phone calls, no
          back-and-forth — for customers. No missed bookings, no double-bookings — for businesses.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href={`${BUSINESS_URL}/signup`}
            className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            List your business — free
          </Link>
          <Link
            href="/features"
            className="rounded-lg border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-700 hover:border-zinc-400"
          >
            See how it works
          </Link>
        </div>
        <p className="mt-4 text-sm text-zinc-500">
          Barbers · tutors · studios · salons · any appointment-based business
        </p>
      </section>

      {/* Features */}
      <section className="border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-center text-3xl font-bold tracking-tight">Everything you need</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-zinc-600">
            Bookwise handles the scheduling so you can focus on the work.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border border-zinc-200 bg-zinc-50 p-6">
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-zinc-600">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold tracking-tight">Up and running in 3 steps</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.title} className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
              <h3 className="font-semibold text-indigo-600">{s.title}</h3>
              <p className="mt-2 text-sm text-zinc-600">{s.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link
            href={`${BUSINESS_URL}/signup`}
            className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Get started — it&apos;s free
          </Link>
        </div>
      </section>
    </>
  );
}
