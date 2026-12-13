import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { analyzeResume } from '@/lib/openai';
import { assessResumeCompleteness, isResumeReady } from '@/lib/resume-quality';
import { buildCandidateInsights } from '@/lib/candidate-insights';
import {
  CAREER_CLASSIFIER_VERSION,
  classifyCareer,
  classifyJob,
  domainCompatibility,
  type CareerClassification,
} from '@/lib/career-classifier';
import { createId, ensureCoreTables, getBindings } from '@/lib/server';
import { safeJson } from '@/lib/recruiting';
import {
  backfillRecruiterNotesForJob,
  currentResumeJoin,
  matchCandidateAgainstActiveJobs,
  matchJobAgainstTalentPool,
} from '@/lib/matching-engine';
import { JOB_ANALYSIS_VERSION } from '@/lib/job-intelligence';
import type { RecruiterNotes } from '@/lib/recruiter-notes';
import { getRequestExecutionContext } from 'vinext/shims/request-context';

const maintenanceTasks = new Map<string, Promise<void>>();

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user)
    return NextResponse.json(
      { ok: false, error: 'Sign in required.' },
      { status: 401 },
    );
  try {
    await ensureCoreTables();
    const { DB } = getBindings();
    const refreshTask = scheduleStaleAnalysisRefresh(DB, user.organization_id);
    const context = getRequestExecutionContext();
    if (context) context.waitUntil(refreshTask);
    else await refreshTask;
    const parameters = new URL(request.url).searchParams;
    const jobId = parameters.get('jobId');
    const candidateId = parameters.get('id');
    const selectedJob = jobId
      ? await DB.prepare(
          'SELECT id, title, jd_text FROM jobs WHERE id = ? AND organization_id = ? LIMIT 1',
        )
          .bind(jobId, user.organization_id)
          .first<{ id: string; title: string; jd_text: string }>()
      : null;
    if (jobId && !selectedJob)
      return NextResponse.json({ ok: false, error: 'Job not found.' }, { status: 404 });
    if (selectedJob)
      await backfillRecruiterNotesForJob(DB, user.organization_id, selectedJob.id);
    if (!candidateId)
      return listCandidates(DB, user.organization_id, parameters, selectedJob?.jd_text ?? '');
    const rows = await DB.prepare(
      'SELECT * FROM candidates WHERE organization_id = ? AND id = ? LIMIT 1',
    )
      .bind(user.organization_id, candidateId)
      .all<Record<string, unknown>>();
    const selectedJobClassification = selectedJob
      ? classifyJob(selectedJob.jd_text, selectedJob.title)
      : null;
    if (!rows.results.length)
      return NextResponse.json({
        ok: true,
        candidates: [],
        metrics: { totalCandidates: 0, strongMatches: 0 },
      });
    const [resumeBatches, scoreBatches, applicationBatches] = await Promise.all(
      [
        DB.batch(
          rows.results.map((row) =>
            DB.prepare(
              'SELECT id, original_filename, storage_path, content_type, uploaded_at, resume_text, file_size, extracted_char_count, page_count, parser_version, completeness_status, completeness_score, parse_attempts, last_parse_error, last_processed_at FROM candidate_resumes WHERE candidate_id = ? ORDER BY uploaded_at DESC',
            ).bind(row.id),
          ),
        ),
        DB.batch(
          rows.results.map((row) =>
            jobId
              ? DB.prepare(
                  'SELECT * FROM candidate_job_scores WHERE candidate_id = ? AND job_id = ? LIMIT 1',
                ).bind(row.id, jobId)
              : DB.prepare(
                  'SELECT * FROM candidate_job_scores WHERE 1 = 0 AND candidate_id = ?',
                ).bind(row.id),
          ),
        ),
        DB.batch(
          rows.results.map((row) =>
            DB.prepare(
              "SELECT applications.application_date, applications.status, jobs.id AS job_id, jobs.title, candidate_job_scores.overall_score FROM applications JOIN jobs ON jobs.id = applications.job_id LEFT JOIN candidate_job_scores ON candidate_job_scores.candidate_id = applications.candidate_id AND candidate_job_scores.job_id = applications.job_id WHERE applications.candidate_id = ? AND applications.source <> 'Talent pool scoring backfill' ORDER BY applications.application_date DESC",
            ).bind(row.id),
          ),
        ),
      ],
    );
    const candidates = await mapWithConcurrency(
      rows.results,
      8,
      async (row, index) => {
        const resumes = resumeBatches[index] as D1Result<
          Record<string, unknown>
        >;
        const latestResume = resumes.results[0];
        const score = (scoreBatches[index] as D1Result<Record<string, unknown>>)
          .results[0];
        const storedClassification = safeJson<CareerClassification | null>(
          row.classification_data_json,
          null,
        );
        const classification =
          storedClassification?.version === CAREER_CLASSIFIER_VERSION
            ? storedClassification
            : classifyCareer(
                textValue(latestResume?.resume_text),
                textValue(row.current_title, 'Candidate'),
              );
        if (classification.version !== storedClassification?.version)
          await persistClassification(DB, textValue(row.id), classification);
        Object.assign(row, {
          primary_role: classification.primaryRole,
          primary_domain: classification.primaryDomain,
          related_roles_json: JSON.stringify(classification.relatedRoles),
          domain_strengths_json: JSON.stringify(classification.domainStrengths),
          architecture_level: classification.architectureLevel,
          classification_version: classification.version,
        });
        const applications = applicationBatches[index] as D1Result<
          Record<string, unknown>
        >;
        const name = String(row.full_name);
        const title = textValue(row.current_title, 'Candidate');
        const skills = safeJson<string[]>(row.skills_json, []);
        const matched = safeJson<string[]>(score?.matched_skills_json, []);
        const missing = safeJson<string[]>(score?.missing_skills_json, []);
        const strengths = safeJson<string[]>(score?.strengths_json, []);
        const evidence = safeJson<string[]>(score?.resume_evidence_json, []);
        const insights = buildCandidateInsights(
          selectedJob?.jd_text ?? '',
          {
            title,
            resumeText: textValue(latestResume?.resume_text),
            resumeReady: !['INCOMPLETE', 'FAILED'].includes(textValue(latestResume?.completeness_status)),
            skills,
            matched,
            missing,
            strengths,
            evidence,
            relevantExperience: Number(row.relevant_experience ?? 0),
            evidenceScore: Number(score?.evidence_score ?? 0),
          },
        );
        return {
          id: row.id,
          name,
          initials: name
            .split(/\s+/)
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
          title,
          company: row.current_company ?? '',
          location: row.location ?? 'Location not listed',
          email: row.email ?? '',
          phone: row.phone ?? '',
          linkedinUrl: row.linkedin_url ?? null,
          experience: Number(row.total_experience ?? 0),
          relevantExperience: Number(row.relevant_experience ?? 0),
          status: row.status,
          summary: row.ai_summary ?? '',
          skills,
          tools: safeJson(row.tools_json, []),
          certifications: safeJson(row.certifications_json, []),
          domains: safeJson(row.domains_json, []),
          education: safeJson(row.education_json, []),
          projects: safeJson(row.projects_json, []),
          previousCompanies: safeJson(row.previous_companies_json, []),
          score: Number(score?.overall_score ?? 0),
          hasJobScore: Boolean(selectedJob && score),
          domainMatchScore: selectedJobClassification
            ? domainCompatibility(classification, selectedJobClassification)
            : null,
          scoreBreakdown: score
            ? safeJson(score.detailed_breakdown_json, {
                mustHave: Number(score.must_have_score),
                experience: Number(score.experience_score),
                projects: Number(score.project_score),
                preferred: Number(score.preferred_score),
                evidence: Number(score.evidence_score),
              })
            : null,
          matchLevel: score?.match_level ?? null,
          professionalFunction: classification.professionalFunction,
          professionalFunctionLabel:
            classification.professionalFunctionLabel,
          professionalFunctionMatch: score
            ? Number(score.professional_function_match ?? 0)
            : null,
          candidateCategory: score?.candidate_category ?? null,
          whyMatched: textValue(score?.explanation),
          potentialGap: textValue(score?.potential_gap),
          requirementResults: safeJson(score?.requirement_results_json, []),
          aiRecruiterNotes: score
            ? safeJson<RecruiterNotes | null>(
                score.ai_recruiter_notes_json,
                null,
              )
            : null,
          recruiterNotesStatus: score?.notes_status ?? null,
          recruiterNotesUpdatedAt: Number(score?.notes_updated_at ?? 0),
          matched,
          missing,
          strengths,
          gaps: safeJson(score?.gaps_json, []),
          evidence,
          recommendation: score
            ? recommendationForScore(Number(score.overall_score ?? 0))
            : 'Recruiter review required because no job-specific score is available.',
          modelUsed: score?.model_used ?? null,
          resumes: resumes.results.map((resume) => ({
            id: resume.id,
            filename: resume.original_filename,
            contentType: resume.content_type,
            uploadedAt: Number(resume.uploaded_at),
            text: resume.resume_text ?? '',
            fileSize: Number(resume.file_size ?? 0),
            extractedCharacters: Number(resume.extracted_char_count ?? 0),
            pageCount:
              resume.page_count === null ? null : Number(resume.page_count),
            parserVersion: resume.parser_version ?? null,
            completenessStatus: resume.completeness_status ?? 'INCOMPLETE',
            completenessScore: Number(resume.completeness_score ?? 0),
            parseAttempts: Number(resume.parse_attempts ?? 0),
            parseError: resume.last_parse_error ?? null,
            lastProcessedAt: Number(resume.last_processed_at ?? 0),
          })),
          applications: applications.results.map((application) => ({
            date: Number(application.application_date),
            jobId: application.job_id,
            job: application.title,
            score: Number(application.overall_score ?? 0),
            status: application.status,
          })),
          primaryRole: classification.primaryRole,
          primaryDomain: classification.primaryDomain,
          relatedRoles: classification.relatedRoles,
          domainStrengths: classification.domainStrengths,
          architectureLevel: classification.architectureLevel,
          architectureOwnershipLevel: classification.architectureOwnershipLevel,
          primaryRoleConfidence: classification.primaryRoleConfidence,
          developerStrength: classification.developerStrength,
          architectStrength: classification.architectStrength,
          seniority: classification.seniority,
          leadershipLevel: classification.leadershipLevel,
          roleType: classification.roleType,
          roleCluster: classification.roleCluster,
          classificationReasons: classification.classificationReasons ?? [],
          specializations: classification.specializations ?? [],
          roleStrengths: classification.roleStrengths ?? {},
          handsOnLevel: classification.handsOnLevel ?? 'limited',
          careerDirection: classification.careerDirection ?? '',
          professionalSummary:
            classification.professionalSummary ?? row.ai_summary ?? '',
          domainExperience: classification.domainExperience ?? [],
          skillContexts: classification.skillContexts ?? [],
          employmentHistory: classification.employmentHistory ?? [],
          industries: classification.industries ?? [],
          regulatoryKnowledge: classification.regulatoryKnowledge ?? [],
          source: row.source,
          bestFit: [
            classification.primaryRole,
            ...classification.relatedRoles,
          ].map((role, roleIndex) => ({
            title: role,
            confidence: Math.max(
              70,
              classification.domainStrengths[0]?.score - roleIndex * 6,
            ),
            reason: `Supported by the candidate's ${classification.primaryDomain} career responsibilities.`,
          })),
          roleAlignment: insights.alignment,
          screeningQuestions: insights.questions,
          redFlags: insights.redFlags,
          updatedAt: Number(row.updated_at),
        };
      },
    );
    const visibleCandidates = candidates.filter(
      (candidate) =>
        !/^Job Applicant Report\b/i.test(candidate.name) &&
        (!selectedJob ||
          (candidate.candidateCategory !== 'PENDING_REPROCESSING' &&
            candidate.candidateCategory !== 'NOT_RECOMMENDED')),
    );
    const strongMatches = visibleCandidates.filter(
      (candidate) => candidate.score >= 80,
    ).length;
    return NextResponse.json({
      ok: true,
      candidates: visibleCandidates,
      metrics: {
        totalCandidates: visibleCandidates.length,
        strongMatches,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : 'Unable to load candidates',
      },
      { status: 500 },
    );
  }
}

