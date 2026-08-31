import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { ensureCoreTables, getBindings } from '@/lib/server';
import { safeJson } from '@/lib/recruiting';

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
    const jobId = new URL(request.url).searchParams.get('jobId');
    const rows = await DB.prepare(
      'SELECT * FROM candidates WHERE organization_id = ? ORDER BY updated_at DESC',
    )
      .bind(user.organization_id)
      .all<Record<string, unknown>>();
    const candidates = await Promise.all(
      rows.results.map(async (row) => {
        const score = jobId
          ? await DB.prepare(
              'SELECT * FROM candidate_job_scores WHERE candidate_id = ? AND job_id = ? LIMIT 1',
            )
              .bind(row.id, jobId)
              .first<Record<string, unknown>>()
          : await DB.prepare(
              'SELECT * FROM candidate_job_scores WHERE candidate_id = ? ORDER BY scored_at DESC LIMIT 1',
            )
              .bind(row.id)
              .first<Record<string, unknown>>();
        const resumes = await DB.prepare(
          'SELECT id, original_filename, content_type, uploaded_at, resume_text FROM candidate_resumes WHERE candidate_id = ? ORDER BY uploaded_at DESC',
        )
          .bind(row.id)
          .all<Record<string, unknown>>();
        const applications = await DB.prepare(
          'SELECT applications.application_date, applications.status, jobs.id AS job_id, jobs.title, candidate_job_scores.overall_score FROM applications JOIN jobs ON jobs.id = applications.job_id LEFT JOIN candidate_job_scores ON candidate_job_scores.candidate_id = applications.candidate_id AND candidate_job_scores.job_id = applications.job_id WHERE applications.candidate_id = ? ORDER BY applications.application_date DESC',
        )
          .bind(row.id)
          .all<Record<string, unknown>>();
        const bestFits = await DB.prepare(
          'SELECT job_title, confidence, reason FROM candidate_best_fit_titles WHERE candidate_id = ? ORDER BY confidence DESC',
        )
          .bind(row.id)
          .all<Record<string, unknown>>();
        const name = String(row.full_name);
        return {
          id: row.id,
          name,
          initials: name
            .split(/\s+/)
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
          title: row.current_title ?? 'Candidate',
          company: row.current_company ?? '',
          location: row.location ?? 'Location not listed',
          email: row.email ?? '',
          phone: row.phone ?? '',
          linkedinUrl: row.linkedin_url ?? null,
          experience: Number(row.total_experience ?? 0),
          relevantExperience: Number(row.relevant_experience ?? 0),
          status: row.status,
          summary: row.ai_summary ?? '',
          skills: safeJson(row.skills_json, []),
          tools: safeJson(row.tools_json, []),
          certifications: safeJson(row.certifications_json, []),
          domains: safeJson(row.domains_json, []),
          education: safeJson(row.education_json, []),
          projects: safeJson(row.projects_json, []),
          previousCompanies: safeJson(row.previous_companies_json, []),
          score: Number(score?.overall_score ?? 0),
          scoreBreakdown: score
            ? {
                mustHave: Number(score.must_have_score),
                experience: Number(score.experience_score),
                projects: Number(score.project_score),
                preferred: Number(score.preferred_score),
                evidence: Number(score.evidence_score),
              }
            : null,
          matched: safeJson(score?.matched_skills_json, []),
          missing: safeJson(score?.missing_skills_json, []),
          strengths: safeJson(score?.strengths_json, []),
          gaps: safeJson(score?.gaps_json, []),
          evidence: safeJson(score?.resume_evidence_json, []),
          recommendation: score?.recommendation ?? 'Recruiter review required.',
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
          bestFit: bestFits.results.map((fit) => ({
            title: fit.job_title,
            confidence: Number(fit.confidence),
            reason: fit.reason,
          })),
          updatedAt: Number(row.updated_at),
        };
      }),
    );
    const strongMatches = candidates.filter(
      (candidate) => candidate.score >= 80,
    ).length;
    return NextResponse.json({
      ok: true,
      candidates,
      metrics: { totalCandidates: candidates.length, strongMatches },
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
