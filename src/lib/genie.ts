// Client for the Genie Business Connect API (Dialog Pay Business), the card payment provider.
// Genie gives no JavaScript SDK. This follows their official PHP SDK (geniebusiness/geniebiz-connect-php)
// and the API guide at https://geniebusiness.stoplight.io/.
//
// Secrets (wrangler secret put, or .dev.vars for local work):
//   GENIE_API_KEY  API key from the "Connect" menu of the Genie dashboard, or from genie.integration@dialog.lk for the sandbox.
//   GENIE_APP_ID   App id from the same screen. The API does not use it now; it is kept with the key.
// Variables:
//   GENIE_MODE     "production" or "sandbox".
//   GENIE_API_URL  Optional. Another base URL, for a local mock server in tests.
import { env } from 'cloudflare:workers';

const ENDPOINTS = {
  production: 'https://api.geniebiz.lk/public/',
  sandbox: 'https://api.uat.geniebiz.lk/public/',
};

interface GenieConfig {
  GENIE_API_KEY?: string;
  GENIE_APP_ID?: string;
  GENIE_MODE?: string;
  GENIE_API_URL?: string;
}

const config = () => env as unknown as GenieConfig;

export const genieMode = () => (config().GENIE_MODE === 'production' ? 'production' : 'sandbox');

/** True when an API key is set. */
export const genieConfigured = () => Boolean(config().GENIE_API_KEY);

const baseUrl = () => config().GENIE_API_URL || ENDPOINTS[genieMode()];

export interface GenieTransaction {
  id: string;
  /** Payment page of Genie. Given when the transaction is made. */
  url?: string;
  /** Our reference, for example "NB-1048". */
  localId?: string;
  /** For example CONFIRMED, AUTHORIZED, CANCELLED, FAILED, QR_CODE_GENERATED. */
  state?: string;
  amount?: number;
  currency?: string;
}

async function sha1(text: string) {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function call(method: 'GET' | 'POST', path: string, body?: Record<string, unknown>): Promise<GenieTransaction> {
  const key = config().GENIE_API_KEY;
  if (!key) throw new Error('Genie is not configured: GENIE_API_KEY is missing.');
  const response = await fetch(baseUrl() + path, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: key },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Genie ${method} ${path}: HTTP ${response.status} ${text.slice(0, 300)}`);
  return JSON.parse(text) as GenieTransaction;
}

/**
 * Makes a payment request. Send the customer to `url` of the result.
 * `amountCents`: 123450 is LKR 1,234.50.
 */
export async function createTransaction(input: {
  amountCents: number;
  localId: string;
  redirectUrl: string;
  webhook: string;
  validForHours: number;
}) {
  const key = config().GENIE_API_KEY ?? '';
  const amount = input.amountCents;
  const currency = 'LKR';
  const transaction = await call('POST', 'transactions', {
    amount,
    currency,
    localId: input.localId,
    redirectUrl: input.redirectUrl,
    webhook: input.webhook,
    expires: new Date(Date.now() + input.validForHours * 3_600_000).toISOString(),
    // Same signature as the PHP SDK.
    signature: await sha1(`amount=${amount}&currency=${currency}&apiKey=${key}`),
    apiVersion: '2.0',
    appVersion: 'nightbloom',
    signMethod: 'sha1',
  });
  if (!transaction.id || !transaction.url) throw new Error('Genie did not return a transaction id and a payment URL.');
  return transaction;
}

/**
 * Reads a transaction from Genie. Genie says that this check is mandatory: the redirect and the webhook
 * only tell that something changed. Their signature covers only the amount and the currency, thus it does not prove a payment.
 */
export function getTransaction(id: string) {
  return call('GET', `transactions/${encodeURIComponent(id)}`);
}

/** Genie states that mean "the money is received". */
export const PAID_STATES = ['CONFIRMED', 'AUTHORIZED'];
/** Genie states that mean "this attempt is finished without payment". */
export const FAILED_STATES = ['CANCELLED', 'FAILED', 'EXPIRED', 'REJECTED'];