async function listCandidates(
  DB: ReturnType<typeof getBindings>['DB'],
  organizationId: string,
  parameters: URLSearchParams,
  jobDescription: string,
) {
  const page = Math.max(1, Number(parameters.get('page') ?? 1));
  const limit = Math.max(
    10,
    Math.min(50, Number(parameters.get('limit') ?? 25)),
  );
  const offset = (page - 1) * limit;
  const jobId = parameters.get('jobId') ?? '';
  const query = (parameters.get('q') ?? '').trim();
  const role = parameters.get('role') ?? '';
  const family = parameters.get('family') ?? '';
  const location = parameters.get('location') ?? '';
  const status = parameters.get('status') ?? '';
  const minimumExperience = Math.max(
    0,
    Number(parameters.get('minExperience') ?? 0),
  );
  const architecture = parameters.get('architecture');
  const conditions = ['candidates.organization_id = ?'];
  const bindings: unknown[] = [organizationId];
  if (query) {
    conditions.push(
      '(candidates.full_name LIKE ? OR candidates.primary_role LIKE ? OR candidates.location LIKE ? OR candidates.skills_json LIKE ? OR candidates.specialization_json LIKE ?)',
    );
    const value = `%${query}%`;
    bindings.push(value, value, value, value, value);
  }
  if (role) {
    conditions.push('candidates.primary_role = ?');
    bindings.push(role);
  }
  if (family) {
    conditions.push('candidates.primary_domain = ?');
    bindings.push(family);
  }
  if (location) {
    conditions.push('candidates.location = ?');
    bindings.push(location);
  }
  if (status) {
    conditions.push('candidates.status = ?');
    bindings.push(status);
  }
  if (minimumExperience) {
    conditions.push('candidates.total_experience >= ?');
    bindings.push(minimumExperience);
  }
  if (architecture !== null && architecture !== '') {
    conditions.push('candidates.architecture_ownership_level = ?');
    bindings.push(Number(architecture));
  }
  if (jobId) {
    conditions.push(
      'scores.job_id = ?',
      "scores.status = 'completed'",
      "scores.candidate_category <> 'PENDING_REPROCESSING'",
    );
    bindings.push(jobId);
  }
  const join = jobId
    ? 'INNER JOIN candidate_job_scores scores ON scores.candidate_id = candidates.id'
    : 'LEFT JOIN candidate_job_scores scores ON 1 = 0';
  const where = conditions.join(' AND ');
  const [rows, count] = await Promise.all([
    DB.prepare(
      `SELECT candidates.id, candidates.full_name, candidates.current_title, candidates.current_company, candidates.location, candidates.email, candidates.phone, candidates.total_experience, candidates.relevant_experience, candidates.skills_json, candidates.primary_role, candidates.primary_domain, candidates.related_roles_json, candidates.domain_strengths_json, candidates.architecture_level, candidates.architecture_ownership_level, candidates.primary_role_confidence, candidates.developer_strength, candidates.architect_strength, candidates.seniority, candidates.leadership_level, candidates.specialization_json, candidates.classification_reason_json, candidates.classification_data_json, candidates.professional_function, candidates.secondary_professional_functions_json, candidates.function_confidence, candidates.functional_experience_years, candidates.status, candidates.source, candidates.updated_at, scores.overall_score, scores.domain_match_score, scores.match_level, scores.detailed_breakdown_json, scores.professional_function_match, scores.candidate_category, scores.explanation, scores.potential_gap, scores.ai_recruiter_notes_json, scores.notes_status, scores.notes_updated_at, scores.matched_skills_json, scores.missing_skills_json, scores.strengths_json, scores.gaps_json, scores.resume_evidence_json, scores.evidence_score, candidate_resumes.resume_text, candidate_resumes.completeness_status FROM candidates ${join} ${currentResumeJoin} WHERE ${where} ORDER BY ${jobId ? "CASE scores.candidate_category WHEN 'EXCELLENT' THEN 1 WHEN 'STRONG' THEN 2 WHEN 'GOOD' THEN 3 WHEN 'POTENTIAL' THEN 4 WHEN 'ADJACENT' THEN 5 ELSE 6 END, scores.overall_score DESC," : ''} candidates.updated_at DESC LIMIT ? OFFSET ?`,
    )
      .bind(...bindings, limit, offset)
      .all<Record<string, unknown>>(),
    DB.prepare(
      `SELECT COUNT(*) AS count FROM candidates ${join} WHERE ${where}`,
    )
      .bind(...bindings)
      .first<{ count: number }>(),
  ]);
  const candidates = rows.results.map((row) => {
    const name = textValue(row.full_name, 'Candidate');
    const title = textValue(row.current_title, 'Candidate');
    const skills = safeJson<string[]>(row.skills_json, []);
    const matched = safeJson<string[]>(row.matched_skills_json, []);
    const missing = safeJson<string[]>(row.missing_skills_json, []);
    const strengths = safeJson<string[]>(row.strengths_json, []);
    const evidence = safeJson<string[]>(row.resume_evidence_json, []);
    const insights = buildCandidateInsights(jobDescription, {
      title,
      resumeText: textValue(row.resume_text),
      resumeReady: !['INCOMPLETE', 'FAILED'].includes(textValue(row.completeness_status)),
      skills,
      matched,
      missing,
      strengths,
      evidence,
      relevantExperience: Number(row.relevant_experience ?? 0),
      evidenceScore: Number(row.evidence_score ?? 0),
    });
    const classificationData = safeJson<Partial<CareerClassification>>(
      row.classification_data_json,
      {},
    );
    const classificationReasons = safeJson<string[]>(
      row.classification_reason_json,
      [],
    );
    return {
      id: row.id,
      name,
      initials: name
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
      title,
      company: textValue(row.current_company),
      location: textValue(row.location, 'Location not listed'),
      email: textValue(row.email),
      phone: textValue(row.phone),
      experience: Number(row.total_experience ?? 0),
      relevantExperience: Number(row.relevant_experience ?? 0),
      status: row.status,
      score: Number(row.overall_score ?? 0),
      hasJobScore: Boolean(jobId && row.overall_score !== null),
      domainMatchScore: jobId ? Number(row.domain_match_score ?? 0) : null,
      scoreBreakdown: jobId
        ? safeJson(row.detailed_breakdown_json, null)
        : null,
      matchLevel: row.match_level ?? null,
      professionalFunction:
        row.professional_function ??
        classificationData.professionalFunction ??
        'OTHER',
      professionalFunctionLabel:
        classificationData.professionalFunctionLabel ??
        textValue(row.professional_function, 'Other').replaceAll('_', ' '),
      professionalFunctionMatch: jobId
        ? Number(row.professional_function_match ?? 0)
        : null,
      candidateCategory: row.candidate_category ?? null,
      whyMatched: textValue(row.explanation),
      potentialGap: textValue(row.potential_gap),
      aiRecruiterNotes: jobId
        ? safeJson<RecruiterNotes | null>(row.ai_recruiter_notes_json, null)
        : null,
      recruiterNotesStatus: jobId ? row.notes_status ?? 'pending' : null,
      recruiterNotesUpdatedAt: jobId
        ? Number(row.notes_updated_at ?? 0)
        : 0,
      primaryRole: textValue(
        row.primary_role,
        textValue(row.current_title, 'Technology Professional'),
      ),
      primaryDomain: textValue(row.primary_domain, 'Other Technology'),
      relatedRoles: safeJson(row.related_roles_json, []),
      domainStrengths: safeJson(row.domain_strengths_json, []),
      architectureLevel: textValue(row.architecture_level, 'practitioner'),
      architectureOwnershipLevel: Number(row.architecture_ownership_level ?? 0),
      primaryRoleConfidence: Number(row.primary_role_confidence ?? 0),
      developerStrength: Number(row.developer_strength ?? 0),
      architectStrength: Number(row.architect_strength ?? 0),
      seniority: textValue(row.seniority, 'professional'),
      leadershipLevel: textValue(row.leadership_level, 'individual'),
      roleType:
        Number(row.architecture_ownership_level ?? 0) >= 4
          ? 'architect'
          : Number(row.architecture_ownership_level ?? 0) >= 3
            ? 'technical-lead'
            : 'individual-contributor',
      roleCluster: classificationData.roleCluster ?? '',
      classificationReasons,
      specializations: safeJson(row.specialization_json, []),
      source: row.source,
      updatedAt: Number(row.updated_at ?? 0),
      skills: skills.slice(0, 12),
      tools: [],
      certifications: [],
      domains: [],
      education: [],
      projects: [],
      previousCompanies: [],
      matched,
      missing,
      strengths,
      gaps: safeJson(row.gaps_json, []),
      evidence,
      requirementResults: [],
      resumes: [],
      applications: [],
      screeningQuestions: insights.questions,
      redFlags: insights.redFlags,
      summary: '',
      recommendation: jobId
        ? 'Open the candidate for the stored job-specific analysis.'
        : 'Open the candidate profile for full analysis.',
      modelUsed: null,
      bestFit: [
        {
          title: textValue(row.primary_role, textValue(row.current_title)),
          confidence: Number(row.primary_role_confidence ?? 0),
          reason:
            classificationReasons[0] ??
            'Supported by stored resume classification.',
        },
      ],
      roleAlignment: {
        eligible: true,
        score: Number(row.domain_match_score ?? 100),
        family: 'other' as const,
        reason: 'Stored professional classification.',
      },
    };
  });
  const total = Number(count?.count ?? 0);
  return NextResponse.json({
    ok: true,
    candidates,
    pagination: {
      page,
      limit,
      total,
      hasMore: offset + candidates.length < total,
    },
    metrics: {
      totalCandidates: total,
      strongMatches: candidates.filter((candidate) => candidate.score >= 80)
        .length,
    },
  });
}

