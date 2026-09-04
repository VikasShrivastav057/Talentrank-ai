import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type postgres from 'postgres';
import { createDatabase } from '../db/query.ts';
import { validateDatabaseSchema } from '../db/validate.ts';
import { parseInt8 } from '../db/options.ts';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { analyzeJobStructure, scoreStructuredCandidate } from '../lib/job-intelligence.ts';
import type { CandidateProfile } from '../lib/recruiting.ts';
import { classifyCareer } from '../lib/career-classifier.ts';

const qaJd = 'QA Automation Lead. 5+ years required. Own test strategy, regression testing, defect management, Selenium automation frameworks, Playwright, Cypress and API testing with Postman.';
const qaResume = 'Quality Engineering Lead. 8 years leading software QA. Owned test strategy, test planning, regression testing and defect management. Built Selenium, Playwright and Cypress automation frameworks. Performed API testing with Postman and led functional and integration test delivery.';
const devResume = 'Senior Java Software Engineer. 9 years designing and developing production Java applications, Spring Boot microservices and RESTful APIs. Owned backend system design, implementation, code review and cloud deployment. Built React components and integration services.';
const fullResume = [
  'Alex Morgan', 'alex.morgan@example.test', 'Quality Engineering Lead',
  'Professional Summary',
  '8 years leading software QA and enterprise release testing.',
  'Skills: Selenium, Playwright, Cypress, Java, Postman, API Testing, SQL',
  'Professional Experience',
  'Quality Engineering Lead | Employer: Example Technology | 2020 - Present',
  'Responsibilities:',
  'Owned test strategy, test planning, regression testing and defect management.',
  'Built Selenium, Playwright and Cypress automation frameworks for enterprise applications.',
  'Performed API testing with Postman and led functional and integration test delivery.',
  'Managed release validation, acceptance criteria and automated regression suites.',
  'QA Engineer | Employer: Example Systems | 2016 - 2019',
  'Created test cases from business requirements and investigated production defects.',
  'Validated REST APIs, SQL data reconciliation and release quality across teams.',
  'Developed reusable test data utilities and maintained browser automation suites.',
  'Investigated failures using application logs, request traces and database queries.',
  'Partnered with developers to isolate regression defects and verify targeted fixes.',
  'Reviewed acceptance criteria with product owners before planning release coverage.',
  'Maintained continuous integration quality gates and tracked unstable automated tests.',
  'Documented API contracts, boundary conditions and negative scenarios for critical flows.',
  'Reported release risks with supporting test evidence and prioritized defect severity.',
  'Mentored engineers on maintainable selectors, API assertions and test design patterns.',
  'Projects',
  'Built a regression automation framework and API test suite used for release validation.',
  'Education',
  'Bachelor of Science in Computer Science, Example University, 2015',
  'Certifications: ISTQB Foundation',
].join('\n');

function fixturePdf(text: string) {
  const commands = text.split('\n').map((line) => '(' + line.replace(/[\\()]/g, '\\$&') + ') Tj 0 -16 Td').join('\n');
  const stream = 'BT /F1 9 Tf 40 760 Td\n' + commands + '\nET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  }
  const xref = Buffer.byteLength(pdf);
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  pdf += offsets.slice(1).map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  pdf += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return new Uint8Array(Buffer.from(pdf));
}

