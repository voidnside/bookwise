import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Bookwise — Book local services in seconds',
    template: '%s · Bookwise',
  },
  description:
    'See real-time availability for local businesses, pick a time, and book — no account required.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">{children}</div>
      </body>
    </html>
  );
}
