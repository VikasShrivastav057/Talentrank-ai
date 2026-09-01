import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticateUser, completeSuccessfulLogin, createSession, loginDelay, recordLoginFailure, sessionCookie } from '@/lib/auth';
import { sendLoginNotification } from '@/lib/email';

const schema = z.object({ email: z.string().email(), password: z.string().min(1).max(128), remember: z.boolean().optional() });
const invalid = () => NextResponse.json({ ok: false, error: 'Invalid email or password.' }, { status: 401 });
export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const delay = await loginDelay(input.email, request);
    if (delay.lockedUntil && delay.lockedUntil > Date.now()) return invalid();
    const user = await authenticateUser(input.email, input.password);
    if (!user) { await recordLoginFailure(delay.key); return invalid(); }
    const event = await completeSuccessfulLogin(user, request);
    const session = await createSession(user.id, request, input.remember);
    if (user.role !== 'admin') void sendLoginNotification({ eventId: event.eventId, user, loggedInAt: event.loggedInAt, ip: event.ip, deviceSummary: event.deviceSummary, isNewDevice: event.isNewDevice, userId: user.id });
    return NextResponse.json({ ok: true, user }, { headers: { 'Set-Cookie': sessionCookie(session.token, request, session.maxAge) } });
  } catch { return invalid(); }
}
