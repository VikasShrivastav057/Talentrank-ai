import { getBindings, createId, DEFAULT_ORG_ID } from './server';

const SESSION_COOKIE = 'talentrank_session';
const SESSION_DAYS = 14;

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string) {
  return new Uint8Array(hex.match(/.{1,2}/g)?.map((byte) => Number.parseInt(byte, 16)) ?? []);
}

async function digest(value: string) {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}

export async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 }, material, 256);
  return { hash: bytesToHex(new Uint8Array(bits)), salt: bytesToHex(salt) };
}

export async function ensureAuthTables() {
  const { DB } = getBindings();
  await DB.batch([
    DB.prepare('CREATE TABLE IF NOT EXISTS app_users (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, email TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, role TEXT NOT NULL DEFAULT \'recruiter\', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS app_sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS idx_app_sessions_token ON app_sessions (token_hash)'),
  ]);
}

export async function createSession(userId: string) {
  await ensureAuthTables();
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await digest(token);
  const now = Date.now();
  await getBindings().DB.prepare('INSERT INTO app_sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)').bind(createId('session'), userId, tokenHash, now + SESSION_DAYS * 86400000, now).run();
  return token;
}

export async function getSessionUser(request: Request) {
  await ensureAuthTables();
  const cookie = request.headers.get('cookie') ?? '';
  const token = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  if (!token) return null;
  const tokenHash = await digest(decodeURIComponent(token));
  return getBindings().DB.prepare('SELECT app_users.id, app_users.email, app_users.full_name, app_users.role, app_users.organization_id FROM app_sessions JOIN app_users ON app_users.id = app_sessions.user_id WHERE app_sessions.token_hash = ? AND app_sessions.expires_at > ? LIMIT 1').bind(tokenHash, Date.now()).first<{ id: string; email: string; full_name: string; role: string; organization_id: string }>();
}

export async function deleteSession(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  const token = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  if (!token) return;
  await ensureAuthTables();
  await getBindings().DB.prepare('DELETE FROM app_sessions WHERE token_hash = ?').bind(await digest(decodeURIComponent(token))).run();
}

export function sessionCookie(token: string, request: Request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

export function expiredSessionCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export async function registerUser(fullName: string, email: string, password: string) {
  await ensureAuthTables();
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await getBindings().DB.prepare('SELECT id FROM app_users WHERE email = ? LIMIT 1').bind(normalizedEmail).first();
  if (existing) throw new Error('An account with this email already exists.');
  const credentials = await hashPassword(password);
  const id = createId('user');
  const now = Date.now();
  await getBindings().DB.prepare('INSERT INTO app_users (id, organization_id, email, full_name, password_hash, password_salt, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, DEFAULT_ORG_ID, normalizedEmail, fullName.trim(), credentials.hash, credentials.salt, 'recruiter', now, now).run();
  return { id, email: normalizedEmail, fullName: fullName.trim(), role: 'recruiter' };
}

export async function authenticateUser(email: string, password: string) {
  await ensureAuthTables();
  const user = await getBindings().DB.prepare('SELECT id, email, full_name, role, password_hash, password_salt FROM app_users WHERE email = ? LIMIT 1').bind(email.trim().toLowerCase()).first<{ id: string; email: string; full_name: string; role: string; password_hash: string; password_salt: string }>();
  if (!user) return null;
  const attempt = await hashPassword(password, user.password_salt);
  if (attempt.hash !== user.password_hash) return null;
  return { id: user.id, email: user.email, fullName: user.full_name, role: user.role };
}
