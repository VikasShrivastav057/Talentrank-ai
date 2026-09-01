import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role, organizationId: user.organization_id, organizationName: user.organization_name } });
}
