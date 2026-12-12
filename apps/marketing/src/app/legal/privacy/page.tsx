import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-4xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-zinc-500">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
        <section>
          <h2 className="font-semibold text-zinc-900">What we collect</h2>
          <p className="mt-2">
            Bookwise stores the information businesses enter (business name, timezone, services,
            working hours) and the details customers provide when booking (name, email address, and
            the chosen appointment time). We also use a session cookie to keep business owners
            logged in.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">How it is used</h2>
          <p className="mt-2">
            Booking details are used solely to manage the appointment — showing it to the business,
            and to the customer through their private booking link. We do not sell personal data, do
            not run advertising trackers, and do not send marketing emails (Bookwise currently sends
            no emails at all).
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Sharing</h2>
          <p className="mt-2">
            A booking is shared with the business it was made at — that is the point of the service.
            No other third parties receive personal data.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Retention</h2>
          <p className="mt-2">
            Businesses can cancel appointments; cancelled appointments are retained for the
            business&apos;s records. To have your data removed, contact the business you booked with
            or reach out to Bookwise directly.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Changes</h2>
          <p className="mt-2">
            If this policy changes materially, it will be updated on this page with a new revision
            date.
          </p>
        </section>
      </div>
    </div>
  );
}
