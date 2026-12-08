// Payment methods of the shop and card payments through Genie.
//
// Card payment flow:
// 1. The checkout saves the order (payment "pending", stock reserved) and calls startCardPayment.
// 2. The customer pays on the Genie page. Genie sends them back to /order/<token>/ and calls /api/genie/webhook.
// 3. Both of these only trigger syncPayment, which reads the transaction from the Genie API. Nothing in the
//    redirect or the webhook body is trusted.
// 4. A cron job (expireCardOrders) cancels card orders that stay unpaid, so that their stock becomes available again.
import { all, first, run, now, getSetting } from './db';
import { createTransaction, getTransaction, genieConfigured, PAID_STATES, FAILED_STATES } from './genie';
import { orderAction, type CheckoutSettings } from './orders';
import { money, orderNumber } from './format';

/** How long a Genie payment page stays open. */
export const PAYMENT_WINDOW_HOURS = 1;

export interface PaymentOptions {
  cod: boolean;
  card: boolean;
  bank: boolean;
  bankDetails: string;
}

/** Payment methods that the checkout shows. Card only when the admin turned it on and Genie keys exist. */
export async function paymentOptions(): Promise<PaymentOptions> {
  const settings = await getSetting<CheckoutSettings>('checkout');
  const bankDetails = settings?.bankDetails?.trim() ?? '';
  return {
    cod: settings?.cashOnDelivery ?? true,
    card: Boolean(settings?.cardPayments) && genieConfigured(),
    bank: bankDetails !== '',
    bankDetails,
  };
}

/** "NB-1048": our reference in the Genie dashboard. */
const localId = (number: number) => orderNumber(number).slice(1);

const event = (orderId: number, message: string) =>
  run('INSERT INTO order_events (order_id, message, author, created_at) VALUES (?, ?, ?, ?)', orderId, message, '', now());

/** Makes a Genie payment for the order and returns the URL of the payment page. */
export async function startCardPayment(order: { id: number; number: number; access_token: string; total_cents: number }, origin: string) {
  const transaction = await createTransaction({
    amountCents: order.total_cents,
    localId: localId(order.number),
    redirectUrl: `${origin}/order/${order.access_token}/`,
    webhook: `${origin}/api/genie/webhook/`,
    validForHours: PAYMENT_WINDOW_HOURS,
  });
  const at = now();
  await run(
    'INSERT INTO payments (order_id, transaction_id, amount_cents, url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    order.id,
    transaction.id,
    order.total_cents,
    transaction.url!,
    at,
    at,
  );
  return transaction.url!;
}

interface PaymentRow {
  id: number;
  order_id: number;
  transaction_id: string;
  state: string;
  amount_cents: number;
  number: number;
  fulfillment_status: string;
}

/** Reads the state of one payment from Genie and updates the order. Returns the state. Throws when Genie does not answer. */
export async function syncPayment(paymentId: number): Promise<string> {
  const payment = await first<PaymentRow>(
    `SELECT p.id, p.order_id, p.transaction_id, p.state, p.amount_cents, o.number, o.fulfillment_status
     FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.id = ?`,
    paymentId,
  );
  if (!payment) throw new Error(`Payment ${paymentId} does not exist.`);

  const transaction = await getTransaction(payment.transaction_id);
  if (transaction.id && String(transaction.id) !== payment.transaction_id) {
    throw new Error(`Genie returned transaction ${transaction.id}, not ${payment.transaction_id}.`);
  }
  if (transaction.localId && String(transaction.localId) !== localId(payment.number)) {
    throw new Error(`Transaction ${payment.transaction_id} belongs to ${transaction.localId}, not ${localId(payment.number)}.`);
  }

  const state = String(transaction.state ?? '').toUpperCase();
  const changed = state !== payment.state;
  if (changed) await run('UPDATE payments SET state = ?, updated_at = ? WHERE id = ?', state, now(), payment.id);

  if (PAID_STATES.includes(state)) {
    // The documentation does not say if the amount is in cents or in rupees. Accept both, refuse all else.
    const amount = transaction.amount;
    if (typeof amount === 'number' && amount !== payment.amount_cents && Math.round(amount * 100) !== payment.amount_cents) {
      if (changed) {
        await event(
          payment.order_id,
          `Genie reports a card payment of ${amount} for transaction ${payment.transaction_id}, but the order needs LKR ${money(payment.amount_cents)}. Check it in the Genie dashboard before you mark the order as paid.`,
        );
      }
      return state;
    }
    // The condition makes this safe when the webhook and the redirect arrive at the same time.
    const result = await run("UPDATE orders SET payment_status = 'paid' WHERE id = ? AND payment_status = 'pending'", payment.order_id);
    if (result.meta.changes > 0) {
      await event(payment.order_id, `Payment of LKR ${money(payment.amount_cents)} received by card (Genie transaction ${payment.transaction_id})`);
      if (payment.fulfillment_status === 'cancelled') {
        await event(
          payment.order_id,
          'The order was cancelled before the payment arrived. Check the stock, then fulfill the order or refund the payment.',
        );
      }
    }
  } else if (FAILED_STATES.includes(state) && changed) {
    await event(payment.order_id, `Card payment not completed (${state.toLowerCase()})`);
  }
  return state;
}

