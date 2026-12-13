import { NextResponse } from 'next/server';
import { analyzeResume, scoreCandidateForJob } from '@/lib/openai';
import { createId, ensureCoreTables, getBindings } from '@/lib/server';
import { getSessionUser } from '@/lib/auth';
import { recommendationLabel, safeJson } from '@/lib/recruiting';
import {
  classifyCareer,
  classifyJob,
  domainCompatibility,
} from '@/lib/career-classifier';
import { matchCandidateAgainstActiveJobs } from '@/lib/matching-engine';
import { isResumeReady } from '@/lib/resume-quality';

const supported = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

async function sha256(file: File) {
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user)
    return NextResponse.json(
      { ok: false, error: 'Sign in required.' },
      { status: 401 },
    );
  const requestType = request.headers.get('content-type') ?? '';
  const filename = decodeURIComponent(
    request.headers.get('x-file-name') ?? 'resume.pdf',
  );
  const file = new File([await request.arrayBuffer()], filename, {
    type: requestType || 'application/octet-stream',
  });
  const jobId = new URL(request.url).searchParams.get('jobId') ?? '';
  const processingId = createId('process');
  const now = Date.now();
  let storagePath = '';
  let hash = '';

  try {
    await ensureCoreTables();
    const { DB, FILES } = getBindings();
    const settings = await DB.prepare(
      'SELECT intake_settings_json FROM organization_settings WHERE organization_id = ? LIMIT 1',
    )
      .bind(user.organization_id)
      .first<{ intake_settings_json: string }>();
    const intake = safeJson(settings?.intake_settings_json, {
      maxFileSize: 20,
      automaticScoring: true,
      duplicateDetection: true,
    });
    if (!file.size) throw new Error('The selected file is empty.');
    if (!supported.has(file.type) && !/\.(pdf|doc|docx|txt)$/i.test(file.name))
      throw new Error('Use a PDF, DOC, DOCX, or TXT resume.');
    const maxFileSize = Math.max(
      1,
      Math.min(20, Number(intake.maxFileSize) || 20),
    );
    if (file.size > maxFileSize * 1024 * 1024)
      throw new Error(`File exceeds the ${maxFileSize} MB processing limit.`);

    const rawHash = await sha256(file);
    hash = `${user.organization_id}:${rawHash}`;
    const duplicate = intake.duplicateDetection
      ? await DB.prepare(
          'SELECT candidate_resumes.candidate_id, candidates.full_name FROM candidate_resumes JOIN candidates ON candidates.id = candidate_resumes.candidate_id WHERE candidates.organization_id = ? AND candidate_resumes.resume_hash IN (?, ?) LIMIT 1',
        )
          .bind(user.organization_id, hash, rawHash)
          .first<{ candidate_id: string; full_name: string }>()
      : null;
    if (duplicate)
      return NextResponse.json({
        ok: true,
        results: [
          {
            filename: file.name,
            status: 'duplicate',
            candidate: duplicate.full_name,
            candidateId: duplicate.candidate_id,
            progress: 100,
            stage: 'Duplicate detected',
          },
        ],
      });

    await DB.prepare(
      'INSERT INTO resume_processing_jobs (id, organization_id, job_id, filename, status, stage, progress, file_size, resume_hash, attempt_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        processingId,
        user.organization_id,
        jobId || null,
        file.name,
        'processing',
        'Secure upload',
        10,
        file.size,
        hash,
        1,
        now,
        now,
      )
      .run();
    storagePath = `${user.organization_id}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    await FILES.put(storagePath, await file.arrayBuffer(), {
      httpMetadata: { contentType: file.type || 'application/octet-stream' },
      customMetadata: {
        originalFilename: file.name,
        organizationId: user.organization_id,
      },
    });
    await DB.prepare(
      'UPDATE resume_processing_jobs SET stage = ?, progress = ?, storage_path = ?, updated_at = ? WHERE id = ?',
    )
      .bind('Resume parsing', 35, storagePath, Date.now(), processingId)
      .run();

    const profile = await analyzeResume(file);
    const classification = classifyCareer(
      profile.resume_text ?? profile.summary,
      profile.current_title,
    );
    const parseQuality = profile.resume_parse;
    const parseReady = isResumeReady(parseQuality);
    if (!parseReady) {
      classification.primaryRole = 'Needs Reprocessing';
      classification.primaryRoleConfidence = 0;
      classification.classificationReasons = [
        'Primary role withheld because the stored resume extraction is incomplete.',
        ...(parseQuality?.concerns ?? []),
      ];
    }
    const candidateStatus = !parseReady
      ? 'Resume Processing Incomplete'
      : profile.analysis_mode === 'openai' ? 'AI Reviewed' : 'New';
    await DB.prepare(
      'UPDATE resume_processing_jobs SET stage = ?, progress = ?, updated_at = ? WHERE id = ?',
    )
      .bind('Candidate profile', 60, Date.now(), processingId)
      .run();
    const possibleExisting = parseReady && profile.email
      ? await DB.prepare(
          'SELECT id FROM candidates WHERE organization_id = ? AND lower(email) = lower(?) LIMIT 1',
        )
          .bind(user.organization_id, profile.email)
          .first<{ id: string }>()
      : parseReady && profile.phone
        ? await DB.prepare(
            'SELECT id FROM candidates WHERE organization_id = ? AND phone = ? LIMIT 1',
          )
            .bind(user.organization_id, profile.phone)
            .first<{ id: string }>()
        : null;
    const candidateId = possibleExisting?.id ?? createId('candidate');

    if (possibleExisting) {
      await DB.prepare(
        "UPDATE candidates SET full_name = ?, email = COALESCE(?, email), phone = COALESCE(?, phone), location = COALESCE(?, location), linkedin_url = COALESCE(?, linkedin_url), current_title = ?, current_company = COALESCE(?, current_company), total_experience = ?, relevant_experience = ?, skills_json = ?, tools_json = ?, certifications_json = ?, domains_json = ?, education_json = ?, projects_json = ?, previous_companies_json = ?, ai_summary = ?, primary_role = ?, primary_domain = ?, related_roles_json = ?, domain_strengths_json = ?, architecture_level = ?, architecture_ownership_level = ?, primary_role_confidence = ?, developer_strength = ?, architect_strength = ?, seniority = ?, leadership_level = ?, specialization_json = ?, classification_reason_json = ?, classification_data_json = ?, classification_version = ?, status = CASE WHEN status IN ('New', 'AI Reviewed', 'Resume Processing Incomplete', 'Original Resume Missing') THEN ? ELSE status END, updated_at = ? WHERE id = ?",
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
          JSON.stringify(classification.specializations),
          JSON.stringify(classification.classificationReasons),
          JSON.stringify(classification),
          classification.version,
          candidateStatus,
          Date.now(),
          candidateId,
        )
        .run();
    } else {
      await DB.prepare(
        'INSERT INTO candidates (id, organization_id, full_name, email, phone, location, linkedin_url, current_title, current_company, total_experience, relevant_experience, skills_json, tools_json, certifications_json, domains_json, education_json, projects_json, previous_companies_json, ai_summary, primary_role, primary_domain, related_roles_json, domain_strengths_json, architecture_level, architecture_ownership_level, primary_role_confidence, developer_strength, architect_strength, seniority, leadership_level, specialization_json, classification_reason_json, classification_data_json, classification_version, status, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
        .bind(
          candidateId,
          user.organization_id,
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
          JSON.stringify(classification.specializations),
          JSON.stringify(classification.classificationReasons),
          JSON.stringify(classification),
          classification.version,
          candidateStatus,
          'Authorized resume upload',
          now,
          Date.now(),
        )
        .run();
    }

    await DB.prepare(
      'UPDATE candidates SET professional_function = ?, secondary_professional_functions_json = ?, function_confidence = ?, functional_experience_years = ? WHERE id = ?',
    )
      .bind(
        classification.professionalFunction,
        JSON.stringify(classification.secondaryProfessionalFunctions),
        classification.professionalFunctionConfidence,
        classification.functionalExperienceYears,
        candidateId,
      )
      .run();

    const resumeId = createId('resume');
    await DB.batch([
      DB.prepare('UPDATE candidate_resumes SET is_current = 0 WHERE candidate_id = ? AND is_current = 1')
        .bind(candidateId),
      DB.prepare(
        'INSERT INTO candidate_resumes (id, candidate_id, original_filename, storage_path, content_type, resume_text, resume_hash, uploaded_at, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
      )
        .bind(
          resumeId,
          candidateId,
          file.name,
          storagePath,
          file.type,
          profile.resume_text ?? '',
          hash,
          now,
        ),
      DB.prepare(
        'UPDATE candidate_resumes SET file_size = ?, extracted_char_count = ?, page_count = ?, parser_version = ?, completeness_status = ?, completeness_score = ?, parse_attempts = ?, last_parse_error = ?, last_processed_at = ?, structured_resume_json = ? WHERE id = ?',
      )
        .bind(
          file.size,
          parseQuality?.extractedCharacters ?? 0,
          parseQuality?.pageCount ?? null,
          parseQuality?.parserVersion ?? null,
          parseQuality?.status ?? 'FAILED',
          parseQuality?.score ?? 0,
          1,
          parseReady ? null : (profile.analysis_issue ?? parseQuality?.concerns.join(' ') ?? 'Extraction failed.'),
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
            classification,
            parseQuality,
            analysisMode: profile.analysis_mode,
            analysisIssue: profile.analysis_issue,
          }),
          resumeId,
        ),
    ]);
    let score: Awaited<ReturnType<typeof scoreCandidateForJob>> | null = null;
    if (parseReady && jobId && intake.automaticScoring) {
      const job = await DB.prepare(
        'SELECT id, jd_text FROM jobs WHERE id = ? AND organization_id = ? LIMIT 1',
      )
        .bind(jobId, user.organization_id)
        .first<{ id: string; jd_text: string }>();
      if (!job)
        throw new Error(
          'The selected job no longer exists. Refresh and select the job again.',
        );
      await DB.prepare(
        'UPDATE resume_processing_jobs SET stage = ?, progress = ?, updated_at = ? WHERE id = ?',
      )
        .bind('AI job matching', 75, Date.now(), processingId)
        .run();
      score = await scoreCandidateForJob(profile, job.jd_text);
      const domainMatchScore = domainCompatibility(
        classification,
        classifyJob(job.jd_text),
      );
      await DB.prepare(
        'INSERT INTO applications (id, candidate_id, job_id, resume_id, application_date, source, status) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(candidate_id, job_id) DO UPDATE SET resume_id = excluded.resume_id, application_date = excluded.application_date',
      )
        .bind(
          createId('application'),
          candidateId,
          job.id,
          resumeId,
          now,
          'Resume intake',
          candidateStatus,
        )
        .run();
      await DB.prepare(
        'INSERT INTO candidate_job_scores (id, candidate_id, job_id, overall_score, must_have_score, experience_score, project_score, preferred_score, evidence_score, matched_skills_json, missing_skills_json, strengths_json, gaps_json, recommendation, resume_evidence_json, model_used, domain_match_score, scored_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(candidate_id, job_id) DO UPDATE SET overall_score = excluded.overall_score, must_have_score = excluded.must_have_score, experience_score = excluded.experience_score, project_score = excluded.project_score, preferred_score = excluded.preferred_score, evidence_score = excluded.evidence_score, matched_skills_json = excluded.matched_skills_json, missing_skills_json = excluded.missing_skills_json, strengths_json = excluded.strengths_json, gaps_json = excluded.gaps_json, recommendation = excluded.recommendation, resume_evidence_json = excluded.resume_evidence_json, model_used = excluded.model_used, domain_match_score = excluded.domain_match_score, scored_at = excluded.scored_at',
      )
        .bind(
          createId('score'),
          candidateId,
          job.id,
          score.overall_score,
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
          score.model_used ?? 'gpt-5.4-mini',
          domainMatchScore,
          Date.now(),
        )
        .run();
    }

    await DB.prepare(
      'DELETE FROM candidate_best_fit_titles WHERE candidate_id = ?',
    )
      .bind(candidateId)
      .run();
    for (const [index, title] of [
      classification.primaryRole,
      ...classification.relatedRoles,
    ].entries())
      await DB.prepare(
        'INSERT INTO candidate_best_fit_titles (id, candidate_id, job_title, confidence, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(
          createId('fit'),
          candidateId,
          title,
          Math.max(55, 92 - index * 8),
          `Supported by extracted skills and resume evidence.`,
          Date.now(),
        )
        .run();
    const activeJobMatching = parseReady
      ? await matchCandidateAgainstActiveJobs(
          DB,
          user.organization_id,
          candidateId,
        )
      : { completed: 0 };
    await DB.prepare(
      'INSERT INTO audit_logs (id, organization_id, user_id, action, entity_type, entity_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(
        createId('audit'),
        user.organization_id,
        user.id,
        'resume.processed',
        'candidate',
        candidateId,
        JSON.stringify({
          filename: file.name,
          jobId: jobId || null,
          analysisMode: profile.analysis_mode,
          score: score?.overall_score ?? null,
          activeJobsMatched: activeJobMatching.completed,
          resumeCompleteness: parseQuality,
        }),
        Date.now(),
      )
      .run();
    await DB.prepare(
      'UPDATE resume_processing_jobs SET status = ?, stage = ?, progress = ?, candidate_id = ?, completed_at = ?, updated_at = ? WHERE id = ?',
    )
      .bind(
        parseReady ? 'processed' : 'incomplete_parse',
        parseReady ? 'Completed' : 'Incomplete extraction',
        100,
        candidateId,
        Date.now(),
        Date.now(),
        processingId,
      )
      .run();
    return NextResponse.json({
      ok: true,
      results: [
        {
          filename: file.name,
          status: parseReady ? 'processed' : 'incomplete_parse',
          candidate: profile.full_name,
          candidateId,
          score: score?.overall_score ?? null,
          recommendation: score
            ? recommendationLabel(score.overall_score)
            : parseReady ? 'Added to talent pool' : 'Original saved. Resume extraction needs review.',
          analysisMode: profile.analysis_mode,
          analysisIssue: profile.analysis_issue,
          ...(!parseReady ? { error: profile.analysis_issue ?? parseQuality?.concerns.join(' ') } : {}),
          activeJobsMatched: activeJobMatching.completed,
          progress: 100,
          stage: parseReady ? 'Completed' : 'Incomplete extraction',
          resumeCompleteness: parseQuality,
        },
      ],
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Processing failed';
    try {
      await getBindings()
        .DB.prepare(
          'INSERT INTO resume_processing_jobs (id, organization_id, job_id, filename, status, stage, progress, file_size, resume_hash, storage_path, error_code, error_message, attempt_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, stage = excluded.stage, error_code = excluded.error_code, error_message = excluded.error_message, updated_at = excluded.updated_at',
        )
        .bind(
          processingId,
          user.organization_id,
          jobId || null,
          file.name,
          'failed',
          'Failed',
          100,
          file.size,
          hash || null,
          storagePath || null,
          'PROCESSING_ERROR',
          message,
          1,
          now,
          Date.now(),
        )
        .run();
    } catch {
      /* Keep the original processing error. */
    }
    return NextResponse.json(
      {
        ok: false,
        error: message,
        results: [
          {
            filename: file.name,
            status: 'failed',
            error: message,
            progress: 100,
            stage: 'Failed',
          },
        ],
      },
      { status: 400 },
    );
  }
}