async function insertProfile(database: ReturnType<typeof createDatabase>, id: string, organization: string, title: string, resume: string, years: number) {
  const now = Date.now();
  await database.prepare('INSERT INTO candidates (id, organization_id, full_name, current_title, total_experience, relevant_experience, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, organization, id, title, years, years, now, now).run();
  await database.prepare('UPDATE candidates SET classification_data_json = ? WHERE id = ?')
    .bind(JSON.stringify(classifyCareer(resume, title)), id).run();
  await database.prepare("INSERT INTO candidate_resumes (id, candidate_id, original_filename, storage_path, resume_text, resume_hash, uploaded_at, is_current, completeness_status, completeness_score, extracted_char_count, page_count, parser_version) VALUES (?, ?, ?, ?, ?, ?, ?, true, 'COMPLETE', 100, ?, 1, 'integration')")
    .bind('resume-' + id, id, id + '.txt', organization + '/' + id + '.txt', resume, 'hash-' + id, now, resume.length).run();
}

async function loadServerModule(entry: string, database: ReturnType<typeof createDatabase>) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const globals = globalThis as unknown as Record<string, unknown>;
  globals.__talentrankTestDatabase = database;
  globals.__talentrankTestReadiness = () => validateDatabaseSchema(database);
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    tsconfigRaw: {},
    define: { 'process.env.OPENAI_API_KEY': 'undefined', 'process.env.RESEND_API_KEY': 'undefined' },
    plugins: [{
      name: 'isolated-postgres',
      setup(builder) {
        builder.onResolve({ filter: /(?:^@\/db$|\/db\/index(?:\.ts)?$)/ }, () => ({ path: 'database', namespace: 'test' }));
        builder.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'bindings', namespace: 'test' }));
        builder.onResolve({ filter: /^next\/server$/ }, () => ({ path: 'response', namespace: 'test' }));
        builder.onResolve({ filter: /^vinext\/shims\/request-context$/ }, () => ({ path: 'context', namespace: 'test' }));
        builder.onResolve({ filter: /.*/ }, (args) => {
          if (args.path.startsWith('node:')) return { path: args.path, external: true };
          if (args.kind !== 'entry-point' && !args.path.startsWith('.') && !args.path.startsWith('@/')) {
            return { path: import.meta.resolve(args.path), external: true };
          }
          const base = args.path.startsWith('@/')
            ? resolve(root, args.path.slice(2))
            : resolve(args.importer ? dirname(args.importer) : root, args.path);
          const path = [base, base + '.ts', base + '.tsx', base + '/index.ts'].find((file) => existsSync(file));
          if (!path) throw new Error('Test module could not be resolved: ' + args.path);
          return { path, namespace: 'source' };
        });
        builder.onLoad({ filter: /.*/, namespace: 'source' }, ({ path }) => ({
          contents: readFileSync(path, 'utf8'), loader: 'ts',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'test' }, ({ path }) => ({
          contents: path === 'database'
            ? 'export const getDatabase = () => globalThis.__talentrankTestDatabase; export const ensureDatabaseReady = () => globalThis.__talentrankTestReadiness();'
            : path === 'bindings' ? 'export const env = globalThis.__talentrankTestBindings ?? {};'
            : path === 'context' ? 'export const getRequestExecutionContext = () => undefined;'
            : 'export const NextResponse = Response;',
          loader: 'js',
        }));
      },
    }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text + '\n//# sourceURL=isolated-' + entry + '\n').toString('base64'));
}

// An in-memory PostgreSQL engine: no .env files, sockets or Supabase access.
async function isolatedDatabase(migrate = true) {
  const engine = new PGlite();
  if (migrate) await engine.exec(readFileSync(new URL('../drizzle-postgres/0000_postgres_baseline.sql', import.meta.url), 'utf8'));
  function driver(connection: Pick<PGlite, 'query'>): postgres.Sql {
    return {
      async unsafe(query: string, values: unknown[]) {
        const result = await connection.query<Record<string, unknown>>(query, values).catch((error: Error) => {
          console.error('Isolated fixture database error:', error.message);
          throw error;
        });
        const rows = result.rows.map((row) => {
          for (const field of result.fields) {
            if (field.dataTypeID === 20 && row[field.name] !== null) row[field.name] = parseInt8(String(row[field.name]));
          }
          return row;
        });
        return Object.assign(rows, { count: result.affectedRows ?? rows.length });
      },
      begin: (callback: (transaction: postgres.Sql) => Promise<unknown>) =>
        engine.transaction((transaction) => callback(driver(transaction))),
    } as unknown as postgres.Sql;
  }
  return { engine, database: createDatabase(() => driver(engine)) };
}

void test('generated migration creates the complete schema and startup validation is read-only', async () => {
  const { engine, database } = await isolatedDatabase();
  try {
    await validateDatabaseSchema(database);
    assert.equal((await database.prepare('SELECT count(*) AS count FROM candidates').first<{ count: number }>())?.count, 0);
    await validateDatabaseSchema(database);
    const tables = await engine.query<{ tablename: string; rowsecurity: boolean }>("SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'");
    assert.equal(tables.rows.length, 20);
    assert.ok(tables.rows.every((row) => row.rowsecurity === true));
  } finally { await engine.close(); }
});

