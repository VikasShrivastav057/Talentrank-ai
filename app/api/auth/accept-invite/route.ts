import { NextResponse } from 'next/server';
import { z } from 'zod';
import { acceptInvitation } from '@/lib/auth';
const schema = z.object({ token: z.string().min(20), password: z.string().max(128), passwordConfirm: z.string().max(128) }).refine((v) => v.password === v.passwordConfirm, { message: 'Passwords do not match.' });
export async function POST(request: Request) {
  try { const input = schema.parse(await request.json()); await acceptInvitation(input.token, input.password); return NextResponse.json({ ok: true }); }
  catch (error) { return NextResponse.json({ error: error instanceof z.ZodError ? error.issues[0]?.message : error instanceof Error ? error.message : 'Invitation could not be accepted.' }, { status: 400 }); }
}
