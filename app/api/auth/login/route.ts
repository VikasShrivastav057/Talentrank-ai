import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticateUser, createSession, sessionCookie } from '@/lib/auth';

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const user = await authenticateUser(input.email, input.password);
    if (!user) return NextResponse.json({ ok: false, error: 'Incorrect email or password.' }, { status: 401 });
    const token = await createSession(user.id);
    return NextResponse.json({ ok: true, user }, { headers: { 'Set-Cookie': sessionCookie(token, request) } });
  } catch (error) {
    const message = error instanceof z.ZodError ? 'Enter a valid email and password.' : 'Unable to sign in.';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
