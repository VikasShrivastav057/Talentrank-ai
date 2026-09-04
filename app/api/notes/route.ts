import { getDatabase } from '@/db';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createId, ensureCoreTables } from '@/lib/server';
import { getSessionUser } from '@/lib/auth';

const noteInput = z.object({ candidateId: z.string().min(1), note: z.string().trim().min(2).max(4000) });

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ ok: false, error: 'Sign in required.' }, { status: 401 });
    const input = noteInput.parse(await request.json());
    await ensureCoreTables();
    const candidate = await getDatabase().prepare(
      'SELECT id FROM candidates WHERE id = ? AND organization_id = ? LIMIT 1',
    ).bind(input.candidateId, user.organization_id).first<{ id: string }>();
    if (!candidate) return NextResponse.json({ ok: false, error: 'Candidate not found.' }, { status: 404 });
    const note = { id: createId('note'), candidateId: input.candidateId, authorUserId: user.id, note: input.note, createdAt: Date.now() };
    await getDatabase().prepare('INSERT INTO candidate_notes (id, candidate_id, author_user_id, note, created_at) VALUES (?, ?, ?, ?, ?)').bind(note.id, note.candidateId, note.authorUserId, note.note, note.createdAt).run();
    return NextResponse.json({ ok: true, note });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save note' }, { status: 400 });
  }
}
