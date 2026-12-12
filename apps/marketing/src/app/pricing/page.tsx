import type { Metadata } from 'next';
import Link from 'next/link';
import { BUSINESS_URL } from '@/lib/urls';

export const metadata: Metadata = { title: 'Pricing' };

const FREE_ITEMS = [
  'Unlimited services',
  'Your own booking page & shareable link',
  'Weekly hours, closures, and booking rules',
  'Appointments dashboard with cancellations',
  'Customer self-cancellation links',
  'Timezone-safe scheduling',
];

const COMING_SOON = [
  {
    name: 'Team',
    price: 'Coming soon',
    blurb: 'Multiple staff calendars, per-staff services, and team-wide availability.',
  },
  {
    name: 'Pro',
    price: 'Coming soon',
    blurb: 'Payments and deposits, reminders, reports, and custom branding.',
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">Simple, honest pricing</h1>
        <p className="mx-auto mt-4 max-w-2xl text-zinc-600">
          Bookwise is free while we&apos;re in preview. Every feature below is included, for one
          business, with no credit card.
        </p>
      </div>

      <div className="mx-auto mt-12 max-w-lg rounded-2xl border-2 border-indigo-600 bg-white p-8 shadow-sm">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">Preview</h2>
          <span className="text-3xl font-bold text-indigo-600">Free</span>
        </div>
        <p className="mt-1 text-sm text-zinc-500">Everything you need to take bookings today.</p>
        <ul className="mt-6 space-y-3 text-sm">
          {FREE_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span className="mt-0.5 font-bold text-indigo-600" aria-hidden>
                ✓
              </span>
              <span className="text-zinc-700">{item}</span>
            </li>
          ))}
        </ul>
        <Link
          href={`${BUSINESS_URL}/signup`}
          className="mt-8 block rounded-lg bg-indigo-600 px-6 py-3 text-center text-sm font-semibold text-white hover:bg-indigo-500"
        >
          List your business
        </Link>
      </div>

      <div className="mt-16">
        <h2 className="text-center text-2xl font-bold tracking-tight">What&apos;s next</h2>
        <div className="mx-auto mt-8 grid max-w-3xl gap-6 sm:grid-cols-2">
          {COMING_SOON.map((plan) => (
            <div key={plan.name} className="rounded-xl border border-zinc-200 bg-white p-6">
              <div className="flex items-baseline justify-between">
                <h3 className="font-semibold">{plan.name}</h3>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
                  {plan.price}
                </span>
              </div>
              <p className="mt-2 text-sm text-zinc-600">{plan.blurb}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-zinc-500">
          Have a feature in mind?{' '}
          <Link href="/about" className="font-medium text-indigo-600 hover:underline">
            Tell us what to build next →
          </Link>
        </p>
      </div>
    </div>
  );
}
