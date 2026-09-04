import { getSessionUser } from '@/lib/auth';
import { getDatabase } from '@/db';
import { ensureCoreTables, getBindings } from '@/lib/server';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return new Response('Sign in required.', { status: 401 });
  await ensureCoreTables();
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response('Resume id required.', { status: 400 });
  const DB = getDatabase();
  const { FILES } = getBindings();
  const resume = await DB.prepare(
    'SELECT candidate_resumes.storage_path, candidate_resumes.original_filename, candidate_resumes.content_type FROM candidate_resumes JOIN candidates ON candidates.id = candidate_resumes.candidate_id WHERE candidate_resumes.id = ? AND candidates.organization_id = ? LIMIT 1',
  )
    .bind(id, user.organization_id)
    .first<{
      storage_path: string;
      original_filename: string;
      content_type: string | null;
    }>();
  if (!resume) return new Response('Resume not found.', { status: 404 });
  const object = await FILES.get(resume.storage_path);
  if (!object) return new Response('Stored resume not found.', { status: 404 });
  return new Response(object.body, {
    headers: {
      'Content-Type': resume.content_type || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${resume.original_filename.replace(/["\r\n]/g, '_')}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
