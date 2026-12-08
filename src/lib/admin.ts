// Helpers that the admin pages share.
export const PAGE_SIZE = 20;

export const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
export const int = (form: FormData, key: string) => {
  const value = Number(text(form, key));
  return Number.isInteger(value) && value >= 0 ? value : 0;
};
export const flag = (form: FormData, key: string) => (form.get(key) ? 1 : 0);

/** The current URL with some query parameters changed. An empty value removes the parameter. */
export function hrefWith(url: URL, params: Record<string, string | number | null>) {
  const next = new URL(url);
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === '') next.searchParams.delete(key);
    else next.searchParams.set(key, String(value));
  }
  return next.pathname + next.search;
}

export function paging(url: URL, total: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, Number(url.searchParams.get('page')) || 1));
  return {
    page,
    size,
    total,
    offset: (page - 1) * size,
    from: total === 0 ? 0 : (page - 1) * size + 1,
    to: Math.min(total, page * size),
    prev: page > 1 ? hrefWith(url, { page: page - 1, saved: null }) : null,
    next: page < pages ? hrefWith(url, { page: page + 1, saved: null }) : null,
  };
}

/** A CSV download. Cells that start with = + - @ get a quote mark, so that a spreadsheet does not run them as a formula. */
export function csv(filename: string, header: string[], rows: (string | number | null)[][]) {
  const cell = (value: string | number | null) => {
    let out = value === null ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(out) && typeof value !== 'number') out = `'${out}`;
    return /[",\n\r]/.test(out) ? `"${out.replaceAll('"', '""')}"` : out;
  };
  const body = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
  return new Response('﻿' + body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

/** Reads a simple CSV text into rows of cells. */
export function parseCsv(input: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = input.replace(/^﻿/, '');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') (row.push(cell), (cell = ''));
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.some((value) => value.trim() !== '')) rows.push(row);
  return rows;
}

const labels: Record<string, [string, string]> = {
  // status: [label, tone]
  active: ['Active', 'green'],
  draft: ['Draft', ''],
  archived: ['Archived', ''],
  paid: ['Paid', 'green'],
  pending: ['Pending', 'amber'],
  refunded: ['Refunded', ''],
  unfulfilled: ['Unfulfilled', 'amber'],
  fulfilled: ['Fulfilled', 'green'],
  on_hold: ['On hold', ''],
  cancelled: ['Cancelled', 'red'],
  return_requested: ['Return requested', 'amber'],
  returned: ['Returned', ''],
  scheduled: ['Scheduled', 'amber'],
  expired: ['Expired', ''],
  disabled: ['Disabled', ''],
  used_up: ['Used up', ''],
  subscribed: ['Subscribed', 'green'],
  not_subscribed: ['Not subscribed', ''],
  cod: ['Cash On Delivery', 'amber'],
};

export function badge(status: string): { label: string; tone: string } {
  const [label, tone] = labels[status] ?? [status, ''];
  return { label, tone };
}

export const paymentMethods: Record<string, string> = {
  cod: 'Cash on delivery',
  card: 'Card',
  mintpay: 'Mintpay',
  bank: 'Bank transfer',
};

export interface PromotionRow {
  id: number;
  code: string;
  title: string;
  kind: 'code' | 'automatic';
  discount_type: 'percent' | 'fixed' | 'free_shipping';
  value: number;
  min_subtotal_cents: number;
  first_order_only: number;
  usage_limit: number | null;
  used_count: number;
  discount_given_cents: number;
  revenue_cents: number;
  starts_at: string | null;
  ends_at: string | null;
  enabled: number;
}

export function promotionStatus(p: PromotionRow, at = new Date().toISOString()) {
  if (!p.enabled) return 'disabled';
  if (p.ends_at && p.ends_at < at) return 'expired';
  if (p.starts_at && p.starts_at > at) return 'scheduled';
  if (p.usage_limit !== null && p.used_count >= p.usage_limit) return 'used_up';
  return 'active';
}
