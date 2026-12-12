import Link from 'next/link';
import { BUSINESS_URL } from '@/lib/urls';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/features', label: 'Features' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/legal/privacy', label: 'Privacy' },
      { href: '/legal/terms', label: 'Terms' },
    ],
  },
  {
    title: 'For businesses',
    links: [
      { href: `${BUSINESS_URL}/signup`, label: 'List your business' },
      { href: `${BUSINESS_URL}/login`, label: 'Owner login' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-bold text-indigo-600">Bookwise</p>
          <p className="mt-2 max-w-xs text-sm text-zinc-500">
            Real-time appointment booking for local businesses. Customers book in seconds — no
            account, no phone call.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h3 className="text-sm font-semibold text-zinc-900">{col.title}</h3>
            <ul className="mt-3 space-y-2 text-sm text-zinc-600">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="hover:text-indigo-600">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-zinc-100 py-6 text-center text-xs text-zinc-400">
        © {new Date().getFullYear()} Bookwise. All rights reserved.
      </div>
    </footer>
  );
}
