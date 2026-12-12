import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Bookwise — Appointment booking for local businesses',
    template: '%s · Bookwise',
  },
  description:
    'Bookwise lets customers view available times and book appointments with local businesses — and gives owners a calendar for services, hours, and appointments.',
};

/**
 * Applies the stored theme (light / dark / system) before first paint so there
 * is no flash of the wrong theme. Kept inline and tiny on purpose.
 */
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)bookwise_theme=([^;]+)/);var v=m?decodeURIComponent(m[1]):'system';var mq=window.matchMedia('(prefers-color-scheme: dark)');var apply=function(){var d=v==='dark'||(v==='system'&&mq.matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';};apply();if(v==='system'){mq.addEventListener('change',apply);}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Static, constant theme script with no user input — the standard no-flash pattern. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col antialiased">{children}</body>
    </html>
  );
}