async function persistClassification(
  DB: ReturnType<typeof getBindings>['DB'],
  candidateId: string,
  classification: CareerClassification,
) {
  await DB.batch([
    DB.prepare(
      'UPDATE candidates SET ai_summary = ?, primary_role = ?, primary_domain = ?, related_roles_json = ?, domain_strengths_json = ?, architecture_level = ?, architecture_ownership_level = ?, primary_role_confidence = ?, developer_strength = ?, architect_strength = ?, seniority = ?, leadership_level = ?, classification_reason_json = ?, specialization_json = ?, classification_version = ?, classification_data_json = ?, updated_at = ? WHERE id = ?',
    ).bind(
      classification.professionalSummary,
      classification.primaryRole,
      classification.primaryDomain,
      JSON.stringify(classification.relatedRoles),
      JSON.stringify(classification.domainStrengths),
      classification.architectureLevel,
      classification.architectureOwnershipLevel,
      classification.primaryRoleConfidence,
      classification.developerStrength,
      classification.architectStrength,
      classification.seniority,
      classification.leadershipLevel,
      JSON.stringify(classification.classificationReasons),
      JSON.stringify(classification.specializations),
      classification.version,
      JSON.stringify(classification),
      Date.now(),
      candidateId,
    ),
    DB.prepare(
      'DELETE FROM candidate_best_fit_titles WHERE candidate_id = ?',
    ).bind(candidateId),
    DB.prepare(
      'UPDATE candidates SET professional_function = ?, secondary_professional_functions_json = ?, function_confidence = ?, functional_experience_years = ? WHERE id = ?',
    ).bind(
      classification.professionalFunction,
      JSON.stringify(classification.secondaryProfessionalFunctions),
      classification.professionalFunctionConfidence,
      classification.functionalExperienceYears,
      candidateId,
    ),
  ]);
  for (const [index, role] of [
    classification.primaryRole,
    ...classification.relatedRoles,
  ].entries())
    await DB.prepare(
      'INSERT INTO candidate_best_fit_titles (id, candidate_id, job_title, confidence, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(
        createId('fit'),
        candidateId,
        role,
        Math.max(
          70,
          (classification.domainStrengths[0]?.score ?? 80) - index * 6,
        ),
        `Supported by the candidate's ${classification.primaryDomain} career responsibilities.`,
        Date.now(),
      )
      .run();
}

