import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { MARKETING_URL } from '@/lib/urls';

export const dynamic = 'force-dynamic';

/**
 * The marketing site owns the front door. Logged-in owners go straight to
 * their calendar; everyone else is sent to marketing.
 */
export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect('/calendar');
  redirect(MARKETING_URL);
}
