// Creates an admin user, or sets a new password for one that exists.
//
//   node scripts/create-admin.mjs <email> "<name>"            local database
//   node scripts/create-admin.mjs <email> "<name>" --remote   live database
//
// The script asks for the password, so that it is not kept in the shell history.
// For automation, put it in the ADMIN_PASSWORD environment variable.
import { execFileSync } from 'node:child_process';
import { webcrypto as crypto } from 'node:crypto';
import { createInterface } from 'node:readline/promises';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const target = process.argv.includes('--remote') ? '--remote' : '--local';
const [email, name = 'Store administrator'] = args;

if (!email || !email.includes('@')) {
  console.error('Usage: node scripts/create-admin.mjs <email> "<name>" [--remote]');
  process.exit(1);
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question('Password (12 characters minimum): ');
  rl.close();
}
if (password.length < 12) {
  console.error('The password must have 12 characters or more.');
  process.exit(1);
}

// Same format as src/lib/auth.ts: pbkdf2$<iterations>$<salt>$<hash>, base64.
const iterations = 100_000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const hash = `pbkdf2$${iterations}$${b64(salt)}$${b64(new Uint8Array(bits))}`;

const q = (value) => `'${String(value).replaceAll("'", "''")}'`;
const sql = `INSERT INTO admin_users (email, name, password_hash) VALUES (${q(email)}, ${q(name)}, ${q(hash)}) ON CONFLICT (email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash; DELETE FROM admin_sessions WHERE admin_user_id = (SELECT id FROM admin_users WHERE email = ${q(email)});`;

execFileSync('npx', ['wrangler', 'd1', 'execute', 'nightbloom', target, '--command', sql, '--yes'], {
  cwd: new URL('..', import.meta.url).pathname,
  stdio: ['ignore', 'ignore', 'inherit'],
});
console.log(`Admin user ${email} is ready on the ${target === '--remote' ? 'LIVE' : 'local'} database.`);