function scheduleStaleAnalysisRefresh(
  DB: ReturnType<typeof getBindings>['DB'],
  organizationId: string,
) {
  const existing = maintenanceTasks.get(organizationId);
  if (existing) return existing;
  const task = refreshStaleAnalyses(DB, organizationId).finally(() =>
    maintenanceTasks.delete(organizationId),
  );
  maintenanceTasks.set(organizationId, task);
  return task;
}

async function refreshStaleAnalyses(
  DB: ReturnType<typeof getBindings>['DB'],
  organizationId: string,
) {
  const stale = await DB.prepare(
    `SELECT candidates.id, candidates.current_title, candidate_resumes.resume_text
     FROM candidates
     ${currentResumeJoin}
     WHERE candidates.organization_id = ?
       AND COALESCE(candidates.classification_version, '') <> ?
     LIMIT 250`,
  )
    .bind(organizationId, CAREER_CLASSIFIER_VERSION)
    .all<Record<string, unknown>>();
  await mapWithConcurrency(stale.results, 4, async (row) => {
    const candidateId = textValue(row.id);
    const classification = classifyCareer(
      textValue(row.resume_text),
      textValue(row.current_title, 'Candidate'),
    );
    await persistClassification(DB, candidateId, classification);
  });
  const jobs = await DB.prepare(
    "SELECT id FROM jobs WHERE organization_id = ? AND status = 'Open' AND (? > 0 OR COALESCE(analysis_version, '') <> ?)",
  )
    .bind(organizationId, stale.results.length, JOB_ANALYSIS_VERSION)
    .all<{ id: string }>();
  for (const job of jobs.results)
    await matchJobAgainstTalentPool(DB, organizationId, job.id);
}