void test('missing schema fails without creating or altering tables', async () => {
  const { engine, database } = await isolatedDatabase(false);
  try {
    await assert.rejects(validateDatabaseSchema(database), /schema is not ready/);
    assert.equal((await engine.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")).rows.length, 0);
  } finally { await engine.close(); }
});

void test('PostgreSQL batches commit together and roll back on unique violations', async () => {
  const { engine, database } = await isolatedDatabase();
  const now = Date.now();
  try {
    await database.batch([
      database.prepare('INSERT INTO organizations (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').bind('one', 'One', now, now),
      database.prepare('INSERT INTO organizations (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').bind('two', 'Two', now, now),
    ]);
    await assert.rejects(database.batch([
      database.prepare('UPDATE organizations SET name = ? WHERE id = ?').bind('Do not persist', 'one'),
      database.prepare('INSERT INTO organizations (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)').bind('two', 'Duplicate', now, now),
    ]), /transaction failed/);
    const row = await database.prepare('SELECT name, created_at FROM organizations WHERE id = ?').bind('one').first<{ name: string; created_at: number }>();
    assert.deepEqual(row, { name: 'One', created_at: now });
    assert.equal((await database.prepare('UPDATE organizations SET name = ? WHERE id = ?').bind('Updated', 'one').run()).meta.changes, 1);
    assert.equal((await database.prepare('DELETE FROM organizations WHERE id = ?').bind('missing').run()).meta.changes, 0);
  } finally { await engine.close(); }
});

void test('existing password, admin, invitation, session and audit behavior works on PostgreSQL', async () => {
  const { engine, database } = await isolatedDatabase();
  const previousEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'admin@example.test';
  try {
    const auth = await loadServerModule('lib/auth.ts', database);
    const password = 'K7!Integration-Quartz42';
    const request = new Request('https://example.test/api/auth/login', { headers: { 'user-agent': 'test browser', 'x-real-ip': '127.0.0.1' } });
    const admin = await auth.registerAdministrator('Test Admin', 'ADMIN@example.test', password);
    assert.equal(await auth.authenticateUser('admin@example.test', 'incorrect'), null);
    const user = await auth.authenticateUser('admin@example.test', password);
    assert.equal(user.id, admin.id);
    const session = await auth.createSession(admin.id, request);
    const authenticated = new Request('https://example.test/api/jobs', { headers: { cookie: auth.SESSION_COOKIE + '=' + session.token } });
    assert.equal((await auth.requireAdmin(authenticated))?.id, admin.id);
    assert.match(auth.sessionCookie(session.token, request, session.maxAge), /HttpOnly; SameSite=Lax/);
    assert.match(auth.sessionCookie(session.token, request, session.maxAge), /Secure/);
    const firstLogin = await auth.completeSuccessfulLogin(user, request);
    assert.equal(firstLogin.isNewDevice, true);
    const email = await loadServerModule('lib/email.ts', database);
    await email.sendLoginNotification({ eventId: firstLogin.eventId, user, loggedInAt: firstLogin.loggedInAt,
      ip: firstLogin.ip, deviceSummary: firstLogin.deviceSummary, isNewDevice: firstLogin.isNewDevice, userId: user.id });
    const notification = await database.prepare('SELECT notification_sent, notification_error FROM login_events WHERE id = ?')
      .bind(firstLogin.eventId).first();
    assert.equal(notification?.notification_sent, 0);
    assert.equal(notification?.notification_error, 'Email provider not configured');
    assert.equal((await auth.completeSuccessfulLogin(user, request)).isNewDevice, false);
    const invite = await auth.createInvitation({ email: 'recruiter@example.test', fullName: 'Test Recruiter', organizationId: user.organizationId, invitedBy: admin.id });
    const recruiterId = await auth.acceptInvitation(invite.token, password);
    const recruiterSession = await auth.createSession(recruiterId, request);
    const recruiterRequest = new Request('https://example.test/api/admin', { headers: { cookie: auth.SESSION_COOKIE + '=' + recruiterSession.token } });
    assert.equal(await auth.requireAdmin(recruiterRequest), null);
    assert.equal((await auth.getSessionUser(recruiterRequest))?.id, recruiterId);
    await auth.revokeUserSessions(recruiterId);
    assert.equal(await auth.getSessionUser(recruiterRequest), null);
    const delay = await auth.loginDelay('admin@example.test', request);
    for (let i = 0; i < 5; i++) await auth.recordLoginFailure(delay.key);
    assert.ok((await auth.loginDelay('admin@example.test', request)).lockedUntil > Date.now());
    await auth.deleteSession(authenticated);
    assert.equal(await auth.getSessionUser(authenticated), null);
    assert.ok((await database.prepare('SELECT count(*) AS count FROM audit_logs').first<{ count: number }>())!.count >= 4);
    const stored = await database.prepare('SELECT password_hash, password_salt FROM app_users WHERE id = ?').bind(admin.id).first();
    assert.notEqual(stored?.password_hash, password);
    assert.equal(String(stored?.password_salt).length, 32);
    const secondSession = await auth.createSession(admin.id, request);
    const adminHeaders = { cookie: auth.SESSION_COOKIE + '=' + secondSession.token };
    const adminRoute = await loadServerModule('app/api/admin/route.ts', database);
    const adminResponse = await adminRoute.GET(new Request('https://example.test/api/admin', { headers: adminHeaders }));
    assert.equal(adminResponse.status, 200);
    const adminData = await adminResponse.json();
    assert.ok(adminData.users.every((row: Record<string, unknown>) => 'fullName' in row && 'organizationName' in row));
    assert.ok(adminData.logins.every((row: Record<string, unknown>) => typeof row.loggedInAt === 'number'));
    assert.equal((await adminRoute.GET(new Request('https://example.test/api/admin'))).status, 403);
    const settings = await loadServerModule('app/api/settings/route.ts', database);
    const updateSettings = await settings.PUT(new Request('https://example.test/api/settings', {
      method: 'PUT', headers: { ...adminHeaders, 'content-type': 'application/json' },
      body: JSON.stringify({ fullName: 'Updated Admin', organizationName: 'Updated Organization',
        mustHave: 30, experience: 25, projects: 20, preferred: 15, evidence: 10 }),
    }));
    assert.equal(updateSettings.status, 200);
    assert.equal((await database.prepare('SELECT organization_name FROM organization_settings WHERE organization_id = ?')
      .bind(user.organizationId).first())?.organization_name, 'Updated Organization');
  } finally {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousEmail;
    await engine.close();
  }
});

void test('PostgreSQL RLS denies browser roles even when table privileges are granted', async () => {
  const { engine, database } = await isolatedDatabase();
  try {
    await database.prepare('INSERT INTO organizations (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .bind('private-org', 'Private', Date.now(), Date.now()).run();
    await engine.exec('CREATE ROLE fixture_browser; GRANT USAGE ON SCHEMA public TO fixture_browser; GRANT SELECT, INSERT ON organizations TO fixture_browser; SET ROLE fixture_browser;');
    assert.equal((await engine.query('SELECT * FROM organizations')).rows.length, 0);
    await assert.rejects(engine.query("INSERT INTO organizations (id, name, created_at, updated_at) VALUES ('denied', 'Denied', 1, 1)"), /row-level security/);
  } finally {
    await engine.exec('RESET ROLE');
    await engine.close();
  }
});

void test('matching persists the unchanged score, detailed notes and per-job ranking without cross-tenant matches', async () => {
  const { engine, database } = await isolatedDatabase();
  try {
    const now = Date.now();
    await database.prepare('INSERT INTO jobs (id, organization_id, title, jd_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind('qa-job', 'org-a', 'QA Automation Lead', qaJd, now, now).run();
    await insertProfile(database, 'qa-person', 'org-a', 'Quality Engineering Lead', qaResume, 8);
    await insertProfile(database, 'dev-person', 'org-a', 'Senior Java Software Engineer', devResume, 9);
    await insertProfile(database, 'private-person', 'org-b', 'Quality Engineering Lead', qaResume, 8);
    const matching = await loadServerModule('lib/matching-engine.ts', database);
    await matching.matchCandidateAgainstActiveJobs(database, 'org-a', 'qa-person');
    const result = await matching.matchJobAgainstTalentPool(database, 'org-a', 'qa-job');
    assert.equal(result.completed, 2);
    assert.equal(result.failed, 0);
    const rows = (await database.prepare('SELECT * FROM candidate_job_scores WHERE job_id = ? ORDER BY overall_score DESC').bind('qa-job').all()).results;
    assert.equal(rows.length, 2);
    assert.equal(rows[0].candidate_id, 'qa-person');
    assert.ok(Number(rows[0].overall_score) > Number(rows[1].overall_score));
    for (const row of rows) {
      const isQa = row.candidate_id === 'qa-person';
      const resume = isQa ? qaResume : devResume;
      const profile: CandidateProfile = {
        full_name: String(row.candidate_id), email: null, phone: null, location: null,
        current_title: isQa ? 'Quality Engineering Lead' : 'Senior Java Software Engineer',
        current_company: null, total_experience: isQa ? 8 : 9, relevant_experience: isQa ? 8 : 9,
        skills: [], tools: [], certifications: [], domains: [], education: [], projects: [],
        previous_companies: [], summary: '', best_fit_titles: [], evidence: [], resume_text: resume,
        analysis_mode: 'local',
        career_classification: classifyCareer(resume, isQa ? 'Quality Engineering Lead' : 'Senior Java Software Engineer'),
        resume_parse: { status: 'COMPLETE', score: 100, extractedCharacters: resume.length, pageCount: 1,
          employmentSignals: 0, sectionSignals: [], concerns: [], parserVersion: 'integration' },
      };
      const expected = scoreStructuredCandidate(profile, analyzeJobStructure(qaJd, 'QA Automation Lead'));
      assert.equal(row.overall_score, expected.overall_score);
      assert.deepEqual(JSON.parse(String(row.detailed_breakdown_json)), expected.detailed_breakdown);
      assert.equal(row.notes_status, 'completed');
      assert.ok(Object.keys(JSON.parse(String(row.ai_recruiter_notes_json))).length > 5);
    }
    assert.equal((await matching.matchCandidateAgainstActiveJobs(database, 'org-a', 'qa-person')).completed, 1);
    assert.equal((await database.prepare('SELECT count(*) AS count FROM candidate_job_scores').first<{count:number}>())?.count, 2);
    await database.prepare("UPDATE candidate_job_scores SET notes_version = NULL WHERE candidate_id = 'qa-person'").run();
    assert.equal((await matching.backfillRecruiterNotesForJob(database, 'org-a', 'qa-job')).completed, 1);
    await assert.rejects(matching.matchJobAgainstTalentPool(database, 'org-b', 'qa-job'), /Job not found/);
    const job = await database.prepare('SELECT matching_status, last_matched_at FROM jobs WHERE id = ?').bind('qa-job').first();
    assert.equal(job?.matching_status, 'completed');
    assert.equal(typeof job?.last_matched_at, 'number');
  } finally { await engine.close(); }
});

void test('job routes create, count, close and rerun matches with tenant-scoped results', async () => {
  const { engine, database } = await isolatedDatabase();
  const previousEmail = process.env.ADMIN_EMAIL;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.ADMIN_EMAIL = 'admin@example.test';
  delete process.env.OPENAI_API_KEY;
  try {
    const auth = await loadServerModule('lib/auth.ts', database);
    const user = await auth.registerAdministrator('Test Admin', 'admin@example.test', 'K7!Integration-Quartz42');
    const session = await auth.createSession(user.id, new Request('https://example.test/'));
    const cookie = auth.SESSION_COOKIE + '=' + session.token;
    await insertProfile(database, 'qa-route', 'talentrank-demo-org', 'Quality Engineering Lead', qaResume, 8);
    await insertProfile(database, 'private-route', 'other-org', 'Quality Engineering Lead', qaResume, 8);
    const jobs = await loadServerModule('app/api/jobs/route.ts', database);
    const create = await jobs.POST(new Request('https://example.test/api/jobs', {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'QA Automation Lead', jdText: qaJd }),
    }));
    assert.equal(create.status, 200);
    const created = await create.json();
    assert.equal(created.matching.completed, 1);
    const list = await jobs.GET(new Request('https://example.test/api/jobs', { headers: { cookie } }));
    const listed = await list.json();
    assert.equal(list.status, 200, JSON.stringify(listed));
    const job = listed.jobs.find((item: {id:string}) => item.id === created.id);
    assert.equal(job.applicants, 1);
    assert.equal(job.matchingStatus, 'completed');
    assert.equal(typeof job.strongMatches, 'number');
    const patch = (jobId: string, action: string) => jobs.PATCH(new Request('https://example.test/api/jobs', {
      method: 'PATCH', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ jobId, action }),
    }));
    assert.equal((await patch(created.id, 'close')).status, 200);
    assert.equal((await patch(created.id, 'reopen')).status, 200);
    assert.equal((await patch(created.id, 'rerun')).status, 200);
    assert.equal((await patch('missing-job', 'close')).status, 400);
    assert.equal((await jobs.GET(new Request('https://example.test/api/jobs'))).status, 401);
    const dashboard = await loadServerModule('app/api/dashboard/route.ts', database);
    const summary = await (await dashboard.GET(new Request('https://example.test/api/dashboard', { headers: { cookie } }))).json();
    assert.equal(summary.metrics.totalCandidates, 1);
    assert.equal(summary.metrics.totalJobs, 1);
    assert.equal(summary.metrics.activeJobs, 1);
  } finally {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = previousEmail;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey;
    await engine.close();
  }
});

