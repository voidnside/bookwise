'use server';

import { businesses, db, users } from '@voidnside/db';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import {
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from '@/lib/auth';
import { changePasswordSchema, loginSchema, profileSchema, signupSchema } from '@/lib/validation';

export interface AuthFormState {
  error?: string;
  ok?: boolean;
  message?: string;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  return base || 'business';
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const existing = await db
      .select({ id: businesses.id })
      .from(businesses)
      .where(eq(businesses.slug, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export async function signup(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signupSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    businessName: formData.get('businessName'),
    timezone: formData.get('timezone'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }
  const input = parsed.data;

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);
  if (existing.length > 0) {
    return { error: 'An account with that email already exists' };
  }

  const passwordHash = await hashPassword(input.password);
  const slug = await uniqueSlug(input.businessName);

  const [user] = await db
    .insert(users)
    .values({ name: input.name, email: input.email, passwordHash })
    .returning({ id: users.id });

  await db.insert(businesses).values({
    ownerId: user.id,
    name: input.businessName,
    slug,
    timezone: input.timezone,
  });

  await createSession(user.id);
  redirect('/calendar');
}

export async function login(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const rows = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (rows.length === 0 || !(await verifyPassword(parsed.data.password, rows[0].passwordHash))) {
    return { error: 'Incorrect email or password' };
  }

  await createSession(rows[0].id);
  redirect('/calendar');
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect('/');
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/** Signed-in owner changes their password (current password required). */
export async function changePassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get('currentPassword'),
    newPassword: formData.get('newPassword'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const rows = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (rows.length === 0) return { error: 'Account not found.' };
  if (!(await verifyPassword(parsed.data.currentPassword, rows[0].passwordHash))) {
    return { error: 'Current password is incorrect.' };
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
  return { ok: true, message: 'Password updated.' };
}

/** Signed-in owner edits their name and email. */
export async function updateProfile(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const parsed = profileSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, parsed.data.email))
    .limit(1);
  if (existing.length > 0 && existing[0].id !== user.id) {
    return { error: 'An account with that email already exists' };
  }

  await db
    .update(users)
    .set({ name: parsed.data.name, email: parsed.data.email })
    .where(eq(users.id, user.id));
  return { ok: true, message: 'Profile updated.' };
}
