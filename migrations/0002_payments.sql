-- Online card payments through Dialog Genie Business (Dialog Pay Business).
-- One row for each payment attempt. An order can have more attempts: the customer can try again.
CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'genie',
  -- Id that Genie gave to the transaction.
  transaction_id TEXT NOT NULL UNIQUE,
  -- Last state that Genie gave, for example CONFIRMED, CANCELLED, FAILED. Empty until the first check.
  state TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER NOT NULL,
  -- Payment page of Genie, to send the customer back to it.
  url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX payments_order ON payments (order_id, created_at);
