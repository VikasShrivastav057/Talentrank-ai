import { env } from 'cloudflare:workers';
import { handleExport, EXPORT_HEADERS } from '@/lib/d1-export';
import type { D1Reader } from '@/lib/d1-export-auth';

export async function POST(request: Request) {
  return handleExport(request, env.DB as unknown as D1Reader, {
    enabled: process.env.D1_EXPORT_ENABLED,
    secret: process.env.D1_EXPORT_SECRET,
    adminEmail: process.env.ADMIN_EMAIL,
  });
}
export function GET() {
  return new Response('D1 export unavailable.', { status: 405, headers: { ...EXPORT_HEADERS, Allow: 'POST' } });
}
