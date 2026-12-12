'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { type AuthFormState, login } from '@/lib/actions/auth';

export default function LoginPage() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(login, {});

  return (
    <main className="flex flex-1 flex-col items-center justify-center py-16">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 block text-center text-xl font-bold text-indigo-600">
          Bookwise
        </Link>
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold dark:text-zinc-100">Owner login</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage your services and appointments.
          </p>

          <form action={formAction} className="mt-5 grid gap-4">
            {state.error && (
              <p
                className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-400"
                role="alert"
              >
                {state.error}
              </p>
            )}
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">Email</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-zinc-700"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Password
              </span>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none dark:border-zinc-700"
              />
            </label>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
        <p className="mt-4 text-center text-sm text-zinc-500 dark:text-zinc-400">
          New here?{' '}
          <Link
            href="/signup"
            className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            List your business
          </Link>
        </p>
      </div>
    </main>
  );
}
