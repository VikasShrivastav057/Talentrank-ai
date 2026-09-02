import type { CareerClassification } from './career-classifier';
import {
  analyzeJobStructure,
  JOB_ANALYSIS_VERSION,
  MATCHING_VERSION,
  scoreStructuredCandidate,
  type StructuredJobAnalysis,
} from './job-intelligence';
import type { CandidateProfile, CandidateScore } from './recruiting';
import { safeJson } from './recruiting';
import { createId, getBindings } from './server';

type Database = ReturnType<typeof getBindings>['DB'];

type CandidateRow = Record<string, unknown> & {
  id: string;
  full_name: string;
  current_title: string | null;
  resume_text: string | null;
};

type JobRow = Record<string, unknown> & {
  id: string;
  title: string;
  jd_text: string;
  structured_jd_json?: string | null;
  analysis_version?: string | null;
  job_description_hash?: string | null;
};

function text(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function number(value: unknown) {
  return Number(value ?? 0) || 0;
}

function rowToProfile(row: CandidateRow): CandidateProfile {
  return {
    full_name: row.full_name,
    email: text(row.email) || null,
    phone: text(row.phone) || null,
    location: text(row.location) || null,
    current_title: text(row.current_title) || 'Candidate profile',
    current_company: text(row.current_company) || null,
    total_experience: number(row.total_experience),
    relevant_experience: number(row.relevant_experience),
    skills: safeJson(text(row.skills_json), []),
    tools: safeJson(text(row.tools_json), []),
    certifications: safeJson(text(row.certifications_json), []),
    domains: safeJson(text(row.domains_json), []),
    education: safeJson(text(row.education_json), []),
    projects: safeJson(text(row.projects_json), []),
    previous_companies: safeJson(text(row.previous_companies_json), []),
    summary: text(row.ai_summary),
    best_fit_titles: safeJson(text(row.related_roles_json), []),
    evidence: safeJson(text(row.projects_json), []),
    resume_text: text(row.resume_text),
    analysis_mode: 'local',
    career_classification: safeJson<CareerClassification | undefined>(
      text(row.classification_data_json),
      undefined,
    ),
    resume_parse: {
      status: (text(row.completeness_status) || 'INCOMPLETE') as
        | 'COMPLETE'
        | 'LIKELY_COMPLETE'
        | 'INCOMPLETE'
        | 'FAILED',
      score: number(row.completeness_score),
      extractedCharacters: number(row.extracted_char_count),
      pageCount: row.page_count === null ? null : number(row.page_count),
      employmentSignals: 0,
      sectionSignals: [],
      concerns: [],
      parserVersion: text(row.parser_version),
    },
  };
}

async function saveMatch(
  DB: Database,
  candidateId: string,
  jobId: string,
  score: CandidateScore,
) {
  await DB.prepare(
    'INSERT INTO candidate_job_scores (id, candidate_id, job_id, overall_score, domain_match_score, must_have_score, experience_score, project_score, preferred_score, evidence_score, matched_skills_json, missing_skills_json, strengths_json, gaps_json, recommendation, resume_evidence_json, model_used, detailed_breakdown_json, requirement_results_json, match_level, scoring_version, status, error_message, scored_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(candidate_id, job_id) DO UPDATE SET overall_score = excluded.overall_score, domain_match_score = excluded.domain_match_score, must_have_score = excluded.must_have_score, experience_score = excluded.experience_score, project_score = excluded.project_score, preferred_score = excluded.preferred_score, evidence_score = excluded.evidence_score, matched_skills_json = excluded.matched_skills_json, missing_skills_json = excluded.missing_skills_json, strengths_json = excluded.strengths_json, gaps_json = excluded.gaps_json, recommendation = excluded.recommendation, resume_evidence_json = excluded.resume_evidence_json, model_used = excluded.model_used, detailed_breakdown_json = excluded.detailed_breakdown_json, requirement_results_json = excluded.requirement_results_json, match_level = excluded.match_level, scoring_version = excluded.scoring_version, status = excluded.status, error_message = excluded.error_message, scored_at = excluded.scored_at',
  )
    .bind(
      createId('score'),
      candidateId,
      jobId,
      score.overall_score,
      score.domain_match_score ?? 0,
      score.must_have_score,
      score.experience_score,
      score.project_score,
      score.preferred_score,
      score.evidence_score,
      JSON.stringify(score.matched_skills),
      JSON.stringify(score.missing_skills),
      JSON.stringify(score.strengths),
      JSON.stringify(score.gaps),
      score.recommendation,
      JSON.stringify(score.resume_evidence),
      score.model_used ?? MATCHING_VERSION,
      JSON.stringify(score.detailed_breakdown ?? {}),
      JSON.stringify(score.requirement_results ?? []),
      score.match_level ?? 'Weak Match',
      MATCHING_VERSION,
      'completed',
      null,
      Date.now(),
    )
    .run();
  await DB.prepare(
    'UPDATE candidate_job_scores SET professional_function_match = ?, role_match = ?, critical_requirement_match = ?, responsibility_match = ?, functional_experience_match = ?, technical_match = ?, platform_match = ?, candidate_category = ?, explanation = ?, potential_gap = ?, status = ? WHERE candidate_id = ? AND job_id = ?',
  )
    .bind(
      score.professional_function_match ?? 0,
      score.role_match ?? 0,
      score.critical_requirement_match ?? 0,
      score.responsibility_match ?? 0,
      score.functional_experience_match ?? 0,
      score.technical_match ?? 0,
      score.platform_match ?? 0,
      score.candidate_category ?? 'NOT_RECOMMENDED',
      score.explanation ?? null,
      score.potential_gap ?? null,
      score.candidate_category === 'PENDING_REPROCESSING'
        ? 'pending_reprocessing'
        : 'completed',
      candidateId,
      jobId,
    )
    .run();
}

async function analyzeAndPersistJob(DB: Database, job: JobRow) {
  const hash = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(job.jd_text),
      ),
    ),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');
  const stored = safeJson<StructuredJobAnalysis | null>(
    text(job.structured_jd_json),
    null,
  );
  if (
    stored &&
    job.analysis_version === JOB_ANALYSIS_VERSION &&
    job.job_description_hash === hash
  ) {
    await DB.prepare(
      "UPDATE jobs SET matching_status = 'matching', matching_error = NULL, updated_at = ? WHERE id = ?",
    )
      .bind(Date.now(), job.id)
      .run();
    return stored;
  }
  const analysis = analyzeJobStructure(job.jd_text, job.title);
  await DB.prepare(
    'UPDATE jobs SET structured_jd_json = ?, required_skills_json = ?, preferred_skills_json = ?, job_family = ?, primary_role = ?, role_type = ?, required_architecture_level = ?, job_description_hash = ?, critical_requirements_json = ?, important_requirements_json = ?, optional_requirements_json = ?, analysis_version = ?, professional_function = ?, platform = ?, matching_status = ?, matching_error = NULL, updated_at = ? WHERE id = ?',
  )
    .bind(
      JSON.stringify(analysis),
      JSON.stringify(analysis.critical_requirements),
      JSON.stringify(analysis.important_requirements),
      analysis.job_family,
      analysis.primary_role,
      analysis.role_type,
      analysis.required_architecture_level,
      hash,
      JSON.stringify(analysis.critical_requirements),
      JSON.stringify(analysis.important_requirements),
      JSON.stringify(analysis.optional_requirements),
      JOB_ANALYSIS_VERSION,
      analysis.professional_function.primary,
      analysis.platform,
      'matching',
      Date.now(),
      job.id,
    )
    .run();
  return analysis;
}