void test('candidate lists, case-insensitive search and details retain job-only scores and tenant privacy', async () => {
  const { engine, database } = await isolatedDatabase();
  const previousEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'admin@example.test';
  try {
    const auth = await loadServerModule('lib/auth.ts', database);
    const user = await auth.registerAdministrator('Test Admin', 'admin@example.test', 'K7!Integration-Quartz42');
    const session = await auth.createSession(user.id, new Request('https://example.test/'));
    const headers = { cookie: auth.SESSION_COOKIE + '=' + session.token };
    const now = Date.now();
    await database.prepare('INSERT INTO jobs (id, organization_id, title, jd_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind('qa-list-job', 'talentrank-demo-org', 'QA Automation Lead', qaJd, now, now).run();
    await insertProfile(database, 'QA-Person', 'talentrank-demo-org', 'Quality Engineering Lead', qaResume, 8);
    await insertProfile(database, 'Dev-Person', 'talentrank-demo-org', 'Senior Java Software Engineer', devResume, 9);
    await insertProfile(database, 'Private-Person', 'another-org', 'Quality Engineering Lead', qaResume, 8);
    const candidates = await loadServerModule('app/api/candidates/route.ts', database);
    const get = async (query: string) => {
      const response = await candidates.GET(new Request('https://example.test/api/candidates' + query, { headers }));
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      return body;
    };
    const pool = await get('');
    assert.equal(pool.candidates.length, 2);
    assert.ok(pool.candidates.every((candidate: {hasJobScore:boolean}) => !candidate.hasJobScore));
    const search = await get('?q=qa-person');
    assert.equal(search.candidates.length, 1);
    assert.equal(search.candidates[0].id, 'QA-Person');
    const detail = await get('?id=QA-Person&jobId=qa-list-job');
    assert.equal(detail.candidates.length, 1);
    assert.equal(detail.candidates[0].hasJobScore, true);
    assert.equal((await get('?id=Private-Person')).candidates.length, 0);
    const ranked = await get('?jobId=qa-list-job&minScore=80');
    assert.ok(ranked.candidates.length > 0);
    assert.equal(ranked.candidates[0].id, 'QA-Person');
    assert.equal((await candidates.GET(new Request('https://example.test/api/candidates'))).status, 401);
    const notes = await loadServerModule('app/api/notes/route.ts', database);
    const addNote = (candidateId: string) => notes.POST(new Request('https://example.test/api/notes', {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId, note: 'Screening evidence verified in the interview.' }),
    }));
    assert.equal((await addNote('QA-Person')).status, 200);
    assert.equal((await addNote('Private-Person')).status, 404);
    assert.equal((await database.prepare('SELECT count(*) AS count FROM candidate_notes').first<{count:number}>())?.count, 1);
    const searchRoute = await loadServerModule('app/api/search/route.ts', database);
    const searchByJd = (candidateId: string) => searchRoute.POST(new Request('https://example.test/api/search', {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ jobDescription: qaJd, candidateId }),
    }));
    const searched = await (await searchByJd('QA-Person')).json();
    assert.equal(searched.ok, true);
    assert.equal(searched.results.length, 1);
    assert.equal((await (await searchByJd('Private-Person')).json()).results.length, 0);
  } finally {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = previousEmail;
    await engine.close();
  }
});

