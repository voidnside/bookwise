import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/auth';

describe('hashPassword / verifyPassword', () => {
  it('produces a scrypt hash with the expected format', async () => {
    const stored = await hashPassword('bookwise123');
    const parts = stored.split('$');
    expect(parts).toHaveLength(6);
    expect(parts[0]).toBe('scrypt');
    expect(parts[1]).toBe('16384'); // N
    expect(parts[2]).toBe('8'); // r
    expect(parts[3]).toBe('1'); // p
    expect(parts[4]).toMatch(/^[0-9a-f]{32}$/); // 16-byte salt, hex
    expect(parts[5]).toMatch(/^[0-9a-f]{128}$/); // 64-byte key, hex
  });

  it('verifies the correct password', async () => {
    const stored = await hashPassword('bookwise123');
    await expect(verifyPassword('bookwise123', stored)).resolves.toBe(true);
  });

  it('rejects a wrong password', async () => {
    const stored = await hashPassword('bookwise123');
    await expect(verifyPassword('bookwise124', stored)).resolves.toBe(false);
    await expect(verifyPassword('', stored)).resolves.toBe(false);
  });

  it('salts each hash independently', async () => {
    const a = await hashPassword('same-password');
    const b = await hashPassword('same-password');
    expect(a).not.toBe(b);
    await expect(verifyPassword('same-password', a)).resolves.toBe(true);
    await expect(verifyPassword('same-password', b)).resolves.toBe(true);
  });

  it('rejects tampered hashes', async () => {
    const stored = await hashPassword('bookwise123');
    const parts = stored.split('$');
    const flipped = `${parts[5][0] === 'a' ? 'b' : 'a'}${parts[5].slice(1)}`;
    const tampered = [...parts.slice(0, 5), flipped].join('$');
    await expect(verifyPassword('bookwise123', tampered)).resolves.toBe(false);
  });

  it('rejects malformed stored values without throwing', async () => {
    await expect(verifyPassword('x', '')).resolves.toBe(false);
    await expect(verifyPassword('x', 'garbage')).resolves.toBe(false);
    await expect(verifyPassword('x', 'a$b$c')).resolves.toBe(false);
    await expect(verifyPassword('x', 'bcrypt$16384$8$1$salt$hash')).resolves.toBe(false);
    // right part count but truncated digest
    await expect(verifyPassword('x', 'scrypt$16384$8$1$abcd$abcd')).resolves.toBe(false);
  });
});