export async function matchJobAgainstTalentPool(
  DB: Database,
  organizationId: string,
  jobId: string,
) {
  const job = await DB.prepare(
    'SELECT id, title, jd_text, structured_jd_json, analysis_version, job_description_hash FROM jobs WHERE id = ? AND organization_id = ? LIMIT 1',
  )
    .bind(jobId, organizationId)
    .first<JobRow>();
  if (!job) throw new Error('Job not found.');
  const analysis = await analyzeAndPersistJob(DB, job);
  const rows = await DB.prepare(
    'SELECT candidates.*, candidate_resumes.resume_text, candidate_resumes.completeness_status, candidate_resumes.completeness_score, candidate_resumes.extracted_char_count, candidate_resumes.page_count, candidate_resumes.parser_version FROM candidates LEFT JOIN candidate_resumes ON candidate_resumes.candidate_id = candidates.id AND candidate_resumes.is_current = 1 WHERE candidates.organization_id = ?',
  )
    .bind(organizationId)
    .all<CandidateRow>();
  let completed = 0;
  let failed = 0;
  for (const row of rows.results) {
    try {
      const profile = rowToProfile(row);
      await saveMatch(
        DB,
        row.id,
        job.id,
        scoreStructuredCandidate(profile, analysis),
      );
      completed += 1;
    } catch {
      failed += 1;
    }
  }
  await DB.prepare('DELETE FROM applications WHERE job_id = ? AND source = ?')
    .bind(job.id, 'Talent pool scoring backfill')
    .run();
  await DB.prepare(
    'UPDATE jobs SET matching_status = ?, matching_error = ?, last_matched_at = ?, updated_at = ? WHERE id = ?',
  )
    .bind(
      failed ? 'completed_with_errors' : 'completed',
      failed ? `${failed} candidate records could not be matched.` : null,
      Date.now(),
      Date.now(),
      job.id,
    )
    .run();
  return { completed, failed, analysis };
}

export async function matchCandidateAgainstActiveJobs(
  DB: Database,
  organizationId: string,
  candidateId: string,
) {
  const candidate = await DB.prepare(
    'SELECT candidates.*, candidate_resumes.resume_text, candidate_resumes.completeness_status, candidate_resumes.completeness_score, candidate_resumes.extracted_char_count, candidate_resumes.page_count, candidate_resumes.parser_version FROM candidates LEFT JOIN candidate_resumes ON candidate_resumes.candidate_id = candidates.id AND candidate_resumes.is_current = 1 WHERE candidates.id = ? AND candidates.organization_id = ? LIMIT 1',
  )
    .bind(candidateId, organizationId)
    .first<CandidateRow>();
  if (!candidate)
    throw new Error('Candidate not found after resume processing.');
  const profile = rowToProfile(candidate);
  const jobs = await DB.prepare(
    "SELECT id, title, jd_text, structured_jd_json, analysis_version, job_description_hash FROM jobs WHERE organization_id = ? AND status = 'Open'",
  )
    .bind(organizationId)
    .all<JobRow>();
  let completed = 0;
  for (const job of jobs.results) {
    const storedAnalysis = safeJson<StructuredJobAnalysis | null>(
      text(job.structured_jd_json),
      null,
    );
    const analysis =
      storedAnalysis && job.analysis_version === JOB_ANALYSIS_VERSION
        ? storedAnalysis
        : await analyzeAndPersistJob(DB, job);
    await saveMatch(
      DB,
      candidate.id,
      job.id,
      scoreStructuredCandidate(profile, analysis),
    );
    completed += 1;
  }
  return { completed };
}
