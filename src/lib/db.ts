// Small helpers for the D1 database.
import { env } from 'cloudflare:workers';

type Param = string | number | null;

export async function all<T = Record<string, unknown>>(sql: string, ...params: Param[]): Promise<T[]> {
  const { results } = await env.DB.prepare(sql)
    .bind(...params)
    .all<T>();
  return results;
}

export async function first<T = Record<string, unknown>>(sql: string, ...params: Param[]): Promise<T | null> {
  return env.DB.prepare(sql)
    .bind(...params)
    .first<T>();
}

export async function run(sql: string, ...params: Param[]) {
  return env.DB.prepare(sql)
    .bind(...params)
    .run();
}

/** A statement for `batch`. All statements of one batch succeed or fail together. */
export function stmt(sql: string, ...params: Param[]) {
  return env.DB.prepare(sql).bind(...params);
}

export function batch(statements: D1PreparedStatement[]) {
  return env.DB.batch(statements);
}

/** "?, ?, ?" for an IN list. */
export const marks = (items: unknown[]) => items.map(() => '?').join(', ');

/** Current time in the format of the database. */
export const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');

export async function getSetting<T>(key: string, draft = false): Promise<T | null> {
  const row = await first<{ value: string; draft: string | null }>('SELECT value, draft FROM settings WHERE key = ?', key);
  if (!row) return null;
  return JSON.parse(draft && row.draft ? row.draft : row.value) as T;
}
