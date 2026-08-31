import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { getBindings } from '@/lib/server';

const schema = z.object({
  fullName: z.string().trim().min(2).max(100),
  organizationName: z.string().trim().min(2).max(120),
  mustHave: z.coerce.number().min(0).max(100), experience: z.coerce.number().min(0).max(100), projects: z.coerce.number().min(0).max(100), preferred: z.coerce.number().min(0).max(100), evidence: z.coerce.number().min(0).max(100),
}).refine((input) => input.mustHave + input.experience + input.projects + input.preferred + input.evidence === 100, { message: 'Scoring weights must total 100.' });

export async function PUT(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ ok: false, error: 'Sign in required.' }, { status: 401 });
    const input = schema.parse(await request.json());
    const { DB } = getBindings();
    await DB.prepare('CREATE TABLE IF NOT EXISTS organization_settings (organization_id TEXT PRIMARY KEY, organization_name TEXT NOT NULL, scoring_weights_json TEXT NOT NULL, updated_at INTEGER NOT NULL)').run();
    await DB.batch([
      DB.prepare('UPDATE app_users SET full_name = ?, updated_at = ? WHERE id = ?').bind(input.fullName, Date.now(), user.id),
      DB.prepare('INSERT INTO organization_settings (organization_id, organization_name, scoring_weights_json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(organization_id) DO UPDATE SET organization_name = excluded.organization_name, scoring_weights_json = excluded.scoring_weights_json, updated_at = excluded.updated_at').bind(user.organization_id, input.organizationName, JSON.stringify({ mustHave: input.mustHave, experience: input.experience, projects: input.projects, preferred: input.preferred, evidence: input.evidence }), Date.now()),
    ]);
    return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, fullName: input.fullName, role: user.role } });
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0]?.message : error instanceof Error ? error.message : 'Unable to save settings';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
