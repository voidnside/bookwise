import { redirect } from 'next/navigation';
import { AppRail } from '@/components/AppRail';
import { ToastProvider } from '@/components/Toast';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Shell for the signed-in app: icon rail + full-height content column. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return (
    <div className="flex h-dvh overflow-hidden">
      <AppRail />
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <ToastProvider>{children}</ToastProvider>
      </main>
    </div>
  );
}
