import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { ensureCoreTables, getBindings } from '@/lib/server';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user)
    return NextResponse.json(
      { ok: false, error: 'Sign in required.' },
      { status: 401 },
    );
  await ensureCoreTables();
  const page = Math.max(
    1,
    Number(new URL(request.url).searchParams.get('page') ?? 1),
  );
  const limit = 50;
  const rows = await getBindings()
    .DB.prepare(
      `SELECT processing.id, processing.job_id, processing.filename, processing.status,
        processing.stage, processing.progress, processing.error_message,
        processing.candidate_id, processing.created_at, processing.updated_at,
        candidates.full_name AS candidate_name, candidates.primary_role,
        candidates.primary_domain, resumes.id AS resume_id
       FROM resume_processing_jobs processing
       LEFT JOIN candidates ON candidates.id = processing.candidate_id
       LEFT JOIN candidate_resumes resumes ON resumes.candidate_id = processing.candidate_id AND resumes.is_current = 1
       WHERE processing.organization_id = ?
       ORDER BY processing.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(user.organization_id, limit, (page - 1) * limit)
    .all();
  return NextResponse.json({ ok: true, jobs: rows.results });
}
