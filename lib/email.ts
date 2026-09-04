import { getDatabase } from '../db/index';

async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.LOGIN_NOTIFICATION_FROM_EMAIL;
  if (!apiKey || !from) return { sent: false, error: 'Email provider not configured' };
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, html }) });
    if (!response.ok) throw new Error();
    return { sent: true, error: null };
  } catch { return { sent: false, error: 'Notification delivery failed' }; }
}

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] ?? character);

export async function sendInvitationEmail(input: { to: string; fullName: string; invitationUrl: string; expiresAt: number }) {
  return sendEmail(input.to, 'You are invited to TalentRank AI', `<p>Hello ${escapeHtml(input.fullName)},</p><p>You have been invited to TalentRank AI. This single-use invitation expires ${escapeHtml(new Date(input.expiresAt).toLocaleString())}.</p><p><a href="${escapeHtml(input.invitationUrl)}">Accept invitation and create password</a></p>`);
}

export async function sendLoginNotification(input: { eventId: string; user: { fullName: string; email: string; organizationName: string }; loggedInAt: number; ip: string | null; deviceSummary: string; isNewDevice: boolean; userId: string }) {
  const to = process.env.ADMIN_EMAIL;
  if (!to) return { sent: false, error: 'Administrator email not configured' };
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const result = await sendEmail(to, `TalentRank AI login: ${input.user.fullName}`, `<p>A recruiter successfully signed in.</p><p><b>${escapeHtml(input.user.fullName)}</b><br>${escapeHtml(input.user.email)}<br>${escapeHtml(input.user.organizationName)}</p><p>${escapeHtml(new Date(input.loggedInAt).toISOString())}<br>${escapeHtml(input.ip ?? 'IP unavailable')}<br>${escapeHtml(input.deviceSummary)}<br>New device: ${input.isNewDevice ? 'Yes' : 'No'}</p>${appUrl ? `<p><a href="${escapeHtml(`${appUrl}/admin?userId=${encodeURIComponent(input.userId)}`)}">Review user</a></p>` : ''}`);
  await getDatabase().prepare('UPDATE login_events SET notification_sent = ?, notification_error = ? WHERE id = ?').bind(result.sent ? 1 : 0, result.error, input.eventId).run();
  return result;
}
