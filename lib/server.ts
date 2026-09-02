import { env } from 'cloudflare:workers';

export const DEFAULT_ORG_ID = 'talentrank-demo-org';

export function getBindings() {
  return env as unknown as Cloudflare.Env;
}

export function getRequestUser(request: Request) {
  return {
    id: request.headers.get('oai-authenticated-user-id') ?? 'local-recruiter',
    email:
      request.headers.get('oai-authenticated-user-email') ??
      'recruiter@talentrank.local',
  };
}

export function createId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`;
}

export async function ensureCoreTables() {
  const { DB } = getBindings();
  if (!DB) throw new Error('Database unavailable');
  await DB.batch([
    DB.prepare(
      "CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, title TEXT NOT NULL, client TEXT, location TEXT, employment_type TEXT, minimum_experience REAL, jd_text TEXT NOT NULL, required_skills_json TEXT NOT NULL DEFAULT '[]', preferred_skills_json TEXT NOT NULL DEFAULT '[]', certifications_json TEXT NOT NULL DEFAULT '[]', domain_experience TEXT, notes TEXT, structured_jd_json TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'Open', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
    ),
    DB.prepare(
      "CREATE TABLE IF NOT EXISTS candidates (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, full_name TEXT NOT NULL, email TEXT, phone TEXT, location TEXT, current_title TEXT, current_company TEXT, total_experience REAL, relevant_experience REAL, skills_json TEXT NOT NULL DEFAULT '[]', tools_json TEXT NOT NULL DEFAULT '[]', certifications_json TEXT NOT NULL DEFAULT '[]', domains_json TEXT NOT NULL DEFAULT '[]', ai_summary TEXT, primary_role TEXT, primary_domain TEXT, related_roles_json TEXT NOT NULL DEFAULT '[]', domain_strengths_json TEXT NOT NULL DEFAULT '[]', architecture_level TEXT, classification_version TEXT, status TEXT NOT NULL DEFAULT 'New', source TEXT NOT NULL DEFAULT 'Manual upload', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
    ),
    DB.prepare(
      'CREATE TABLE IF NOT EXISTS candidate_notes (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, author_user_id TEXT NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL)',
    ),
    DB.prepare(
      'CREATE TABLE IF NOT EXISTS candidate_resumes (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, original_filename TEXT NOT NULL, storage_path TEXT NOT NULL, content_type TEXT, resume_text TEXT, resume_hash TEXT NOT NULL UNIQUE, uploaded_at INTEGER NOT NULL, is_current INTEGER NOT NULL DEFAULT 1)',
    ),
    DB.prepare(
      'CREATE TABLE IF NOT EXISTS resume_processing_jobs (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, job_id TEXT, filename TEXT NOT NULL, status TEXT NOT NULL, error_code TEXT, error_message TEXT, candidate_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
    ),
    DB.prepare(
      "CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, job_id TEXT NOT NULL, resume_id TEXT, application_date INTEGER NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'New', UNIQUE(candidate_id, job_id))",
    ),
    DB.prepare(
      'CREATE TABLE IF NOT EXISTS candidate_job_scores (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, job_id TEXT NOT NULL, overall_score INTEGER NOT NULL, must_have_score INTEGER NOT NULL, experience_score INTEGER NOT NULL, project_score INTEGER NOT NULL, preferred_score INTEGER NOT NULL, evidence_score INTEGER NOT NULL, matched_skills_json TEXT NOT NULL, missing_skills_json TEXT NOT NULL, strengths_json TEXT NOT NULL, gaps_json TEXT NOT NULL, recommendation TEXT NOT NULL, resume_evidence_json TEXT NOT NULL, model_used TEXT NOT NULL, scored_at INTEGER NOT NULL, UNIQUE(candidate_id, job_id))',
    ),
    DB.prepare(
      'CREATE TABLE IF NOT EXISTS candidate_best_fit_titles (id TEXT PRIMARY KEY, candidate_id TEXT NOT NULL, job_title TEXT NOT NULL, confidence REAL NOT NULL, reason TEXT NOT NULL, created_at INTEGER NOT NULL)',
    ),
    DB.prepare(
      "CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, user_id TEXT NOT NULL, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT, metadata_json TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL)",
    ),
    DB.prepare(
      "CREATE TABLE IF NOT EXISTS organization_settings (organization_id TEXT PRIMARY KEY, organization_name TEXT NOT NULL, scoring_weights_json TEXT NOT NULL, intake_settings_json TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL)",
    ),
  ]);

  const candidateColumns = new Set(
    (
      await DB.prepare('PRAGMA table_info(candidates)').all<{ name: string }>()
    ).results.map((column) => column.name),
  );
  const processingColumns = new Set(
    (
      await DB.prepare('PRAGMA table_info(resume_processing_jobs)').all<{
        name: string;
      }>()
    ).results.map((column) => column.name),
  );
  const resumeColumns = new Set(
    (
      await DB.prepare('PRAGMA table_info(candidate_resumes)').all<{
        name: string;
      }>()
    ).results.map((column) => column.name),
  );
  const settingsColumns = new Set(
    (
      await DB.prepare('PRAGMA table_info(organization_settings)').all<{
        name: string;
      }>()
    ).results.map((column) => column.name),
  );
  const scoreColumns = new Set(
    (
      await DB.prepare('PRAGMA table_info(candidate_job_scores)').all<{
        name: string;
      }>()
    ).results.map((column) => column.name),
  );
  const jobColumns = new Set(
    (
      await DB.prepare('PRAGMA table_info(jobs)').all<{ name: string }>()
    ).results.map((column) => column.name),
  );
  const candidateDefinitions = [
    ['linkedin_url', 'TEXT'],
    ['education_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['projects_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['previous_companies_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['primary_role', 'TEXT'],
    ['primary_domain', 'TEXT'],
    ['related_roles_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['domain_strengths_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['architecture_level', 'TEXT'],
    ['architecture_ownership_level', 'INTEGER NOT NULL DEFAULT 0'],
    ['primary_role_confidence', 'INTEGER NOT NULL DEFAULT 0'],
    ['developer_strength', 'INTEGER NOT NULL DEFAULT 0'],
    ['architect_strength', 'INTEGER NOT NULL DEFAULT 0'],
    ['seniority', 'TEXT'],
    ['leadership_level', 'TEXT'],
    ['classification_reason_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['specialization_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['classification_version', 'TEXT'],
    ['classification_data_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['professional_function', 'TEXT'],
    ['secondary_professional_functions_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['function_confidence', 'INTEGER NOT NULL DEFAULT 0'],
    ['functional_experience_years', 'REAL NOT NULL DEFAULT 0'],
  ];
  const jobDefinitions = [
    ['job_family', 'TEXT'],
    ['primary_role', 'TEXT'],
    ['role_type', 'TEXT'],
    ['required_architecture_level', 'INTEGER NOT NULL DEFAULT 0'],
    ['job_description_hash', 'TEXT'],
    ['critical_requirements_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['important_requirements_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['optional_requirements_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['analysis_version', 'TEXT'],
    ['matching_status', "TEXT NOT NULL DEFAULT 'pending'"],
    ['matching_error', 'TEXT'],
    ['last_matched_at', 'INTEGER'],
    ['professional_function', 'TEXT'],
    ['platform', 'TEXT'],
  ];
  const scoreDefinitions = [
    ['domain_match_score', 'INTEGER NOT NULL DEFAULT 0'],
    ['detailed_breakdown_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['requirement_results_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['match_level', "TEXT NOT NULL DEFAULT 'Weak Match'"],
    ['scoring_version', 'TEXT'],
    ['status', "TEXT NOT NULL DEFAULT 'pending'"],
    ['error_message', 'TEXT'],
    ['professional_function_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['role_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['critical_requirement_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['responsibility_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['functional_experience_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['technical_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['platform_match', 'INTEGER NOT NULL DEFAULT 0'],
    ['candidate_category', "TEXT NOT NULL DEFAULT 'NOT_RECOMMENDED'"],
    ['explanation', 'TEXT'],
    ['potential_gap', 'TEXT'],
    ['ai_recruiter_notes_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['notes_version', 'TEXT'],
    ['notes_status', "TEXT NOT NULL DEFAULT 'pending'"],
    ['notes_updated_at', 'INTEGER'],
  ];
  const processingDefinitions = [
    ['stage', "TEXT NOT NULL DEFAULT 'queued'"],
    ['progress', 'INTEGER NOT NULL DEFAULT 0'],
    ['file_size', 'INTEGER NOT NULL DEFAULT 0'],
    ['resume_hash', 'TEXT'],
    ['storage_path', 'TEXT'],
    ['attempt_count', 'INTEGER NOT NULL DEFAULT 1'],
    ['completed_at', 'INTEGER'],
  ];
  const resumeDefinitions = [
    ['file_size', 'INTEGER NOT NULL DEFAULT 0'],
    ['extracted_char_count', 'INTEGER NOT NULL DEFAULT 0'],
    ['page_count', 'INTEGER'],
    ['parser_version', 'TEXT'],
    ['completeness_status', "TEXT NOT NULL DEFAULT 'INCOMPLETE'"],
    ['completeness_score', 'INTEGER NOT NULL DEFAULT 0'],
    ['parse_attempts', 'INTEGER NOT NULL DEFAULT 1'],
    ['last_parse_error', 'TEXT'],
    ['last_processed_at', 'INTEGER'],
    ['structured_resume_json', "TEXT NOT NULL DEFAULT '{}'"],
  ];
  const additions = [
    ...candidateDefinitions
      .filter(([name]) => !candidateColumns.has(name))
      .map(([name, definition]) =>
        DB.prepare(`ALTER TABLE candidates ADD COLUMN ${name} ${definition}`),
      ),
    ...processingDefinitions
      .filter(([name]) => !processingColumns.has(name))
      .map(([name, definition]) =>
        DB.prepare(
          `ALTER TABLE resume_processing_jobs ADD COLUMN ${name} ${definition}`,
        ),
      ),
    ...resumeDefinitions
      .filter(([name]) => !resumeColumns.has(name))
      .map(([name, definition]) =>
        DB.prepare(
          `ALTER TABLE candidate_resumes ADD COLUMN ${name} ${definition}`,
        ),
      ),
    ...jobDefinitions
      .filter(([name]) => !jobColumns.has(name))
      .map(([name, definition]) =>
        DB.prepare(`ALTER TABLE jobs ADD COLUMN ${name} ${definition}`),
      ),
    ...(!settingsColumns.has('intake_settings_json')
      ? [
          DB.prepare(
            "ALTER TABLE organization_settings ADD COLUMN intake_settings_json TEXT NOT NULL DEFAULT '{}'",
          ),
        ]
      : []),
    ...scoreDefinitions
      .filter(([name]) => !scoreColumns.has(name))
      .map(([name, definition]) =>
        DB.prepare(
          `ALTER TABLE candidate_job_scores ADD COLUMN ${name} ${definition}`,
        ),
      ),
  ];
  if (additions.length) await DB.batch(additions);
}
