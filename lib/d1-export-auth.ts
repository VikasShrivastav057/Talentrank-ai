export interface ReadResult {
  success: boolean;
  results: Record<string, unknown>[];
  meta?: { rows_written?: number; changed_db?: boolean };
}
export interface ReadStatement {
  bind(...values: (string | number | null)[]): ReadStatement;
  all(): Promise<ReadResult>;
}
export interface D1Reader {
  prepare(sql: string): ReadStatement;
  batch(statements: ReadStatement[]): Promise<ReadResult[]>;
}
export interface ExportConfig {
  enabled?: string;
  secret?: string;
  adminEmail?: string;
}
export class ExportFailure extends Error {
  status: number;
  constructor(status = 503) { super('D1 export unavailable.'); this.status = status; }
}
export async function sha256(value: string): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), b => b.toString(16).padStart(2, '0')).join('');
}
export function checkRead(result: ReadResult) {
  if (!result.success || !Array.isArray(result.results) || result.meta?.rows_written !== 0 || result.meta?.changed_db === true) throw new ExportFailure();
}
export async function authorizeExport(request: Request, db: D1Reader, config: ExportConfig, now = Date.now()) {
  if (config.enabled !== 'true') throw new ExportFailure(404);
  if (request.method !== 'POST') throw new ExportFailure(405);
  const url = new URL(request.url);
  if (url.protocol !== 'https:' || request.headers.get('origin') !== url.origin ||
      request.headers.get('sec-fetch-site') === 'cross-site' || url.search) throw new ExportFailure(403);
  const match = /^v1\.(\d{13})\.(\d{13})\.([a-f0-9]{64})$/.exec(config.secret ?? '');
  if (!match) throw new ExportFailure(403);
  const issued = Number(match[1]), expires = Number(match[2]);
  if (issued > now || expires <= now || expires <= issued || expires - issued > 15 * 60_000) throw new ExportFailure(403);
  const supplied = request.headers.get('x-d1-export-secret') ?? '';
  if (supplied.length > 200) throw new ExportFailure(403);
  const expectedHash = await sha256(config.secret!);
  const suppliedHash = await sha256(supplied);
  let different = 0;
  for (let i = 0; i < expectedHash.length; i++) different |= expectedHash.charCodeAt(i) ^ suppliedHash.charCodeAt(i);
  if (different) throw new ExportFailure(403);
  const cookies = (request.headers.get('cookie') ?? '').split(';').map(x => x.trim()).filter(x => x.startsWith('talentrank_session='));
  if (cookies.length !== 1) throw new ExportFailure(401);
  const token = cookies[0].slice('talentrank_session='.length);
  if (!/^[a-f0-9]{64}$/.test(token)) throw new ExportFailure(401);
  const email = config.adminEmail?.trim().toLowerCase();
  if (!email) throw new ExportFailure(403);
  // Do not call the application's auth helpers: they initialize tables and write.
  const statement = db.prepare("SELECT u.id FROM app_sessions s JOIN app_users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND s.session_version = u.session_version AND u.status = 'active' AND u.role = 'admin' AND lower(trim(u.email)) = ? LIMIT 1")
    .bind(await sha256(token), now, email);
  const result = await statement.all();
  checkRead(result);
  if (result.results.length !== 1) throw new ExportFailure(403);
  return statement;
}