export async function PATCH(request: Request) {
  const user = await getSessionUser(request);
  if (!user)
    return NextResponse.json(
      { ok: false, error: 'Sign in required.' },
      { status: 401 },
    );
  if (user.role !== 'admin')
    return NextResponse.json(
      { ok: false, error: 'Administrator access required.' },
      { status: 403 },
    );
  try {
    await ensureCoreTables();
    const body = (await request.json()) as {
      candidateId?: string;
      action?: string;
    };
    const { DB, FILES } = getBindings();
    if (
      body.action === 'reanalyze-all' ||
      body.action === 'reprocess-incomplete'
    ) {
      const incompleteOnly = body.action === 'reprocess-incomplete';
      const candidates = await DB.prepare(
        `SELECT candidates.*,
                candidate_resumes.id AS current_resume_id,
                candidate_resumes.original_filename AS current_resume_filename,
                candidate_resumes.storage_path AS current_resume_storage_path,
                candidate_resumes.content_type AS current_resume_content_type,
                candidate_resumes.resume_text AS current_resume_text,
                candidate_resumes.completeness_status AS current_resume_status,
                candidate_resumes.page_count AS current_resume_page_count
         FROM candidates
         ${currentResumeJoin}
         WHERE candidates.organization_id = ?
           ${incompleteOnly ? "AND COALESCE(candidate_resumes.completeness_status, 'INCOMPLETE') IN ('INCOMPLETE', 'FAILED')" : ''}`,
      )
        .bind(user.organization_id)
        .all<Record<string, unknown>>();
      const changes = await mapWithConcurrency(candidates.results, 2, async (row) => {
        const beforeRole = textValue(row.primary_role, 'Not classified');
        const resume = row.current_resume_id
          ? {
              id: row.current_resume_id,
              original_filename: row.current_resume_filename,
              storage_path: row.current_resume_storage_path,
              content_type: row.current_resume_content_type,
              resume_text: row.current_resume_text,
              completeness_status: row.current_resume_status,
              page_count: row.current_resume_page_count,
            }
          : undefined;
        const refreshed = await repairStoredProfile(DB, FILES, row, resume);
        const candidateId = textValue(row.id);
        if (!refreshed) {
          await DB.prepare(
            "UPDATE candidates SET status = 'Original Resume Missing', updated_at = ? WHERE id = ?",
          )
            .bind(Date.now(), candidateId)
            .run();
          return {
            candidateId,
            candidateName: textValue(row.full_name, 'Candidate'),
            currentTitle: textValue(row.current_title, 'Candidate'),
            beforeRole,
            afterRole: beforeRole,
            roleCluster: '',
            changed: false,
            outcome: 'missing_original',
          };
        }
        const profile = refreshed;
        const parseReady = isResumeReady(profile.resume_parse);
        if (!parseReady) {
          await DB.prepare(
            "UPDATE candidates SET primary_role = 'Needs Reprocessing', primary_role_confidence = 0, status = 'Resume Processing Incomplete', updated_at = ? WHERE id = ?",
          )
            .bind(Date.now(), candidateId)
            .run();
          return {
            candidateId,
            candidateName: textValue(row.full_name, 'Candidate'),
            currentTitle: profile.current_title,
            beforeRole,
            afterRole: 'Needs Reprocessing',
            roleCluster: '',
            changed: beforeRole !== 'Needs Reprocessing',
            outcome: 'incomplete_parse',
          };
        }
        const classification = classifyCareer(
          profile.resume_text ?? profile.summary,
          profile.current_title,
        );
        await persistClassification(DB, candidateId, classification);
        const saved = await DB.prepare(
          'SELECT primary_role, classification_version FROM candidates WHERE id = ? AND organization_id = ? LIMIT 1',
        )
          .bind(candidateId, user.organization_id)
          .first<{ primary_role: string; classification_version: string }>();
        if (
          saved?.primary_role !== classification.primaryRole ||
          saved.classification_version !== CAREER_CLASSIFIER_VERSION
        )
          throw new Error(
            `Role verification failed for ${textValue(row.full_name, candidateId)}.`,
          );
        const change = {
          candidateId,
          candidateName: textValue(row.full_name, 'Candidate'),
          currentTitle: profile.current_title,
          beforeRole,
          afterRole: saved.primary_role,
          roleCluster: classification.roleCluster,
          changed: beforeRole !== saved.primary_role,
          outcome: 'reprocessed',
        };
        await DB.prepare(
          'INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        )
          .bind(
            createId('audit'),
            user.organization_id,
            user.id,
            'candidate_role_reanalyzed',
            'candidate',
            candidateId,
            JSON.stringify({
              ...change,
              aiRole: classification.primaryRole,
              databaseRole: saved.primary_role,
              apiRole: saved.primary_role,
              talentPoolRole: saved.primary_role,
              classificationVersion: CAREER_CLASSIFIER_VERSION,
            }),
            Date.now(),
          )
          .run();
        return change;
      });
      const jobs = await DB.prepare(
        "SELECT id FROM jobs WHERE organization_id = ? AND status = 'Open'",
      )
        .bind(user.organization_id)
        .all<{ id: string }>();
      for (const job of jobs.results)
        await matchJobAgainstTalentPool(DB, user.organization_id, job.id);
      return NextResponse.json({
        ok: true,
        candidates: candidates.results.length,
        jobs: jobs.results.length,
        changed: changes.filter((change) => change.changed).length,
        changes: changes.filter((change) => change.changed),
        complete: changes.filter((change) => change.outcome === 'reprocessed')
          .length,
        incomplete: changes.filter(
          (change) => change.outcome === 'incomplete_parse',
        ).length,
        missingOriginal: changes.filter(
          (change) => change.outcome === 'missing_original',
        ).length,
        classificationVersion: CAREER_CLASSIFIER_VERSION,
      });
    }
    if (!body.candidateId || body.action !== 'reanalyze')
      return NextResponse.json(
        { ok: false, error: 'Candidate and re-analysis action are required.' },
        { status: 400 },
      );
    const row = await DB.prepare(
      'SELECT * FROM candidates WHERE id = ? AND organization_id = ? LIMIT 1',
    )
      .bind(body.candidateId, user.organization_id)
      .first<Record<string, unknown>>();
    if (!row)
      return NextResponse.json(
        { ok: false, error: 'Candidate not found.' },
        { status: 404 },
      );
    const resume = await DB.prepare(
      'SELECT * FROM candidate_resumes WHERE candidate_id = ? AND is_current = 1 ORDER BY uploaded_at DESC LIMIT 1',
    )
      .bind(body.candidateId)
      .first<Record<string, unknown>>();
    if (!resume)
      return NextResponse.json(
        { ok: false, error: 'No stored resume is available for re-analysis.' },
        { status: 409 },
      );
    const refreshed = await repairStoredProfile(DB, FILES, row, resume);
    if (!refreshed)
      return NextResponse.json(
        { ok: false, error: 'The original stored resume could not be retrieved.' },
        { status: 409 },
      );
    const profile = refreshed;
    const parseReady = isResumeReady(profile.resume_parse);
    if (!parseReady) {
      await DB.prepare(
        "UPDATE candidates SET primary_role = 'Needs Reprocessing', primary_role_confidence = 0, status = 'Resume Processing Incomplete', updated_at = ? WHERE id = ?",
      )
        .bind(Date.now(), body.candidateId)
        .run();
      return NextResponse.json(
        {
          ok: false,
          error: [
            'The original resume was recovered, but extraction is incomplete.',
            profile.analysis_issue ?? profile.resume_parse?.concerns.join(' '),
          ].filter(Boolean).join(' '),
          resumeCompleteness: profile.resume_parse,
        },
        { status: 422 },
      );
    }
    const classification = classifyCareer(
      profile.resume_text ?? profile.summary,
      profile.current_title,
    );
    const beforeRole = textValue(row.primary_role, 'Not classified');
    await persistClassification(DB, body.candidateId, classification);
    const saved = await DB.prepare(
      'SELECT primary_role, classification_version FROM candidates WHERE id = ? AND organization_id = ? LIMIT 1',
    )
      .bind(body.candidateId, user.organization_id)
      .first<{ primary_role: string; classification_version: string }>();
    if (
      saved?.primary_role !== classification.primaryRole ||
      saved.classification_version !== CAREER_CLASSIFIER_VERSION
    )
      throw new Error('The updated professional role could not be verified.');
    await matchCandidateAgainstActiveJobs(
      DB,
      user.organization_id,
      body.candidateId,
    );
    const trace = {
      candidateName: textValue(row.full_name, 'Candidate'),
      currentTitle: profile.current_title,
      beforeRole,
      aiRole: classification.primaryRole,
      databaseRole: saved.primary_role,
      apiRole: saved.primary_role,
      talentPoolRole: saved.primary_role,
      classificationVersion: CAREER_CLASSIFIER_VERSION,
    };
    await DB.prepare(
      'INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        createId('audit'),
        user.organization_id,
        user.id,
        'candidate_role_reanalyzed',
        'candidate',
        body.candidateId,
        JSON.stringify(trace),
        Date.now(),
      )
      .run();
    return NextResponse.json({ ok: true, classification, trace, analysisIssue: profile.analysis_issue });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'Candidate re-analysis failed.',
      },
      { status: 500 },
    );
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
) {
  const results = Array.from<R>({ length: items.length });
  let nextIndex = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (nextIndex < items.length) {
        const currentIndex = nextIndex;
        nextIndex += 1;
        results[currentIndex] = await mapper(items[currentIndex], currentIndex);
      }
    }),
  );
  return results;
}

