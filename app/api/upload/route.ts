import { NextResponse } from 'next/server';
import { analyzeResume } from '@/lib/openai';
import { createId, DEFAULT_ORG_ID, ensureCoreTables, getBindings } from '@/lib/server';
import { getSessionUser } from '@/lib/auth';

const supported = new Set(['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);

async function sha256(file: File) {
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function POST(request: Request) {
  const results: Array<{ filename: string; status: string; candidate?: string; error?: string }> = [];
  try {
    if (!await getSessionUser(request)) return NextResponse.json({ ok: false, error: 'Sign in required.' }, { status: 401 });
    const requestType = request.headers.get('content-type') ?? '';
    let files: File[];
    let jobId: string;
    if (requestType.includes('multipart/form-data')) {
      const form = await request.formData();
      files = form.getAll('files').filter((item): item is File => item instanceof File);
      jobId = String(form.get('jobId') ?? 'sf-qa');
    } else {
      const filename = decodeURIComponent(request.headers.get('x-file-name') ?? 'resume.txt');
      files = [new File([await request.arrayBuffer()], filename, { type: requestType || 'application/octet-stream' })];
      jobId = new URL(request.url).searchParams.get('jobId') ?? 'sf-qa';
    }
    if (!files.length) return NextResponse.json({ ok: false, error: 'Choose at least one resume.' }, { status: 400 });
    await ensureCoreTables();
    const { DB, FILES } = getBindings();
    for (const file of files) {
      const processingId = createId('process');
      const now = Date.now();
      try {
        if (!supported.has(file.type) && !/\.(pdf|docx|txt|xls|xlsx)$/i.test(file.name)) throw new Error('Unsupported file format');
        if (file.size > 20 * 1024 * 1024) throw new Error('File exceeds the 20 MB processing limit');
        const hash = await sha256(file);
        const duplicate = await DB.prepare('SELECT candidate_id FROM candidate_resumes WHERE resume_hash = ? LIMIT 1').bind(hash).first<{ candidate_id: string }>();
        if (duplicate) { results.push({ filename: file.name, status: 'duplicate' }); continue; }
        await DB.prepare('INSERT INTO resume_processing_jobs (id, organization_id, job_id, filename, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(processingId, DEFAULT_ORG_ID, jobId, file.name, 'processing', now, now).run();
        const storagePath = `${DEFAULT_ORG_ID}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        await FILES.put(storagePath, await file.arrayBuffer(), { httpMetadata: { contentType: file.type || 'application/octet-stream' } });
        const profile = await analyzeResume(file);
        const candidateId = createId('candidate');
        const name = String(profile.full_name || file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
        await DB.prepare('INSERT INTO candidates (id, organization_id, full_name, email, phone, location, current_title, current_company, total_experience, relevant_experience, skills_json, tools_json, certifications_json, domains_json, ai_summary, status, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(candidateId, DEFAULT_ORG_ID, name, profile.email ?? null, profile.phone ?? null, profile.location ?? null, profile.current_title ?? '', profile.current_company ?? null, profile.total_experience ?? 0, profile.relevant_experience ?? 0, JSON.stringify(profile.skills ?? []), JSON.stringify(profile.tools ?? []), JSON.stringify(profile.certifications ?? []), JSON.stringify(profile.domains ?? []), profile.summary ?? '', 'AI Reviewed', 'Authorized resume upload', now, Date.now()).run();
        await DB.prepare('INSERT INTO candidate_resumes (id, candidate_id, original_filename, storage_path, content_type, resume_hash, uploaded_at, is_current) VALUES (?, ?, ?, ?, ?, ?, ?, 1)').bind(createId('resume'), candidateId, file.name, storagePath, file.type, hash, now).run();
        await DB.prepare('UPDATE resume_processing_jobs SET status = ?, candidate_id = ?, updated_at = ? WHERE id = ?').bind('processed', candidateId, Date.now(), processingId).run();
        results.push({ filename: file.name, status: 'processed', candidate: name });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Processing failed';
        await DB.prepare('INSERT OR REPLACE INTO resume_processing_jobs (id, organization_id, job_id, filename, status, error_code, error_message, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(processingId, DEFAULT_ORG_ID, jobId, file.name, 'failed', 'PROCESSING_ERROR', message, now, Date.now()).run();
        results.push({ filename: file.name, status: 'failed', error: message });
      }
    }
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Upload failed', results }, { status: 500 });
  }
}
