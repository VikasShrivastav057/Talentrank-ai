import { createId, DEFAULT_ORG_ID, getBindings } from './server';

export const SESSION_COOKIE = 'talentrank_session';
const ADMIN_ROLE = 'admin';

export type SessionUser = {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'recruiter';
  status: 'invited' | 'active' | 'suspended';
  organization_id: string;
  organization_name: string;
  session_version: number;
};

export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export const adminEmail = () => normalizeEmail(process.env.ADMIN_EMAIL ?? '');
export const isAdministratorEmail = (email: string) =>
  Boolean(adminEmail()) && normalizeEmail(email) === adminEmail();

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) =>
  new Uint8Array(
    hex.match(/.{1,2}/g)?.map((byte) => Number.parseInt(byte, 16)) ?? [],
  );
const digest = async (value: string) =>
  toHex(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
    ),
  );

export async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex
    ? fromHex(saltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100_000 },
    key,
    256,
  );
  return { hash: toHex(new Uint8Array(bits)), salt: toHex(salt) };
}

export function validatePassword(password: string) {
  if (password.length < 10) return 'Use at least 10 characters.';
  if (!/[A-Z]/.test(password)) return 'Add an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Add a lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Add a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Add a special character.';
  if (/password|qwerty|letmein|welcome|123456/i.test(password))
    return 'Choose a less common password.';
  return null;
}

async function addColumns(table: string, definitions: Array<[string, string]>) {
  const { DB } = getBindings();
  const columns = new Set(
    (await DB.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>())
      .results.map((column) => column.name),
  );
  for (const [name, definition] of definitions)
    if (!columns.has(name))
      await DB.prepare(
        `ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`,
      ).run();
}

