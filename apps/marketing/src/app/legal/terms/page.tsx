import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-4xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-zinc-500">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
        <section>
          <h2 className="font-semibold text-zinc-900">The service</h2>
          <p className="mt-2">
            Bookwise provides software that lets businesses publish availability and accept
            appointments, and lets customers book those appointments. Bookwise is not a party to the
            appointment itself — the agreement for any service is between the customer and the
            business.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Business accounts</h2>
          <p className="mt-2">
            Businesses are responsible for the information they publish (services, prices, hours)
            and for honoring the appointments they accept. You must keep your login credentials
            confidential and tell us promptly about any unauthorized use.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Customer bookings</h2>
          <p className="mt-2">
            When you book, you agree to the business&apos;s cancellation policy as displayed on
            Bookwise (customers may cancel through their private link up to 2 hours before the
            appointment unless the business states otherwise). Repeated no-shows or misuse may
            result in being blocked from booking.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Acceptable use</h2>
          <p className="mt-2">
            Do not use Bookwise for unlawful purposes, to publish content you do not have the right
            to, or to disrupt the service (including automated scraping or abuse of booking forms).
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-zinc-900">Availability</h2>
          <p className="mt-2">
            The service is provided &quot;as is&quot; during preview. We work to keep it reliable,
            but do not guarantee uninterrupted access. Notices of material changes will be posted on
            this page.
          </p>
        </section>
      </div>
    </div>
  );
}
