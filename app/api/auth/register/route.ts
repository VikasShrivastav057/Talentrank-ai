import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSession, registerAdministrator, sessionCookie } from '@/lib/auth';

const schema = z.object({ fullName: z.string().trim().min(2).max(100), email: z.string().email(), password: z.string().max(128), passwordConfirm: z.string().max(128) }).refine((value) => value.password === value.passwordConfirm, { message: 'Passwords do not match.' });
export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const user = await registerAdministrator(input.fullName, input.email, input.password);
    const session = await createSession(user.id, request);
    return NextResponse.json({ ok: true }, { headers: { 'Set-Cookie': sessionCookie(session.token, request, session.maxAge) } });
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0]?.message : error instanceof Error ? error.message : 'Unable to continue.';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
