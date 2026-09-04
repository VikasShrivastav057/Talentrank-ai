import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { ensureCoreTables } from '@/lib/server';
import { getDatabase } from '@/db';
import { strongMatchCondition } from '@/lib/match-policy';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user)
    return NextResponse.json(
      { ok: false, error: 'Sign in required.' },
      { status: 401 },
    );
  await ensureCoreTables();
  const DB = getDatabase();
  const [counts, strongMatches] = await Promise.all([
    DB.prepare(
      `SELECT
        (SELECT COUNT(*) FROM candidates WHERE organization_id = ?) AS total_candidates,
        (SELECT COUNT(*) FROM jobs WHERE organization_id = ?) AS total_jobs,
        (SELECT COUNT(*) FROM jobs WHERE organization_id = ? AND status = 'Open') AS active_jobs,
        (SELECT COUNT(*) FROM resume_processing_jobs WHERE organization_id = ? AND status = 'processed') AS resumes_processed,
        (SELECT COUNT(*) FROM candidate_job_scores scores JOIN candidates ON candidates.id = scores.candidate_id JOIN jobs ON jobs.id = scores.job_id WHERE candidates.organization_id = ? AND jobs.organization_id = ? AND ${strongMatchCondition()}) AS strong_matches`,
    )
      .bind(
        user.organization_id,
        user.organization_id,
        user.organization_id,
        user.organization_id,
        user.organization_id,
        user.organization_id,
      )
      .first<Record<string, unknown>>(),
    DB.prepare(
      `SELECT scores.candidate_id, scores.job_id, scores.overall_score, scores.match_level,
        candidates.full_name, candidates.current_title, candidates.primary_role,
        jobs.title AS job_title
       FROM candidate_job_scores scores
       JOIN candidates ON candidates.id = scores.candidate_id
       JOIN jobs ON jobs.id = scores.job_id
       WHERE candidates.organization_id = ? AND jobs.organization_id = ?
         AND ${strongMatchCondition()}
       ORDER BY scores.overall_score DESC, scores.scored_at DESC LIMIT 50`,
    )
      .bind(user.organization_id, user.organization_id)
      .all<Record<string, unknown>>(),
  ]);
  return NextResponse.json({
    ok: true,
    metrics: {
      totalCandidates: Number(counts?.total_candidates ?? 0),
      totalJobs: Number(counts?.total_jobs ?? 0),
      activeJobs: Number(counts?.active_jobs ?? 0),
      resumesProcessed: Number(counts?.resumes_processed ?? 0),
      strongMatches: Number(counts?.strong_matches ?? 0),
    },
    strongMatches: strongMatches.results.map((row) => ({
      candidateId: row.candidate_id,
      jobId: row.job_id,
      candidateName: row.full_name,
      currentTitle: row.current_title,
      primaryRole: row.primary_role,
      jobTitle: row.job_title,
      score: Number(row.overall_score ?? 0),
      matchLevel: row.match_level,
    })),
  });
}
