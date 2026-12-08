// Shopping cart of a visitor. No account is needed: the cart is a cookie with variant ids and quantities,
// for example "12:1,15:2". The server reads it, thus the cart and checkout pages work without JavaScript.
import type { AstroCookies } from 'astro';
import { all, marks } from './db';
import { quote, type CartLine } from './orders';

const COOKIE = 'nb_cart';
const MAX_LINES = 30;
export const MAX_QUANTITY = 10;

export function readCart(cookies: AstroCookies): CartLine[] {
  const value = cookies.get(COOKIE)?.value ?? '';
  const lines: CartLine[] = [];
  for (const part of value.split(',')) {
    const match = /^(\d{1,9}):(\d{1,3})$/.exec(part);
    if (!match) continue;
    const variantId = Number(match[1]);
    const quantity = Math.min(Number(match[2]), MAX_QUANTITY);
    if (quantity > 0 && !lines.some((line) => line.variantId === variantId)) lines.push({ variantId, quantity });
  }
  return lines.slice(0, MAX_LINES);
}

export function writeCart(cookies: AstroCookies, lines: CartLine[], secure: boolean) {
  const clean = lines.filter((line) => line.quantity > 0).slice(0, MAX_LINES);
  if (clean.length === 0) {
    cookies.delete(COOKIE, { path: '/' });
    return;
  }
  cookies.set(COOKIE, clean.map((line) => `${line.variantId}:${Math.min(line.quantity, MAX_QUANTITY)}`).join(','), {
    path: '/',
    httpOnly: true,
    secure,
    sameSite: 'lax',
    maxAge: 30 * 86_400,
  });
}

export const clearCart = (cookies: AstroCookies) => cookies.delete(COOKIE, { path: '/' });

export const cartCount = (lines: CartLine[]) => lines.reduce((sum, line) => sum + line.quantity, 0);

/** Like `quote`, but variants of products that are not active (draft, archived, deleted) are left out. */
export async function storefrontQuote(lines: CartLine[], promoCode = '', customer = { email: '', phone: '' }) {
  const ids = lines.map((line) => line.variantId);
  const active = ids.length
    ? await all<{ id: number }>(
        `SELECT v.id FROM variants v JOIN products p ON p.id = v.product_id WHERE p.status = 'active' AND v.id IN (${marks(ids)})`,
        ...ids,
      )
    : [];
  const allowed = new Set(active.map((row) => row.id));
  return quote(
    lines.filter((line) => allowed.has(line.variantId)),
    promoCode,
    customer,
  );
}
