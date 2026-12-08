// Orders: prices, stock and status changes. The admin uses this now; the checkout will use the same functions.
import { all, first, batch, stmt, now, getSetting, marks } from './db';
import { randomToken } from './auth';
import { money, orderNumber } from './format';
import { promotionStatus, type PromotionRow } from './admin';

export interface CheckoutSettings {
  cashOnDelivery: boolean;
  shippingCents: number;
  freeShippingFromCents: number;
  lowStockLevel: number;
  orderEmail: string;
  /** Card payments through Genie. They show only when the Genie API key is also set. */
  cardPayments?: boolean;
  /** Bank account text for bank transfers. Empty: the checkout does not offer bank transfer. */
  bankDetails?: string;
}

export interface CartLine {
  variantId: number;
  quantity: number;
}

interface VariantRow {
  id: number;
  product_id: number;
  sku: string;
  colour_name: string;
  size: string;
  on_hand: number;
  committed: number;
  name: string;
  price_cents: number;
  image_key: string | null;
}

export interface Quote {
  lines: (VariantRow & { quantity: number; label: string })[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  promo: PromotionRow | null;
  /** Automatic promotions that changed the price. */
  automatic: PromotionRow[];
  errors: string[];
}

function discountOf(promo: PromotionRow, subtotal: number) {
  if (promo.discount_type === 'percent') return Math.round((subtotal * Math.min(promo.value, 100)) / 100);
  if (promo.discount_type === 'fixed') return Math.min(promo.value, subtotal);
  return 0;
}

/** Calculates the price of a cart. `customer` is used for promotions that are for the first order only. */
export async function quote(
  cart: CartLine[],
  promoCode: string,
  customer: { email: string; phone: string },
  shippingOverride: number | null = null,
): Promise<Quote> {
  const errors: string[] = [];
  const merged = new Map<number, number>();
  for (const line of cart) {
    if (line.quantity > 0) merged.set(line.variantId, (merged.get(line.variantId) ?? 0) + line.quantity);
  }
  const ids = [...merged.keys()];
  const rows = ids.length
    ? await all<VariantRow>(
        `SELECT v.id, v.product_id, v.sku, v.colour_name, v.size, v.on_hand, v.committed, p.name, p.price_cents,
           (SELECT image_key FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image_key
         FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id IN (${marks(ids)})`,
        ...ids,
      )
    : [];
  const lines = rows.map((row) => ({
    ...row,
    quantity: merged.get(row.id)!,
    label: [row.colour_name, row.size].filter(Boolean).join(' / '),
  }));
  if (lines.length === 0) errors.push('Add one item or more.');
  for (const line of lines) {
    const available = line.on_hand - line.committed;
    if (line.quantity > available) {
      errors.push(`${line.name} (${line.label}): only ${Math.max(available, 0)} available.`);
    }
  }

  const subtotal = lines.reduce((sum, line) => sum + line.price_cents * line.quantity, 0);
  const promotions = await all<PromotionRow>('SELECT * FROM promotions WHERE enabled = 1');
  const active = promotions.filter((p) => promotionStatus(p) === 'active' && subtotal >= p.min_subtotal_cents);

  let promo: PromotionRow | null = null;
  if (promoCode) {
    const found = promotions.find((p) => p.kind === 'code' && p.code.toLowerCase() === promoCode.toLowerCase());
    if (!found) errors.push(`The code ${promoCode} does not exist.`);
    else if (promotionStatus(found) !== 'active') errors.push(`The code ${found.code} is not active.`);
    else if (subtotal < found.min_subtotal_cents) {
      errors.push(`The code ${found.code} needs an order of LKR ${money(found.min_subtotal_cents)} or more.`);
    } else if (found.first_order_only && (await hasOrders(customer))) {
      errors.push(`The code ${found.code} is for the first order only.`);
    } else promo = found;
  }

  const automatic = active.filter((p) => p.kind === 'automatic');
  const bestAutomatic = automatic
    .filter((p) => p.discount_type !== 'free_shipping')
    .sort((a, b) => discountOf(b, subtotal) - discountOf(a, subtotal))[0];
  const applied: PromotionRow[] = [];

  // One price discount only: the code of the customer, or the best automatic promotion.
  let discount = 0;
  if (promo && promo.discount_type !== 'free_shipping') discount = discountOf(promo, subtotal);
  else if (bestAutomatic) {
    discount = discountOf(bestAutomatic, subtotal);
    applied.push(bestAutomatic);
  }

  const settings = await getSetting<CheckoutSettings>('checkout');
  let shipping = shippingOverride ?? settings?.shippingCents ?? 0;
  const freeShipping = automatic.find((p) => p.discount_type === 'free_shipping');
  if (shippingOverride === null) {
    if (promo?.discount_type === 'free_shipping') shipping = 0;
    else if (freeShipping) {
      shipping = 0;
      applied.push(freeShipping);
    }
  }

  return { lines, subtotal, discount, shipping, total: subtotal - discount + shipping, promo, automatic: applied, errors };
}

async function hasOrders(customer: { email: string; phone: string }) {
  if (!customer.email && !customer.phone) return false;
  const row = await first<{ n: number }>(
    `SELECT COUNT(*) AS n FROM orders WHERE fulfillment_status <> 'cancelled'
     AND ((? <> '' AND email = ? COLLATE NOCASE) OR (? <> '' AND phone = ?))`,
    customer.email,
    customer.email,
    customer.phone,
    customer.phone,
  );
  return (row?.n ?? 0) > 0;
}

export interface OrderInput {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  city: string;
  postal: string;
  note: string;
  paymentMethod: 'cod' | 'card' | 'mintpay' | 'bank';
  paid: boolean;
  /** Who made the order, for the timeline: an admin name, or "" for the customer. */
  author: string;
}

/** Finds the customer by email, then by phone. Makes a new one when there is none. Returns the id. */
async function upsertCustomer(input: OrderInput) {
  const existing = input.email
    ? await first<{ id: number }>('SELECT id FROM customers WHERE email = ?', input.email)
    : input.phone
      ? await first<{ id: number }>("SELECT id FROM customers WHERE phone = ? AND phone <> ''", input.phone)
      : null;
  if (existing) {
    await stmt(
      `UPDATE customers SET name = ?, phone = CASE WHEN ? <> '' THEN ? ELSE phone END, address_line1 = ?, address_line2 = ?, city = ?, postal_code = ? WHERE id = ?`,
      input.name,
      input.phone,
      input.phone,
      input.address1,
      input.address2,
      input.city,
      input.postal,
      existing.id,
    ).run();
    return existing.id;
  }
  const created = await stmt(
    'INSERT INTO customers (email, name, phone, address_line1, address_line2, city, postal_code) VALUES (?, ?, ?, ?, ?, ?, ?)',
    input.email || null,
    input.name,
    input.phone,
    input.address1,
    input.address2,
    input.city,
    input.postal,
  ).run();
  const id = created.meta.last_row_id;
  await stmt('INSERT INTO customer_events (customer_id, message) VALUES (?, ?)', id, 'Customer record created').run();
  return id;
}

/** Saves an order from a quote without errors, and reserves the stock. Returns the id and the number. */
export async function createOrder(q: Quote, input: OrderInput) {
  const customerId = await upsertCustomer(input);
  const token = randomToken(16);
  const at = now();
  const order = `(SELECT id FROM orders WHERE access_token = '${token}')`;

  for (let attempt = 0; ; attempt++) {
    const last = await first<{ n: number | null }>('SELECT MAX(number) AS n FROM orders');
    const number = Math.max(last?.n ?? 0, 1000) + 1;
    try {
      await batch([
        stmt(
          `INSERT INTO orders (number, access_token, customer_id, email, name, phone, address_line1, address_line2, city, postal_code,
             note, payment_method, payment_status, subtotal_cents, discount_cents, shipping_cents, total_cents, promo_code, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          number,
          token,
          customerId,
          input.email,
          input.name,
          input.phone,
          input.address1,
          input.address2,
          input.city,
          input.postal,
          input.note,
          input.paymentMethod,
          input.paid ? 'paid' : 'pending',
          q.subtotal,
          q.discount,
          q.shipping,
          q.total,
          q.promo?.code ?? null,
          at,
        ),
        ...q.lines.flatMap((line) => [
          stmt(
            `INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, sku, image_key, unit_price_cents, quantity)
             VALUES (${order}, ?, ?, ?, ?, ?, ?, ?, ?)`,
            line.product_id,
            line.id,
            line.name,
            line.label,
            line.sku,
            line.image_key,
            line.price_cents,
            line.quantity,
          ),
          stmt('UPDATE variants SET committed = committed + ? WHERE id = ?', line.quantity, line.id),
        ]),
        ...[q.promo, ...q.automatic]
          .filter((p): p is PromotionRow => p !== null)
          .map((p) =>
            stmt(
              'UPDATE promotions SET used_count = used_count + 1, discount_given_cents = discount_given_cents + ?, revenue_cents = revenue_cents + ? WHERE id = ?',
              p.discount_type === 'free_shipping' ? 0 : q.discount,
              q.total,
              p.id,
            ),
          ),
        stmt(
          `INSERT INTO order_events (order_id, message, author, created_at) VALUES (${order}, ?, ?, ?)`,
          input.author ? `Order created by ${input.author}` : 'Order placed on the website',
          input.author,
          at,
        ),
        ...(input.paid
          ? [
              stmt(
                `INSERT INTO order_events (order_id, message, author, created_at) VALUES (${order}, ?, ?, ?)`,
                `Payment of LKR ${money(q.total)} received`,
                input.author,
                at,
              ),
            ]
          : []),
      ]);
      const saved = await first<{ id: number }>('SELECT id FROM orders WHERE access_token = ?', token);
      return { id: saved!.id, number, token };
    } catch (error) {
      // Two orders at the same moment can get the same number. Then try again with the next number.
      if (attempt >= 3 || !String(error).includes('UNIQUE')) throw error;
    }
  }
}

type Action = 'fulfill' | 'paid' | 'hold' | 'release' | 'cancel' | 'refund' | 'return_request' | 'returned';

/** Changes the status of an order and moves the stock. Returns an error text, or "" when the change is done. */
export async function orderAction(orderId: number, action: Action, author: string): Promise<string> {
  const order = await first<{ number: number; payment_status: string; fulfillment_status: string; total_cents: number }>(
    'SELECT number, payment_status, fulfillment_status, total_cents FROM orders WHERE id = ?',
    orderId,
  );
  if (!order) return 'The order does not exist.';
  const items = await all<{ variant_id: number | null; quantity: number }>(
    'SELECT variant_id, quantity FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL',
    orderId,
  );
  const f = order.fulfillment_status;
  const open = f === 'unfulfilled' || f === 'on_hold';
  const statements: D1PreparedStatement[] = [];
  const event = (message: string) =>
    statements.push(stmt('INSERT INTO order_events (order_id, message, author, created_at) VALUES (?, ?, ?, ?)', orderId, message, author, now()));
  const setFulfillment = (status: string) =>
    statements.push(stmt('UPDATE orders SET fulfillment_status = ? WHERE id = ?', status, orderId));
  const setPayment = (status: string) => statements.push(stmt('UPDATE orders SET payment_status = ? WHERE id = ?', status, orderId));

  switch (action) {
    case 'fulfill':
      if (!open) return 'Only an open order can be fulfilled.';
      // The items leave the store room.
      for (const item of items) {
        statements.push(
          stmt(
            'UPDATE variants SET on_hand = MAX(on_hand - ?, 0), committed = MAX(committed - ?, 0) WHERE id = ?',
            item.quantity,
            item.quantity,
            item.variant_id,
          ),
        );
      }
      setFulfillment('fulfilled');
      event('Order fulfilled');
      break;
    case 'paid':
      if (order.payment_status !== 'pending') return 'The payment is not pending.';
      setPayment('paid');
      event(`Payment of LKR ${money(order.total_cents)} received`);
      break;
    case 'hold':
      if (f !== 'unfulfilled') return 'Only an unfulfilled order can be put on hold.';
      setFulfillment('on_hold');
      event('Order put on hold');
      break;
    case 'release':
      if (f !== 'on_hold') return 'The order is not on hold.';
      setFulfillment('unfulfilled');
      event('Hold removed');
      break;
    case 'cancel':
      if (!open) return 'Only an open order can be cancelled.';
      // The reserved stock becomes available again.
      for (const item of items) {
        statements.push(stmt('UPDATE variants SET committed = MAX(committed - ?, 0) WHERE id = ?', item.quantity, item.variant_id));
      }
      setFulfillment('cancelled');
      event('Order cancelled');
      break;
    case 'refund':
      if (order.payment_status !== 'paid') return 'Only a paid order can be refunded.';
      setPayment('refunded');
      event(`Refund of LKR ${money(order.total_cents)} recorded`);
      break;
    case 'return_request':
      if (f !== 'fulfilled') return 'Only a fulfilled order can be returned.';
      setFulfillment('return_requested');
      event('Return requested');
      break;
    case 'returned':
      if (f !== 'return_requested') return 'There is no return request for this order.';
      // The items go back into the store room.
      for (const item of items) {
        statements.push(stmt('UPDATE variants SET on_hand = on_hand + ? WHERE id = ?', item.quantity, item.variant_id));
      }
      setFulfillment('returned');
      event('Items returned to stock');
      break;
  }
  await batch(statements);
  return '';
}

export { orderNumber };
