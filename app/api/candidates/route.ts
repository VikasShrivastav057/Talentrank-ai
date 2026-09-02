import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { analyzeResume, scoreCandidateForJob } from '@/lib/openai';
import { buildCandidateInsights } from '@/lib/candidate-insights';
import {
  CAREER_CLASSIFIER_VERSION,
  classifyCareer,
  classifyJob,
  domainCompatibility,
  type CareerClassification,
} from '@/lib/career-classifier';
import { createId, ensureCoreTables, getBindings } from '@/lib/server';
import {
  safeJson,
  type CandidateProfile,
  type CandidateScore,
} from '@/lib/recruiting';
import { MATCHING_VERSION } from '@/lib/job-intelligence';
import { matchCandidateAgainstActiveJobs } from '@/lib/matching-engine';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user)
    return NextResponse.json(
      { ok: false, error: 'Sign in required.' },
      { status: 401 },
    );
  try {
    await ensureCoreTables();
    const { DB, FILES } = getBindings();
    const jobId = new URL(request.url).searchParams.get('jobId');
    const rows = await DB.prepare(
      'SELECT * FROM candidates WHERE organization_id = ? ORDER BY updated_at DESC',
    )
      .bind(user.organization_id)
      .all<Record<string, unknown>>();
    const selectedJob = jobId
      ? await DB.prepare(
          'SELECT id, title, jd_text FROM jobs WHERE id = ? AND organization_id = ? LIMIT 1',
        )
          .bind(jobId, user.organization_id)
          .first<{ id: string; title: string; jd_text: string }>()
      : null;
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
              'SELECT id, original_filename, storage_path, content_type, uploaded_at, resume_text FROM candidate_resumes WHERE candidate_id = ? ORDER BY uploaded_at DESC',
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
        let score = (scoreBatches[index] as D1Result<Record<string, unknown>>)
          .results[0];
        const repairedProfile = shouldRepairProfile(row, latestResume)
          ? await repairStoredProfile(DB, FILES, row, latestResume)
          : null;
        const classification = classifyCareer(
          textValue(latestResume?.resume_text),
          textValue(row.current_title, 'Candidate'),
        );
        if (
          row.classification_version !== CAREER_CLASSIFIER_VERSION ||
          repairedProfile
        )
          await persistClassification(DB, textValue(row.id), classification);
        Object.assign(row, {
          primary_role: classification.primaryRole,
          primary_domain: classification.primaryDomain,
          related_roles_json: JSON.stringify(classification.relatedRoles),
          domain_strengths_json: JSON.stringify(classification.domainStrengths),
          architecture_level: classification.architectureLevel,
          classification_version: classification.version,
        });
        const needsUpdatedScore =
          !score ||
          Boolean(repairedProfile) ||
          textValue(score.scoring_version) !== MATCHING_VERSION;
        if (needsUpdatedScore && selectedJob) {
          try {
            const scoringProfile =
              repairedProfile ?? profileFromRow(row, latestResume);
            const generated = await scoreCandidateForJob(
              scoringProfile,
              selectedJob.jd_text,
            );
            await saveGeneratedScore(
              DB,
              textValue(row.id),
              selectedJob.id,
              generated,
              generated.domain_match_score ??
                (selectedJobClassification
                  ? domainCompatibility(
                      classification,
                      selectedJobClassification,
                    )
                  : 0),
            );
            score = scoreRecord(generated);
          } catch {
            // Keep the profile visible even if one candidate cannot be scored.
          }
        }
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
          selectedJob?.jd_text ?? `${title} role`,
          {
            title,
            resumeText: textValue(latestResume?.resume_text),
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
          requirementResults: safeJson(score?.requirement_results_json, []),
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
          classificationReasons: classification.classificationReasons,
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
        (!selectedJob || candidate.roleAlignment.eligible) &&
        (!selectedJob || Number(candidate.domainMatchScore ?? 0) >= 55) &&
        (!selectedJob || candidate.score >= 60),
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

async function persistClassification(
  DB: ReturnType<typeof getBindings>['DB'],
  candidateId: string,
  classification: CareerClassification,
) {
  await DB.batch([
    DB.prepare(
      'UPDATE candidates SET primary_role = ?, primary_domain = ?, related_roles_json = ?, domain_strengths_json = ?, architecture_level = ?, architecture_ownership_level = ?, primary_role_confidence = ?, developer_strength = ?, architect_strength = ?, seniority = ?, leadership_level = ?, classification_reason_json = ?, classification_version = ?, classification_data_json = ?, updated_at = ? WHERE id = ?',
    ).bind(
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
      classification.version,
      JSON.stringify(classification),
      Date.now(),
      candidateId,
    ),
    DB.prepare(
      'DELETE FROM candidate_best_fit_titles WHERE candidate_id = ?',
    ).bind(candidateId),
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
    if (!body.candidateId || body.action !== 'reanalyze')
      return NextResponse.json(
        { ok: false, error: 'Candidate and re-analysis action are required.' },
        { status: 400 },
      );
    const { DB, FILES } = getBindings();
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
    const profile = refreshed ?? profileFromRow(row, resume);
    const classification = classifyCareer(
      profile.resume_text ?? profile.summary,
      profile.current_title,
    );
    await persistClassification(DB, body.candidateId, classification);
    await matchCandidateAgainstActiveJobs(
      DB,
      user.organization_id,
      body.candidateId,
    );
    return NextResponse.json({ ok: true, classification });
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

function shouldRepairProfile(
  row: Record<string, unknown>,
  resume?: Record<string, unknown>,
) {
  const resumeText = textValue(resume?.resume_text).trim();
  const skills = safeJson<string[]>(row.skills_json, []);
  return (
    Boolean(resume?.storage_path) &&
    /pdf|wordprocessingml|docx/i.test(
      `${textValue(resume?.content_type)} ${textValue(resume?.original_filename)}`,
    ) &&
    (resumeText.length < 200 ||
      skills.length === 0 ||
      /^(professional|career) summary$/i.test(textValue(row.full_name)) ||
      /(?:requirements|regulatory|summary|experience|skills)[.!]?$/i.test(
        textValue(row.full_name),
      ) ||
      /^(analyst|engineer|tester)$/i.test(textValue(row.current_title)) ||
      textValue(row.current_title) === 'Candidate profile')
  );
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
  try {
    const stored = await FILES.get(textValue(resume.storage_path));
    if (!stored) return null;
    const file = new File(
      [await stored.arrayBuffer()],
      textValue(resume.original_filename, 'resume.pdf'),
      { type: textValue(resume.content_type, 'application/pdf') },
    );
    const profile = await analyzeResume(file);
    if ((profile.resume_text?.trim().length ?? 0) < 200) return null;
    const now = Date.now();
    await DB.prepare(
      'UPDATE candidates SET full_name = ?, email = COALESCE(?, email), phone = COALESCE(?, phone), location = COALESCE(?, location), linkedin_url = COALESCE(?, linkedin_url), current_title = ?, current_company = COALESCE(?, current_company), total_experience = ?, relevant_experience = ?, skills_json = ?, tools_json = ?, certifications_json = ?, domains_json = ?, education_json = ?, projects_json = ?, previous_companies_json = ?, ai_summary = ?, updated_at = ? WHERE id = ?',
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
        now,
        row.id,
      )
      .run();
    await DB.prepare(
      'UPDATE candidate_resumes SET resume_text = ? WHERE id = ?',
    )
      .bind(profile.resume_text ?? '', resume.id)
      .run();
    await DB.prepare(
      'DELETE FROM candidate_best_fit_titles WHERE candidate_id = ?',
    )
      .bind(row.id)
      .run();
    for (const [index, title] of profile.best_fit_titles.slice(0, 5).entries())
      await DB.prepare(
        'INSERT INTO candidate_best_fit_titles (id, candidate_id, job_title, confidence, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(
          createId('fit'),
          row.id,
          title,
          Math.max(60, 94 - index * 7),
          `Supported by the refreshed resume text, demonstrated skills, and role history.`,
          now,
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
  } catch {
    return null;
  }
}

function profileFromRow(
  row: Record<string, unknown>,
  resume?: Record<string, unknown>,
): CandidateProfile {
  const resumeText = textValue(resume?.resume_text);
  const evidence = resumeText
    .split(/[.\n•]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 35 && item.length < 320)
    .slice(0, 20);
  return {
    full_name: textValue(row.full_name, 'Candidate'),
    email: row.email ? textValue(row.email) : null,
    phone: row.phone ? textValue(row.phone) : null,
    location: row.location ? textValue(row.location) : null,
    linkedin_url: row.linkedin_url ? textValue(row.linkedin_url) : null,
    current_title: textValue(row.current_title, 'Candidate'),
    current_company: row.current_company
      ? textValue(row.current_company)
      : null,
    total_experience: Number(row.total_experience ?? 0),
    relevant_experience: Number(row.relevant_experience ?? 0),
    skills: safeJson(row.skills_json, []),
    tools: safeJson(row.tools_json, []),
    certifications: safeJson(row.certifications_json, []),
    domains: safeJson(row.domains_json, []),
    education: safeJson(row.education_json, []),
    projects: safeJson(row.projects_json, []),
    previous_companies: safeJson(row.previous_companies_json, []),
    summary: textValue(row.ai_summary),
    best_fit_titles: [],
    evidence,
    resume_text: resumeText,
  };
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

function scoreRecord(score: CandidateScore): Record<string, unknown> {
  return {
    overall_score: score.overall_score,
    must_have_score: score.must_have_score,
    experience_score: score.experience_score,
    project_score: score.project_score,
    preferred_score: score.preferred_score,
    evidence_score: score.evidence_score,
    matched_skills_json: JSON.stringify(score.matched_skills),
    missing_skills_json: JSON.stringify(score.missing_skills),
    strengths_json: JSON.stringify(score.strengths),
    gaps_json: JSON.stringify(score.gaps),
    recommendation: score.recommendation,
    resume_evidence_json: JSON.stringify(score.resume_evidence),
    model_used: score.model_used ?? 'deterministic-fallback',
    domain_match_score: score.domain_match_score ?? 0,
    detailed_breakdown_json: JSON.stringify(score.detailed_breakdown ?? {}),
    requirement_results_json: JSON.stringify(score.requirement_results ?? []),
    match_level: score.match_level ?? 'Weak Match',
    scoring_version: MATCHING_VERSION,
    status: 'completed',
  };
}

async function saveGeneratedScore(
  DB: ReturnType<typeof getBindings>['DB'],
  candidateId: string,
  jobId: string,
  score: CandidateScore,
  domainMatchScore: number,
) {
  const now = Date.now();
  await DB.prepare(
    'INSERT INTO candidate_job_scores (id, candidate_id, job_id, overall_score, domain_match_score, must_have_score, experience_score, project_score, preferred_score, evidence_score, matched_skills_json, missing_skills_json, strengths_json, gaps_json, recommendation, resume_evidence_json, model_used, detailed_breakdown_json, requirement_results_json, match_level, scoring_version, status, scored_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(candidate_id, job_id) DO UPDATE SET overall_score = excluded.overall_score, domain_match_score = excluded.domain_match_score, must_have_score = excluded.must_have_score, experience_score = excluded.experience_score, project_score = excluded.project_score, preferred_score = excluded.preferred_score, evidence_score = excluded.evidence_score, matched_skills_json = excluded.matched_skills_json, missing_skills_json = excluded.missing_skills_json, strengths_json = excluded.strengths_json, gaps_json = excluded.gaps_json, recommendation = excluded.recommendation, resume_evidence_json = excluded.resume_evidence_json, model_used = excluded.model_used, detailed_breakdown_json = excluded.detailed_breakdown_json, requirement_results_json = excluded.requirement_results_json, match_level = excluded.match_level, scoring_version = excluded.scoring_version, status = excluded.status, scored_at = excluded.scored_at',
  )
    .bind(
      createId('score'),
      candidateId,
      jobId,
      score.overall_score,
      domainMatchScore,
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
      score.model_used ?? 'deterministic-fallback',
      JSON.stringify(score.detailed_breakdown ?? {}),
      JSON.stringify(score.requirement_results ?? []),
      score.match_level ?? 'Weak Match',
      MATCHING_VERSION,
      'completed',
      now,
    )
    .run();
}
