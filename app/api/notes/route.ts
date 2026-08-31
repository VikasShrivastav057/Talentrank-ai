import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createId, ensureCoreTables, getBindings, getRequestUser } from '@/lib/server';

const noteInput = z.object({ candidateId: z.string().min(1), note: z.string().trim().min(2).max(4000) });

export async function POST(request: Request) {
  try {
    const input = noteInput.parse(await request.json());
    await ensureCoreTables();
    const user = getRequestUser(request);
    const note = { id: createId('note'), candidateId: input.candidateId, authorUserId: user.id, note: input.note, createdAt: Date.now() };
    await getBindings().DB.prepare('INSERT INTO candidate_notes (id, candidate_id, author_user_id, note, created_at) VALUES (?, ?, ?, ?, ?)').bind(note.id, note.candidateId, note.authorUserId, note.note, note.createdAt).run();
    return NextResponse.json({ ok: true, note });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save note' }, { status: 400 });
  }
}