async function repairStoredProfile(
  DB: ReturnType<typeof getBindings>['DB'],
  FILES: ReturnType<typeof getBindings>['FILES'],
  row: Record<string, unknown>,
  resume?: Record<string, unknown>,
) {
  if (!resume) return null;
  const stored = await FILES.get(textValue(resume.storage_path));
  if (!stored) return null;
  const file = new File(
    [await stored.arrayBuffer()],
    textValue(resume.original_filename, 'resume.pdf'),
    { type: textValue(resume.content_type, 'application/pdf') },
  );
  const profile = await analyzeResume(file);
  const parseQuality = profile.resume_parse;
  if (
    !isResumeReady(parseQuality) &&
    ['COMPLETE', 'LIKELY_COMPLETE'].includes(textValue(resume.completeness_status))
  ) {
    const previousText = textValue(resume.resume_text);
    const previousQuality = assessResumeCompleteness(previousText, Number(resume.page_count) || null);
    if (isResumeReady(previousQuality))
      return {
        ...profile,
        current_title: textValue(row.current_title, profile.current_title),
        resume_text: previousText,
        resume_parse: previousQuality,
        analysis_issue: profile.analysis_issue ?? 'The existing resume text was retained after an incomplete extraction.',
      };
  }
  await DB.prepare(
    'UPDATE candidate_resumes SET resume_text = ?, file_size = ?, extracted_char_count = ?, page_count = ?, parser_version = ?, completeness_status = ?, completeness_score = ?, parse_attempts = COALESCE(parse_attempts, 0) + 1, last_parse_error = ?, last_processed_at = ?, structured_resume_json = ? WHERE id = ?',
  )
    .bind(
      profile.resume_text ?? '',
      file.size,
      parseQuality?.extractedCharacters ?? 0,
      parseQuality?.pageCount ?? null,
      parseQuality?.parserVersion ?? null,
      parseQuality?.status ?? 'FAILED',
      parseQuality?.score ?? 0,
      isResumeReady(parseQuality) ? null : (profile.analysis_issue ?? parseQuality?.concerns.join(' ') ?? 'Extraction failed.'),
      Date.now(),
      JSON.stringify({
        profile: {
          currentTitle: profile.current_title,
          totalExperience: profile.total_experience,
          skills: profile.skills,
          education: profile.education ?? [],
          certifications: profile.certifications,
          projects: profile.projects ?? [],
          previousCompanies: profile.previous_companies ?? [],
        },
        parseQuality,
        analysisMode: profile.analysis_mode,
        analysisIssue: profile.analysis_issue,
      }),
      resume.id,
    )
    .run();
  if (!isResumeReady(parseQuality)) return profile;
  const recoveredStatus = profile.analysis_mode === 'openai' ? 'AI Reviewed' : 'New';
  const needsRepair = ['Resume Processing Incomplete', 'Original Resume Missing'].includes(textValue(row.status));
  if (profile.analysis_mode !== 'openai' && !needsRepair)
    return { ...profile, current_title: textValue(row.current_title, profile.current_title) };
  const now = Date.now();
  await DB.prepare(
    "UPDATE candidates SET full_name = ?, email = COALESCE(?, email), phone = COALESCE(?, phone), location = COALESCE(?, location), linkedin_url = COALESCE(?, linkedin_url), current_title = ?, current_company = COALESCE(?, current_company), total_experience = ?, relevant_experience = ?, skills_json = ?, tools_json = ?, certifications_json = ?, domains_json = ?, education_json = ?, projects_json = ?, previous_companies_json = ?, ai_summary = ?, status = CASE WHEN status IN ('New", 'AI Reviewed', 'Resume Processing Incomplete', 'Original Resume Missing') THEN ? ELSE status END, updated_at = ? WHERE id = ?',
  )
    .bind(
      profile.full_name,
      profile.email,
      profile.phone,
      profile.location,
      profile.linkedin_url ?? null,
      profile.current_title,
      profile.current_company,
      profile.total_experience,
      profile.relevant_experience,
      JSON.stringify(profile.skills),
      JSON.stringify(profile.tools),
      JSON.stringify(profile.certifications),
      JSON.stringify(profile.domains),
      JSON.stringify(profile.education ?? []),
      JSON.stringify(profile.projects ?? []),
      JSON.stringify(profile.previous_companies ?? []),
      profile.summary,
      recoveredStatus,
      now,
      row.id,
    )
    .run();
  Object.assign(row, {
    full_name: profile.full_name,
    email: profile.email,
    phone: profile.phone,
    location: profile.location,
    linkedin_url: profile.linkedin_url,
    current_title: profile.current_title,
    current_company: profile.current_company,
    total_experience: profile.total_experience,
    relevant_experience: profile.relevant_experience,
    skills_json: JSON.stringify(profile.skills),
    tools_json: JSON.stringify(profile.tools),
    certifications_json: JSON.stringify(profile.certifications),
    domains_json: JSON.stringify(profile.domains),
    education_json: JSON.stringify(profile.education ?? []),
    projects_json: JSON.stringify(profile.projects ?? []),
    previous_companies_json: JSON.stringify(profile.previous_companies ?? []),
    ai_summary: profile.summary,
    updated_at: now,
  });
  resume.resume_text = profile.resume_text ?? '';
  return profile;
}

function textValue(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number'
    ? `${value}`
    : fallback;
}

function recommendationForScore(score: number) {
  if (score >= 90)
    return 'Excellent match based on the demonstrated resume evidence. Prioritize recruiter review and confirm the highlighted requirements in the original resume.';
  if (score >= 80)
    return 'Strong match based on the demonstrated resume evidence. Review the remaining gaps against the original resume and interview requirements.';
  if (score >= 70)
    return 'Good match with relevant evidence. Confirm the missing or unclear requirements before advancing.';
  if (score >= 60)
    return 'Potential match. Confirm the missing or unclear requirements before advancing.';
  return 'Recruiter review required. Confirm the highlighted evidence in the original resume before deciding next steps.';
}
