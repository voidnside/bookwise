import { businesses, db } from '@voidnside/db';
import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { type Theme, ThemePicker } from '@/components/ThemePicker';
import { changePassword, logout, requireUser, updateProfile } from '@/lib/actions/auth';
import { CUSTOMER_URL } from '@/lib/urls';

export const dynamic = 'force-dynamic';

export default async function PreferencesPage() {
  const user = await requireUser();

  const businessRows = await db
    .select()
    .from(businesses)
    .where(eq(businesses.ownerId, user.id))
    .limit(1);
  const business = businessRows[0];

  const store = await cookies();
  const rawTheme = store.get('bookwise_theme')?.value;
  const theme: Theme = rawTheme === 'light' || rawTheme === 'dark' ? rawTheme : 'system';

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
      <h1 className="text-2xl font-bold tracking-tight dark:text-zinc-100">Preferences</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Appearance, profile, and security.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold dark:text-zinc-100">Theme</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Choose how Bookwise looks on this device.
        </p>
        <div className="mt-4">
          <ThemePicker initial={theme} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold dark:text-zinc-100">Account</h2>
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <ActionForm action={updateProfile} className="grid max-w-md gap-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">Name</span>
              <input
                name="name"
                required
                maxLength={100}
                defaultValue={user.name}
                autoComplete="name"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">Email</span>
              <input
                name="email"
                type="email"
                required
                defaultValue={user.email}
                autoComplete="email"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            {business && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Business:{' '}
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  {business.name}
                </span>
              </p>
            )}
            <div>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Save profile
              </button>
            </div>
          </ActionForm>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            {business && (
              <Link
                href={`${CUSTOMER_URL}/b/${business.slug}`}
                target="_blank"
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
              >
                View public page ↗
              </Link>
            )}
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-red-500/50 dark:hover:text-red-400"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="mt-10 pb-10">
        <h2 className="text-lg font-semibold dark:text-zinc-100">Security</h2>
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <ActionForm action={changePassword} className="grid max-w-md gap-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Current password
              </span>
              <input
                name="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                New password
              </span>
              <input
                name="newPassword"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <div>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Update password
              </button>
            </div>
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
