import { NextResponse } from 'next/server';
import { z } from 'zod';
import { analyzeJobDescription } from '@/lib/openai';
import { createId, DEFAULT_ORG_ID, ensureCoreTables, getBindings } from '@/lib/server';
import { getSessionUser } from '@/lib/auth';

const jobInput = z.object({
  title: z.string().min(2), client: z.string().optional().default(''), location: z.string().optional().default(''), employmentType: z.string().optional().default('Full-time'), minimumExperience: z.coerce.number().min(0).optional().default(0), jdText: z.string().min(40), notes: z.string().optional().default(''),
});

export async function POST(request: Request) {
  try {
    if (!await getSessionUser(request)) return NextResponse.json({ ok: false, error: 'Sign in required.' }, { status: 401 });
    const input = jobInput.parse(await request.json());
    const analysis = await analyzeJobDescription(input.jdText);
    await ensureCoreTables();
    const id = createId('job');
    const now = Date.now();
    await getBindings().DB.prepare('INSERT INTO jobs (id, organization_id, title, client, location, employment_type, minimum_experience, jd_text, required_skills_json, preferred_skills_json, structured_jd_json, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, DEFAULT_ORG_ID, input.title || String(analysis.job_title), input.client, input.location, input.employmentType, input.minimumExperience, input.jdText, JSON.stringify(analysis.must_have_skills ?? []), JSON.stringify(analysis.preferred_skills ?? []), JSON.stringify(analysis), input.notes, 'Open', now, now).run();
    return NextResponse.json({ ok: true, id, analysis });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Unable to create job' }, { status: 400 });
  }
}
