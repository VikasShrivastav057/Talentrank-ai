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
  const rows = await getBindings()
    .DB.prepare(
      'SELECT id, job_id, filename, status, stage, progress, error_message, candidate_id, created_at, updated_at FROM resume_processing_jobs WHERE organization_id = ? ORDER BY created_at DESC LIMIT 100',
    )
    .bind(user.organization_id)
    .all();
  return NextResponse.json({ ok: true, jobs: rows.results });
}
