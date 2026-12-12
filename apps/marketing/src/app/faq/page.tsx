import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'FAQ' };

const FAQS = [
  {
    q: 'Do customers need an account to book?',
    a: 'No. Customers choose a service, pick an available time, enter their name and email, and they are booked. After booking they receive a private link they can use to view or cancel the appointment.',
  },
  {
    q: 'How much does Bookwise cost?',
    a: 'Nothing during the preview period. Every current feature — unlimited services, your booking page, the dashboard, and cancellations — is free for one business. See the pricing page for what is planned next.',
  },
  {
    q: 'How do I get customers to my booking page?',
    a: 'You get a shareable link (for example yourname.bookwise.page/b/your-business). Put it in your Instagram bio, Google profile, WhatsApp status, or anywhere customers already find you.',
  },
  {
    q: 'Can customers cancel their own bookings?',
    a: 'Yes — through their private booking link, up to 2 hours before the appointment. You can cancel any appointment at any time from your dashboard.',
  },
  {
    q: 'What happens if two people book the same slot?',
    a: 'It cannot happen. Bookwise checks availability when the page loads and re-checks on the server when a booking is submitted; a database-level constraint guarantees no two confirmed appointments ever overlap.',
  },
  {
    q: 'Can I close for holidays or a one-off afternoon?',
    a: 'Yes. Set full-day or partial-day closures in your dashboard, and those times disappear from your booking page immediately.',
  },
  {
    q: 'Which timezones are supported?',
    a: 'Any IANA timezone (e.g. America/New_York, Europe/Paris, Asia/Tokyo). Your weekly hours are interpreted in your timezone, and daylight-saving changes are handled automatically.',
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">Frequently asked questions</h1>
      </div>

      <div className="mt-12 space-y-4">
        {FAQS.map((item) => (
          <details key={item.q} className="group rounded-xl border border-zinc-200 bg-white p-5">
            <summary className="cursor-pointer list-none font-semibold marker:hidden">
              <span className="flex items-center justify-between gap-4">
                {item.q}
                <span className="text-indigo-600 transition group-open:rotate-45" aria-hidden>
                  +
                </span>
              </span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-zinc-600">{item.a}</p>
          </details>
        ))}
      </div>

      <p className="mt-10 text-center text-sm text-zinc-500">
        Something else?{' '}
        <Link href="/about" className="font-medium text-indigo-600 hover:underline">
          Get in touch →
        </Link>
      </p>
    </div>
  );
}
