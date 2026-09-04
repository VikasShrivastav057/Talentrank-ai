import { getDatabase } from '@/db';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createInvitation, ensureAuthTables, requireAdmin, revokeUserSessions, writeAudit } from '@/lib/auth';
import { sendInvitationEmail } from '@/lib/email';
import { createId } from '@/lib/server';

export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
  const DB = getDatabase();
  const [users, organizations, invitations, logins, audits, totals] = await Promise.all([
    DB.prepare('SELECT app_users.id, app_users.full_name AS "fullName", app_users.email, app_users.role, app_users.status, app_users.organization_id AS "organizationId", organizations.name AS "organizationName", app_users.last_login_at AS "lastLoginAt" FROM app_users LEFT JOIN organizations ON organizations.id = app_users.organization_id ORDER BY app_users.created_at DESC').all(),
    DB.prepare('SELECT id, name, status, created_at AS "createdAt" FROM organizations ORDER BY name').all(),
    DB.prepare('SELECT user_invitations.id, user_invitations.full_name AS "fullName", user_invitations.email, user_invitations.status, user_invitations.expires_at AS "expiresAt", organizations.name AS "organizationName" FROM user_invitations LEFT JOIN organizations ON organizations.id = user_invitations.organization_id ORDER BY user_invitations.created_at DESC LIMIT 50').all(),
    DB.prepare('SELECT email, logged_in_at AS "loggedInAt", device_summary AS "deviceSummary", is_new_device AS "isNewDevice", notification_sent AS "notificationSent", notification_error AS "notificationError" FROM login_events ORDER BY logged_in_at DESC LIMIT 30').all(),
    DB.prepare('SELECT action, entity_type AS "targetType", created_at AS "createdAt", metadata_json AS metadata FROM audit_logs ORDER BY created_at DESC LIMIT 40').all(),
    DB.prepare('SELECT (SELECT COUNT(*) FROM jobs) jobs, (SELECT COUNT(*) FROM candidates) candidates, (SELECT COUNT(*) FROM candidate_resumes) resumes, (SELECT COUNT(*) FROM candidate_job_scores) scores').first(),
  ]);
  return NextResponse.json({ users: users.results, organizations: organizations.results, invitations: invitations.results, logins: logins.results, audits: audits.results, totals });
}

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('createOrganization'), name: z.string().trim().min(2).max(120) }),
  z.object({ action: z.literal('invite'), fullName: z.string().trim().min(2).max(100), email: z.string().email(), organizationId: z.string().min(1), jobTitle: z.string().max(100).optional(), phoneNumber: z.string().max(30).optional() }),
  z.object({ action: z.enum(['suspend', 'reactivate']), userId: z.string().min(1) }),
  z.object({ action: z.literal('cancelInvitation'), invitationId: z.string().min(1) }),
]);

export async function POST(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin) return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
  try {
    await ensureAuthTables();
    const input = actionSchema.parse(await request.json());
    const DB = getDatabase();
    if (input.action === 'createOrganization') {
      const id = createId('org'); const now = Date.now();
      await DB.prepare("INSERT INTO organizations (id, name, status, created_at, updated_at) VALUES (?, ?, 'active', ?, ?)").bind(id, input.name, now, now).run();
      await writeAudit(admin.id, 'organization_created', 'organization', id, id, { name: input.name });
      return NextResponse.json({ ok: true });
    }
    if (input.action === 'invite') {
      const invite = await createInvitation({ ...input, invitedBy: admin.id });
      const base = process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
      const invitationUrl = `${base}/accept-invite?token=${encodeURIComponent(invite.token)}`;
      const delivery = await sendInvitationEmail({ to: invite.email, fullName: input.fullName, invitationUrl, expiresAt: invite.expiresAt });
      return NextResponse.json({ ok: true, delivery, invitationUrl: delivery.sent ? undefined : invitationUrl });
    }
    if (input.action === 'cancelInvitation') {
      await DB.prepare("UPDATE user_invitations SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'pending'").bind(Date.now(), input.invitationId).run();
      await writeAudit(admin.id, 'invitation_cancellation', 'invitation', input.invitationId, admin.organization_id);
      return NextResponse.json({ ok: true });
    }
    const target = await DB.prepare('SELECT email, organization_id FROM app_users WHERE id = ? AND role != \'admin\'').bind(input.userId).first<{ email: string; organization_id: string }>();
    if (!target) throw new Error('Recruiter not found.');
    const status = input.action === 'suspend' ? 'suspended' : 'active';
    await DB.prepare('UPDATE app_users SET status = ?, updated_at = ? WHERE id = ?').bind(status, Date.now(), input.userId).run();
    if (status === 'suspended') await revokeUserSessions(input.userId);
    await writeAudit(admin.id, `user_${input.action}`, 'user', input.userId, target.organization_id, { email: target.email });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to complete action.' }, { status: 400 });
  }
}
