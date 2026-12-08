// Admin login: password hashes and sessions in the database.
import type { AstroCookies } from 'astro';
import { first, run, now } from './db';

const COOKIE = 'nb_admin';
const SESSION_DAYS = 14;
// Cloudflare Workers allows 100 000 PBKDF2 iterations at most.
const ITERATIONS = 100_000;

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'staff';
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function pbkdf2(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** Format: pbkdf2$<iterations>$<salt>$<hash>, base64. */
export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(await pbkdf2(password, salt, ITERATIONS))}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, iterations, salt, hash] = stored.split('$');
  if (scheme !== 'pbkdf2' || !iterations || !salt || !hash) return false;
  const expected = unb64(hash);
  const actual = await pbkdf2(password, unb64(salt), Number(iterations));
  if (actual.length !== expected.length) return false;
  // Compare all bytes, so that the time does not show where the first difference is.
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Random text for links and tokens. */
export function randomToken(bytes = 32) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function createSession(cookies: AstroCookies, userId: number, secure: boolean) {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await run(
    'INSERT INTO admin_sessions (id, admin_user_id, expires_at) VALUES (?, ?, ?)',
    await sha256(token),
    userId,
    expires.toISOString(),
  );
  cookies.set(COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', expires });
}

export async function getAdmin(cookies: AstroCookies): Promise<AdminUser | null> {
  const token = cookies.get(COOKIE)?.value;
  if (!token) return null;
  return first<AdminUser>(
    `SELECT u.id, u.email, u.name, u.role FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_user_id
     WHERE s.id = ? AND s.expires_at > ?`,
    await sha256(token),
    now(),
  );
}

export async function destroySession(cookies: AstroCookies) {
  const token = cookies.get(COOKIE)?.value;
  if (token) await run('DELETE FROM admin_sessions WHERE id = ?', await sha256(token));
  cookies.delete(COOKIE, { path: '/' });
}

/** True when this address made too many wrong logins in the last 15 minutes. */
export async function loginBlocked(ip: string) {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const row = await first<{ n: number }>('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND created_at > ?', ip, since);
  return (row?.n ?? 0) >= 8;
}

export async function recordFailedLogin(ip: string) {
  await run('INSERT INTO login_attempts (ip, created_at) VALUES (?, ?)', ip, now());
  await run('DELETE FROM login_attempts WHERE created_at < ?', new Date(Date.now() - 86_400_000).toISOString());
}
