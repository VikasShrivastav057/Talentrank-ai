import { NextResponse } from 'next/server';
import { deleteSession, expiredSessionCookie } from '@/lib/auth';

export async function POST(request: Request) {
  await deleteSession(request);
  return NextResponse.json({ ok: true }, { headers: { 'Set-Cookie': expiredSessionCookie() } });
}
