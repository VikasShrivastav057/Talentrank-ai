import { NextResponse } from 'next/server';
import { z } from 'zod';
import { candidates } from '@/lib/demo-data';
import { scoreCandidateForJob } from '@/lib/openai';
import { getSessionUser } from '@/lib/auth';

const inputSchema = z.object({ jobDescription: z.string().min(20), candidateId: z.string().optional() });

export async function POST(request: Request) {
  try {
    if (!await getSessionUser(request)) return NextResponse.json({ ok: false, error: 'Sign in required.' }, { status: 401 });
    const input = inputSchema.parse(await request.json());
    const candidate = candidates.find((item) => item.id === input.candidateId) ?? candidates[0];
    const score = await scoreCandidateForJob(candidate, input.jobDescription);
    return NextResponse.json({ ok: true, candidate, score });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Search failed' }, { status: 400 });
  }
}