export async function ensureAuthTables() {
  const { DB } = getBindings();
  await DB.batch([
    DB.prepare("CREATE TABLE IF NOT EXISTS organizations (id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
    DB.prepare("CREATE TABLE IF NOT EXISTS app_users (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, email TEXT NOT NULL UNIQUE, full_name TEXT NOT NULL, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'recruiter', status TEXT NOT NULL DEFAULT 'active', email_verified INTEGER NOT NULL DEFAULT 0, job_title TEXT, phone_number TEXT, invitation_accepted_at INTEGER, last_login_at INTEGER, session_version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
    DB.prepare('CREATE TABLE IF NOT EXISTS app_sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, session_version INTEGER NOT NULL DEFAULT 1, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, last_seen_at INTEGER, ip_address TEXT, user_agent TEXT)'),
    DB.prepare("CREATE TABLE IF NOT EXISTS user_invitations (id TEXT PRIMARY KEY, email TEXT NOT NULL, full_name TEXT NOT NULL, organization_id TEXT NOT NULL, invited_by TEXT NOT NULL, job_title TEXT, phone_number TEXT, token_hash TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'pending', expires_at INTEGER NOT NULL, accepted_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"),
    DB.prepare("CREATE TABLE IF NOT EXISTS login_events (id TEXT PRIMARY KEY, user_id TEXT, organization_id TEXT, email TEXT NOT NULL, login_method TEXT NOT NULL, logged_in_at INTEGER NOT NULL, ip_address TEXT, user_agent TEXT, device_summary TEXT, device_fingerprint_hash TEXT, is_new_device INTEGER NOT NULL DEFAULT 0, notification_sent INTEGER NOT NULL DEFAULT 0, notification_error TEXT, created_at INTEGER NOT NULL)"),
    DB.prepare('CREATE TABLE IF NOT EXISTS auth_attempts (attempt_key TEXT PRIMARY KEY, failure_count INTEGER NOT NULL DEFAULT 0, locked_until INTEGER, updated_at INTEGER NOT NULL)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS idx_app_sessions_token ON app_sessions (token_hash)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS idx_app_sessions_user ON app_sessions (user_id)'),
    DB.prepare('CREATE INDEX IF NOT EXISTS idx_users_org_status ON app_users (organization_id, status)'),
    DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_one_global_admin ON app_users (role) WHERE role = 'admin'"),
    DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_invitation_open_email ON user_invitations (email) WHERE status = 'pending'"),
    DB.prepare('CREATE INDEX IF NOT EXISTS idx_login_events_created ON login_events (created_at)'),
  ]);
  await addColumns('organizations', [
    ['status', "TEXT NOT NULL DEFAULT 'active'"],
    ['updated_at', 'INTEGER NOT NULL DEFAULT 0'],
  ]);
  await addColumns('app_users', [
    ['status', "TEXT NOT NULL DEFAULT 'active'"],
    ['email_verified', 'INTEGER NOT NULL DEFAULT 0'],
    ['job_title', 'TEXT'],
    ['phone_number', 'TEXT'],
    ['invitation_accepted_at', 'INTEGER'],
    ['last_login_at', 'INTEGER'],
    ['session_version', 'INTEGER NOT NULL DEFAULT 1'],
  ]);
  await addColumns('app_sessions', [
    ['session_version', 'INTEGER NOT NULL DEFAULT 1'],
    ['last_seen_at', 'INTEGER'],
    ['ip_address', 'TEXT'],
    ['user_agent', 'TEXT'],
  ]);
  const now = Date.now();
  await DB.prepare("INSERT INTO organizations (id, name, status, created_at, updated_at) VALUES (?, ?, 'active', ?, ?) ON CONFLICT(id) DO NOTHING")
    .bind(DEFAULT_ORG_ID, 'TalentRank Recruiting', now, now)
    .run();
}

export async function writeAudit(
  actor: string,
  action: string,
  targetType: string,
  targetId: string | null,
  organizationId: string,
  metadata: Record<string, unknown> = {},
) {
  await getBindings().DB.prepare('INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(createId('audit'), organizationId, actor, action, targetType, targetId, JSON.stringify(metadata), Date.now())
    .run();
}

export function requestMetadata(request: Request) {
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const userAgent = request.headers.get('user-agent')?.slice(0, 500) ?? null;
  return {
    ip,
    userAgent,
    deviceSummary: userAgent
      ? /mobile|android|iphone|ipad/i.test(userAgent)
        ? 'Mobile browser'
        : 'Desktop browser'
      : 'Unknown device',
  };
}

async function readToken(request: Request) {
  const cookie = request.headers.get('cookie') ?? '';
  const token = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1);
  return token ? decodeURIComponent(token) : null;
}

export async function createSession(userId: string, request: Request, remember = false) {
  await ensureAuthTables();
  const { DB } = getBindings();
  const user = await DB.prepare('SELECT session_version FROM app_users WHERE id = ? LIMIT 1').bind(userId).first<{ session_version: number }>();
  if (!user) throw new Error('User not found');
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const maxAge = remember ? 14 * 86400 : 12 * 3600;
  const now = Date.now();
  const meta = requestMetadata(request);
  await DB.prepare('INSERT INTO app_sessions (id, user_id, token_hash, session_version, expires_at, created_at, last_seen_at, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(createId('session'), userId, await digest(token), user.session_version, now + maxAge * 1000, now, now, meta.ip, meta.userAgent)
    .run();
  return { token, maxAge };
}

export async function getSessionUser(request: Request) {
  await ensureAuthTables();
  const token = await readToken(request);
  if (!token) return null;
  return getBindings().DB.prepare("SELECT app_users.id, app_users.email, app_users.full_name, app_users.role, app_users.status, app_users.organization_id, app_users.session_version, organizations.name AS organization_name FROM app_sessions JOIN app_users ON app_users.id = app_sessions.user_id LEFT JOIN organizations ON organizations.id = app_users.organization_id WHERE app_sessions.token_hash = ? AND app_sessions.expires_at > ? AND app_users.status = 'active' AND app_sessions.session_version = app_users.session_version LIMIT 1")
    .bind(await digest(token), Date.now())
    .first<SessionUser>();
}

export async function requireAdmin(request: Request) {
  const user = await getSessionUser(request);
  return user?.role === ADMIN_ROLE && isAdministratorEmail(user.email) ? user : null;
}

export async function deleteSession(request: Request) {
  const token = await readToken(request);
  if (token) await getBindings().DB.prepare('DELETE FROM app_sessions WHERE token_hash = ?').bind(await digest(token)).run();
}

export function sessionCookie(token: string, request: Request, maxAge: number) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}
export const expiredSessionCookie = () => `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Secure`;

export async function registerAdministrator(fullName: string, email: string, password: string) {
  await ensureAuthTables();
  const normalized = normalizeEmail(email);
  if (!isAdministratorEmail(normalized)) throw new Error('Account creation is invitation-only.');
  const passwordError = validatePassword(password);
  if (passwordError) throw new Error(passwordError);
  const { DB } = getBindings();
  if (await DB.prepare('SELECT id FROM app_users WHERE email = ? LIMIT 1').bind(normalized).first()) throw new Error('Invalid email or password.');
  if (await DB.prepare("SELECT id FROM app_users WHERE role = 'admin' LIMIT 1").first()) throw new Error('Invalid email or password.');
  const credentials = await hashPassword(password);
  const id = createId('user');
  const now = Date.now();
  await DB.prepare("INSERT INTO app_users (id, organization_id, email, full_name, password_hash, password_salt, role, status, email_verified, invitation_accepted_at, session_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'admin', 'active', 1, ?, 1, ?, ?)")
    .bind(id, DEFAULT_ORG_ID, normalized, fullName.trim(), credentials.hash, credentials.salt, now, now, now)
    .run();
  await writeAudit(id, 'administrator_bootstrap', 'user', id, DEFAULT_ORG_ID);
  return { id };
}

export async function loginDelay(email: string, request: Request) {
  await ensureAuthTables();
  const key = await digest(`${normalizeEmail(email)}|${requestMetadata(request).ip ?? 'unknown'}`);
  const attempt = await getBindings().DB.prepare('SELECT locked_until FROM auth_attempts WHERE attempt_key = ?').bind(key).first<{ locked_until: number | null }>();
  return { key, lockedUntil: attempt?.locked_until ?? null };
}

export async function recordLoginFailure(key: string) {
  const { DB } = getBindings();
  const row = await DB.prepare('SELECT failure_count FROM auth_attempts WHERE attempt_key = ?').bind(key).first<{ failure_count: number }>();
  const count = (row?.failure_count ?? 0) + 1;
  await DB.prepare('INSERT INTO auth_attempts (attempt_key, failure_count, locked_until, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(attempt_key) DO UPDATE SET failure_count = excluded.failure_count, locked_until = excluded.locked_until, updated_at = excluded.updated_at')
    .bind(key, count, count >= 5 ? Date.now() + 10 * 60000 : null, Date.now()).run();
}

export async function authenticateUser(email: string, password: string) {
  await ensureAuthTables();
  const user = await getBindings().DB.prepare("SELECT app_users.*, organizations.name AS organization_name FROM app_users LEFT JOIN organizations ON organizations.id = app_users.organization_id WHERE app_users.email = ? LIMIT 1")
    .bind(normalizeEmail(email)).first<Record<string, string | number | null>>();
  if (!user || user.status !== 'active') return null;
  if ((await hashPassword(password, String(user.password_salt))).hash !== user.password_hash) return null;
  if (isAdministratorEmail(String(user.email))) {
    const other = await getBindings().DB.prepare("SELECT id FROM app_users WHERE role = 'admin' AND id != ? LIMIT 1").bind(user.id).first();
    if (other) return null;
    if (user.role !== 'admin' || user.full_name !== user.email) {
      await getBindings().DB.prepare("UPDATE app_users SET role = 'admin', full_name = email, email_verified = 1, updated_at = ? WHERE id = ?").bind(Date.now(), user.id).run();
      await writeAudit(String(user.id), 'administrator_bootstrap', 'user', String(user.id), String(user.organization_id));
      user.role = 'admin';
      user.full_name = user.email;
    }
  } else if (user.role === 'admin' || !user.email_verified) return null;
  return { id: String(user.id), email: String(user.email), fullName: String(user.full_name), role: user.role as 'admin' | 'recruiter', organizationId: String(user.organization_id), organizationName: String(user.organization_name ?? 'TalentRank Recruiting') };
}

export async function completeSuccessfulLogin(user: Awaited<ReturnType<typeof authenticateUser>> & {}, request: Request) {
  if (!user) throw new Error('User missing');
  const { DB } = getBindings();
  const now = Date.now();
  const meta = requestMetadata(request);
  const fingerprint = await digest(`${meta.ip ?? ''}|${meta.userAgent ?? ''}`);
  const previous = await DB.prepare('SELECT id FROM login_events WHERE user_id = ? AND device_fingerprint_hash = ? LIMIT 1').bind(user.id, fingerprint).first();
  const eventId = createId('login');
  await DB.batch([
    DB.prepare('DELETE FROM auth_attempts WHERE updated_at < ?').bind(now - 30 * 86400000),
    DB.prepare('UPDATE app_users SET last_login_at = ?, updated_at = ? WHERE id = ?').bind(now, now, user.id),
    DB.prepare('INSERT INTO login_events (id, user_id, organization_id, email, login_method, logged_in_at, ip_address, user_agent, device_summary, device_fingerprint_hash, is_new_device, notification_sent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)').bind(eventId, user.id, user.organizationId, user.email, 'password', now, meta.ip, meta.userAgent, meta.deviceSummary, fingerprint, previous ? 0 : 1, now),
  ]);
  await writeAudit(user.id, previous ? 'successful_login' : 'new_device_login', 'login_event', eventId, user.organizationId);
  return { eventId, isNewDevice: !previous, ...meta, loggedInAt: now };
}

export async function createInvitation(input: { fullName: string; email: string; organizationId: string; invitedBy: string; jobTitle?: string | null; phoneNumber?: string | null }) {
  await ensureAuthTables();
  const { DB } = getBindings();
  const email = normalizeEmail(input.email);
  if (isAdministratorEmail(email)) throw new Error('This address is reserved for the administrator.');
  if (await DB.prepare('SELECT id FROM app_users WHERE email = ?').bind(email).first()) throw new Error('This email is already registered or invited.');
  if (await DB.prepare("SELECT id FROM user_invitations WHERE email = ? AND status = 'pending' AND expires_at > ?").bind(email, Date.now()).first()) throw new Error('This email is already registered or invited.');
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const id = createId('invite');
  const now = Date.now();
  await DB.prepare("INSERT INTO user_invitations (id, email, full_name, organization_id, invited_by, job_title, phone_number, token_hash, status, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)")
    .bind(id, email, input.fullName.trim(), input.organizationId, input.invitedBy, input.jobTitle ?? null, input.phoneNumber ?? null, await digest(token), now + 72 * 3600000, now, now).run();
  await writeAudit(input.invitedBy, 'user_invitation', 'invitation', id, input.organizationId, { email });
  return { id, token, email, expiresAt: now + 72 * 3600000 };
}

export async function acceptInvitation(token: string, password: string) {
  const error = validatePassword(password);
  if (error) throw new Error(error);
  await ensureAuthTables();
  const { DB } = getBindings();
  const invite = await DB.prepare("SELECT * FROM user_invitations WHERE token_hash = ? AND status = 'pending' AND expires_at > ? LIMIT 1").bind(await digest(token), Date.now()).first<Record<string, string | number | null>>();
  if (!invite) throw new Error('This invitation is invalid or has expired.');
  const credentials = await hashPassword(password);
  const id = createId('user');
  const now = Date.now();
  await DB.batch([
    DB.prepare("INSERT INTO app_users (id, organization_id, email, full_name, password_hash, password_salt, role, status, email_verified, job_title, phone_number, invitation_accepted_at, session_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'recruiter', 'active', 1, ?, ?, ?, 1, ?, ?)").bind(id, invite.organization_id, invite.email, invite.full_name, credentials.hash, credentials.salt, invite.job_title, invite.phone_number, now, now, now),
    DB.prepare("UPDATE user_invitations SET status = 'accepted', accepted_at = ?, updated_at = ? WHERE id = ?").bind(now, now, invite.id),
  ]);
  await writeAudit(id, 'invitation_acceptance', 'invitation', String(invite.id), String(invite.organization_id));
  return id;
}

export async function revokeUserSessions(userId: string) {
  await getBindings().DB.batch([
    getBindings().DB.prepare('UPDATE app_users SET session_version = session_version + 1, updated_at = ? WHERE id = ?').bind(Date.now(), userId),
    getBindings().DB.prepare('DELETE FROM app_sessions WHERE user_id = ?').bind(userId),
  ]);
}