/** Checks the open payment attempts of an order. Errors are logged, not thrown: the page must still show. */
export async function refreshOrderPayments(orderId: number) {
  const open = await all<{ id: number; state: string }>('SELECT id, state FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 3', orderId);
  for (const payment of open) {
    if (PAID_STATES.includes(payment.state) || FAILED_STATES.includes(payment.state)) continue;
    try {
      await syncPayment(payment.id);
    } catch (error) {
      console.error('Genie check failed', error);
    }
  }
}

/** POST /api/genie/webhook. Genie sends the transaction id here when a payment changes. */
export async function handleGenieWebhook(request: Request): Promise<Response> {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const raw = await request.text();
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(raw);
  } catch {
    body = Object.fromEntries(new URLSearchParams(raw));
  }
  const transactionId = String(body.transactionId ?? body.id ?? '');
  if (!transactionId) return new Response('transactionId is missing', { status: 400 });

  const payment = await first<{ id: number }>('SELECT id FROM payments WHERE transaction_id = ?', transactionId);
  if (!payment) return new Response('Unknown transaction', { status: 404 });
  try {
    await syncPayment(payment.id);
  } catch (error) {
    console.error('Genie webhook: check failed', error);
    // An error status makes Genie try again later.
    return new Response('Check failed', { status: 502 });
  }
  return new Response('OK');
}

/**
 * Cron job: cancels card orders that are not paid when the payment page closed, plus one hour.
 * Orders "on hold" are not touched: the team keeps them on purpose.
 */
export async function expireCardOrders() {
  const cutoff = new Date(Date.now() - (PAYMENT_WINDOW_HOURS + 1) * 3_600_000).toISOString().replace(/\.\d+Z$/, 'Z');
  const orders = await all<{ id: number; last: string | null }>(
    `SELECT o.id, (SELECT MAX(created_at) FROM payments WHERE order_id = o.id) AS last FROM orders o
     WHERE o.payment_method = 'card' AND o.payment_status = 'pending' AND o.fulfillment_status = 'unfulfilled' AND o.created_at < ?`,
    cutoff,
  );
  for (const order of orders) {
    // The customer tried again recently: that page is still open.
    if (order.last && order.last > cutoff) continue;
    const attempts = await all<{ id: number; state: string }>('SELECT id, state FROM payments WHERE order_id = ?', order.id);
    let paid = false;
    let unknown = false;
    for (const attempt of attempts) {
      if (FAILED_STATES.includes(attempt.state)) continue;
      try {
        if (PAID_STATES.includes(await syncPayment(attempt.id))) paid = true;
      } catch (error) {
        console.error('Genie check failed', error);
        unknown = true;
      }
    }
    // Do not cancel when Genie did not answer: the customer can have paid. The next run tries again.
    if (paid || unknown) continue;
    await event(order.id, 'The card payment was not completed in time.');
    await orderAction(order.id, 'cancel', '');
  }
}
