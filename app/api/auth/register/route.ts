import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSession, registerUser, sessionCookie } from '@/lib/auth';

const schema = z.object({ fullName: z.string().trim().min(2).max(100), email: z.string().email(), password: z.string().min(10).max(128).regex(/[A-Z]/, 'Use at least one uppercase letter').regex(/[a-z]/, 'Use at least one lowercase letter').regex(/[0-9]/, 'Use at least one number') });

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const user = await registerUser(input.fullName, input.email, input.password);
    const token = await createSession(user.id);
    return NextResponse.json({ ok: true, user }, { headers: { 'Set-Cookie': sessionCookie(token, request) } });
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0]?.message : error instanceof Error ? error.message : 'Unable to create account';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
