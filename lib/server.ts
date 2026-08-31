import { env } from 'cloudflare:workers';

export const DEFAULT_ORG_ID = 'talentrank-demo-org';

export function getBindings() {
  return env as unknown as Cloudflare.Env;
}

export function getRequestUser(request: Request) {
  return {
    id: request.headers.get('oai-authenticated-user-id') ?? 'local-recruiter',
    email: request.headers.get('oai-authenticated-user-email') ?? 'recruiter@talentrank.local',
  };
}

export function createId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`;
}

export async function ensureCoreTables() {
  const { DB } = getBindings();
  if (!DB) throw new Error('Database unavailable');
  await DB.batch([
    DB.prepare('CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, title TEXT NOT NULL, client TEXT, location TEXT, employment_type TEXT, minimum_experience REAL, jd_text TEXT NOT NULL, required_skills_json TEXT NOT NULL DEFAULT \'[]\', preferred_skills_json TEXT NOT NULL DEFAULT \'[]\', certifications_json TEXT NOT NULL DEFAULT \'[]\', domain_experience TEXT, notes TEXT, structured_jd_json TEXT NOT NULL DEFAULT \'{}\', status TEXT NOT NULL DEFAULT \'Open\', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS candidates (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, full_name TEXT NOT NULL, email TEXT, phone TEXT, location TEXT, current_title TEXT, current_company TEXT, total_experience REAL, relevant_experience REAL, skills_json TEXT NOT NULL DEFAULT \'[]\', tools_json TEXT NOT NULL DEFAULT \'[]\', certifications_json TEXT NOT NULL DEFAULT \'[]\', domains_json TEXT NOT NULL DEFAULT \'[]\', ai_summary TEXT, status TEXT NOT NULL DEFAULT \'New\', source TEXT NOT NULL DEFAULT \'Manual upload\', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS candidate_notes (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, author_user_id TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS candidate_resumes (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, original_filename TEXT NOT NULL, storage_path TEXT NOT NULL, content_type TEXT, resume_text TEXT, resume_hash TEXT NOT NULL UNIQUE, uploaded_at INTEGER NOT NULL, is_current INTEGER NOT NULL DEFAULT 1)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS resume_processing_jobs (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, job_id TEXT, filename TEXT NOT NULL, status TEXT NOT NULL, error_code TEXT, error_message TEXT, candidate_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)'),
  ]);
}
