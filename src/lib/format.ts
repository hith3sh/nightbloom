// Text formats for money, dates and URLs.

/** 320000 -> { whole: "3,200", cents: "00" } */
export function moneyParts(cents: number) {
  const [whole, fraction] = (cents / 100).toFixed(2).split('.');
  return { whole: Number(whole).toLocaleString('en-US'), cents: fraction };
}

/** 320000 -> "3,200.00" */
export function money(cents: number) {
  const parts = moneyParts(cents);
  return `${parts.whole}.${parts.cents}`;
}

/** 79520000 -> "795,200" */
export const moneyRound = (cents: number) => Math.round(cents / 100).toLocaleString('en-US');

/** "3,200.50" or "3200.5" -> 320050. Returns null when the text is not a price. */
export function parseMoney(text: string | null | undefined): number | null {
  const clean = (text ?? '').replaceAll(',', '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

const zone = 'Asia/Colombo';
const part = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }).format(new Date(iso));

/** "06 Dec 2026" */
export const dateText = (iso: string) => part(iso, { day: '2-digit', month: 'short', year: 'numeric' });

/** "10:24 am" */
export const timeText = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(new Date(iso)).toLowerCase();

/** "06 Dec 2026 · 10:24 am" */
export const dateTimeText = (iso: string) => `${dateText(iso)} · ${timeText(iso)}`;

/** "6 Dec" */
export const dayText = (iso: string) => part(iso, { day: 'numeric', month: 'short' });

/** "May 2026" */
export const monthText = (iso: string) => part(iso, { month: 'short', year: 'numeric' });

/** Date in Sri Lanka as YYYY-MM-DD. */
export const localDay = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(date);

export const orderNumber = (number: number) => `#NB-${String(number).padStart(4, '0')}`;

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** URL of a photo in the media bucket. `small` gives the 640 px version. */
export function mediaUrl(key: string | null | undefined, small = false) {
  if (!key) return '';
  return `/media/${small ? key.replace(/(\.\w+)$/, '-sm$1') : key}`;
}