void test('TXT and PDF bulk intake persist candidates, parsing, scores and private storage metadata', async () => {
  const { engine, database } = await isolatedDatabase();
  const previousEmail = process.env.ADMIN_EMAIL;
  const previousKey = process.env.OPENAI_API_KEY;
  process.env.ADMIN_EMAIL = 'admin@example.test';
  delete process.env.OPENAI_API_KEY;
  const files = new Map<string, ArrayBuffer>();
  const globals = globalThis as unknown as Record<string, unknown>;
  globals.__talentrankTestBindings = { FILES: {
    put: async (path: string, body: ArrayBuffer) => { files.set(path, body); },
    get: async (path: string) => files.has(path) ? { body: files.get(path) } : null,
  } };
  try {
    const auth = await loadServerModule('lib/auth.ts', database);
    const user = await auth.registerAdministrator('Test Admin', 'admin@example.test', 'K7!Integration-Quartz42');
    const session = await auth.createSession(user.id, new Request('https://example.test/'));
    const cookie = auth.SESSION_COOKIE + '=' + session.token;
    const now = Date.now();
    await database.prepare('INSERT INTO jobs (id, organization_id, title, jd_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind('upload-job', 'talentrank-demo-org', 'QA Automation Lead', qaJd, now, now).run();
    const upload = await loadServerModule('app/api/upload/route.ts', database);
    const send = async (name: string, body: BodyInit, type: string) => {
      const response = await upload.POST(new Request('https://example.test/api/upload?jobId=upload-job', {
        method: 'POST', headers: { cookie, 'content-type': type, 'x-file-name': encodeURIComponent(name) }, body,
      }));
      const json = await response.json();
      assert.equal(response.status, 200, JSON.stringify(json));
      return json;
    };
    const first = await send('alex.txt', fullResume, 'text/plain');
    assert.equal(first.results[0].status, 'processed');
    const second = await send('jamie.pdf', fixturePdf(fullResume.replaceAll('Alex Morgan', 'Jamie Taylor').replaceAll('alex.morgan', 'jamie.taylor')), 'application/pdf');
    assert.equal(second.results[0].status, 'processed');
    assert.equal((await send('alex.txt', fullResume, 'text/plain')).results[0].status, 'duplicate');
    assert.equal(files.size, 2);
    assert.equal((await database.prepare('SELECT count(*) AS count FROM candidates').first<{count:number}>())?.count, 2);
    const metadata = (await database.prepare('SELECT * FROM candidate_resumes ORDER BY uploaded_at').all()).results;
    assert.equal(metadata.length, 2);
    for (const resume of metadata) {
      assert.equal(resume.is_current, true);
      assert.ok(String(resume.resume_text).includes('Professional Experience'));
      assert.ok(files.has(String(resume.storage_path)));
      assert.ok(Number(resume.extracted_char_count) > 500);
    }
    assert.equal((await database.prepare('SELECT count(*) AS count FROM candidate_job_scores').first<{count:number}>())?.count, 2);
    assert.equal((await database.prepare("SELECT count(*) AS count FROM resume_processing_jobs WHERE status = 'processed'").first<{count:number}>())?.count, 2);
    const resumes = await loadServerModule('app/api/resumes/route.ts', database);
    const download = await resumes.GET(new Request('https://example.test/api/resumes?id=' + metadata[0].id, { headers: { cookie } }));
    assert.equal(download.status, 200);
    assert.equal(download.headers.get('cache-control'), 'private, no-store');
    assert.equal(await download.text(), fullResume);
    assert.equal((await resumes.GET(new Request('https://example.test/api/resumes?id=' + metadata[0].id))).status, 401);
    await insertProfile(database, 'private-file', 'other-org', 'Quality Engineering Lead', qaResume, 8);
    files.set('other-org/private-file.txt', new TextEncoder().encode('private resume').buffer);
    assert.equal((await resumes.GET(new Request('https://example.test/api/resumes?id=resume-private-file', { headers: { cookie } }))).status, 404);
    const processing = await loadServerModule('app/api/processing/route.ts', database);
    const history = await (await processing.GET(new Request('https://example.test/api/processing', { headers: { cookie } }))).json();
    assert.equal(history.jobs.length, 2);
    assert.ok(history.jobs.every((job: {status:string;resume_id:string}) => job.status === 'processed' && job.resume_id));
  } finally {
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL; else process.env.ADMIN_EMAIL = previousEmail;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey;
    delete globals.__talentrankTestBindings;
    await engine.close();
  }
});
