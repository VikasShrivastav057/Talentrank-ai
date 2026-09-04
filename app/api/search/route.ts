import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { scoreCandidateForJob } from '@/lib/openai';
import { ensureCoreTables } from '@/lib/server';
import { getDatabase } from '@/db';
import { safeJson } from '@/lib/recruiting';
import type { CareerClassification } from '@/lib/career-classifier';

const inputSchema = z.object({
  jobDescription: z.string().min(20),
  candidateId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user)
      return NextResponse.json(
        { ok: false, error: 'Sign in required.' },
        { status: 401 },
      );
    const input = inputSchema.parse(await request.json());
    await ensureCoreTables();
    const DB = getDatabase();
    const rows = input.candidateId
      ? await DB.prepare(
          'SELECT * FROM candidates WHERE id = ? AND organization_id = ? LIMIT 1',
        )
          .bind(input.candidateId, user.organization_id)
          .all<Record<string, unknown>>()
      : await DB.prepare(
          'SELECT * FROM candidates WHERE organization_id = ? ORDER BY updated_at DESC LIMIT 100',
        )
          .bind(user.organization_id)
          .all<Record<string, unknown>>();
    const results = [];
    for (const row of rows.results) {
      const candidate = {
        id: row.id,
        name: row.full_name,
        title: row.primary_role ?? row.current_title,
        current_title: row.current_title,
        primary_role: row.primary_role,
        experience: Number(row.total_experience ?? 0),
        skills: safeJson<string[]>(row.skills_json, []),
        tools: safeJson<string[]>(row.tools_json, []),
        certifications: safeJson<string[]>(row.certifications_json, []),
        domains: safeJson<string[]>(row.domains_json, []),
        evidence: [] as string[],
        career_classification: safeJson<CareerClassification | undefined>(
          row.classification_data_json,
          undefined,
        ),
      };
      const resume = await DB.prepare(
        'SELECT resume_text FROM candidate_resumes WHERE candidate_id = ? ORDER BY uploaded_at DESC LIMIT 1',
      )
        .bind(row.id)
        .first<{ resume_text: string | null }>();
      candidate.evidence = String(resume?.resume_text ?? '')
        .split(/[.\n]/)
        .map((item) => item.trim())
        .filter((item) => item.length > 35)
        .slice(0, 8);
      Object.assign(candidate, { resume_text: resume?.resume_text ?? '' });
      results.push({
        candidate,
        score: await scoreCandidateForJob(candidate, input.jobDescription),
      });
    }
    results.sort((a, b) => b.score.overall_score - a.score.overall_score);
    return NextResponse.json({ ok: true, results });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Search failed',
      },
      { status: 400 },
    );
  }
}
