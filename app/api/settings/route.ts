import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { getBindings } from '@/lib/server';

const schema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    organizationName: z.string().trim().min(2).max(120),
    mustHave: z.coerce.number().min(0).max(100),
    experience: z.coerce.number().min(0).max(100),
    projects: z.coerce.number().min(0).max(100),
    preferred: z.coerce.number().min(0).max(100),
    evidence: z.coerce.number().min(0).max(100),
    maxFileSize: z.coerce.number().min(1).max(20).default(20),
    processingConcurrency: z.coerce.number().min(1).max(5).default(1),
    automaticScoring: z.boolean().default(true),
    duplicateDetection: z.boolean().default(true),
  })
  .refine(
    (input) =>
      input.mustHave +
        input.experience +
        input.projects +
        input.preferred +
        input.evidence ===
      100,
    { message: 'Scoring weights must total 100.' },
  );

export async function PUT(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user)
      return NextResponse.json(
        { ok: false, error: 'Sign in required.' },
        { status: 401 },
      );
    const input = schema.parse(await request.json());
    const { DB } = getBindings();
    await DB.prepare(
      'CREATE TABLE IF NOT EXISTS organization_settings (organization_id TEXT PRIMARY KEY, organization_name TEXT NOT NULL, scoring_weights_json TEXT NOT NULL, updated_at INTEGER NOT NULL)',
    ).run();
    const settingsColumns = new Set(
      (
        await DB.prepare('PRAGMA table_info(organization_settings)').all<{
          name: string;
        }>()
      ).results.map((column) => column.name),
    );
    if (!settingsColumns.has('intake_settings_json'))
      await DB.prepare(
        "ALTER TABLE organization_settings ADD COLUMN intake_settings_json TEXT NOT NULL DEFAULT '{}'",
      ).run();
    await DB.batch([
      DB.prepare(
        'UPDATE app_users SET full_name = ?, updated_at = ? WHERE id = ?',
      ).bind(input.fullName, Date.now(), user.id),
      DB.prepare(
        'INSERT INTO organization_settings (organization_id, organization_name, scoring_weights_json, intake_settings_json, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(organization_id) DO UPDATE SET organization_name = excluded.organization_name, scoring_weights_json = excluded.scoring_weights_json, intake_settings_json = excluded.intake_settings_json, updated_at = excluded.updated_at',
      ).bind(
        user.organization_id,
        input.organizationName,
        JSON.stringify({
          mustHave: input.mustHave,
          experience: input.experience,
          projects: input.projects,
          preferred: input.preferred,
          evidence: input.evidence,
        }),
        JSON.stringify({
          maxFileSize: input.maxFileSize,
          processingConcurrency: input.processingConcurrency,
          automaticScoring: input.automaticScoring,
          duplicateDetection: input.duplicateDetection,
          allowedTypes: ['pdf', 'doc', 'docx', 'txt'],
        }),
        Date.now(),
      ),
    ]);
    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: input.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues[0]?.message
        : error instanceof Error
          ? error.message
          : 'Unable to save settings';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
