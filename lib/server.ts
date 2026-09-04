import { env } from 'cloudflare:workers';

export const DEFAULT_ORG_ID = 'talentrank-demo-org';

export function getBindings() {
  return env as unknown as Cloudflare.Env;
}

export function getRequestUser(request: Request) {
  return {
    id: request.headers.get('oai-authenticated-user-id') ?? 'local-recruiter',
    email:
      request.headers.get('oai-authenticated-user-email') ??
      'recruiter@talentrank.local',
  };
}

export function createId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`;
}

export { ensureDatabaseReady as ensureCoreTables } from '../db/index';
