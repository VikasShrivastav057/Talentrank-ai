# Phase 1: PostgreSQL Database-Layer Migration

## Status

The source-level database migration is implemented on vercel-migration and tested
against an isolated, in-memory PostgreSQL engine (PGlite). All runtime relational
database calls now use the PostgreSQL adapter; there are no remaining runtime
D1 calls in app/, lib/ or db/.

Nothing was committed, pushed, deployed or applied to Supabase. No live data was
exported or imported. .env.local was not modified or printed. Phase 2 was not
started. This branch is NOT yet ready for production traffic or a direct Vercel
deployment: Cloudflare hosting/R2 integration and actual data cutover remain.

The initial broad runtime patch was blocked by the safety check. After approval,
the work proceeded incrementally: schema and transaction tests, authentication,
matching persistence, jobs, candidates, uploads, private downloads, then the
remaining routes. Each major step was exercised before moving on.

## A. Every Changed File

Modified:
- db/schema.ts: PostgreSQL schema, preserving original fields and runtime-only
  auth tables/fields, defaults, nullability, primary keys and named indexes.
- db/index.ts: lazy, server-only postgres-js client, Drizzle access and cached
  read-only readiness validation.
- db/env.d.ts: removed the unused D1 database binding type; retained FILES and
  the existing OpenAI binding declaration.
- drizzle.config.ts: PostgreSQL dialect and separate migration output directory.
- lib/server.ts: replaced runtime SQLite DDL with read-only schema validation.
- lib/auth.ts: PostgreSQL persistence and read-only initialization; same password,
  session, invitation, rate-limit and server-side admin behavior.
- lib/email.ts: PostgreSQL login-notification status updates; email delivery
  implementation otherwise unchanged.
- lib/matching-engine.ts: PostgreSQL database type and boolean resume predicates;
  classification, score calculation and notes logic unchanged.
- app/api/admin/route.ts: PostgreSQL queries and quoted camelCase response aliases.
- app/api/candidates/route.ts: PostgreSQL queries/result types, boolean predicates
  and ILIKE to preserve case-insensitive search.
- app/api/dashboard/route.ts: PostgreSQL aggregate queries.
- app/api/jobs/route.ts: PostgreSQL job creation, counts and status updates.
- app/api/notes/route.ts: PostgreSQL note persistence with existing ownership check.
- app/api/processing/route.ts: PostgreSQL processing history and boolean predicate.
- app/api/resumes/route.ts: PostgreSQL metadata lookup; R2 download unchanged.
- app/api/search/route.ts: PostgreSQL candidate/resume queries.
- app/api/settings/route.ts: transactional PostgreSQL settings updates; no runtime DDL.
- app/api/upload/route.ts: PostgreSQL candidate/resume/processing/score persistence;
  R2 upload, parsing and scoring behavior unchanged.
- package.json: PostgreSQL dependencies, test dependencies and explicit commands.
- package-lock.json: matching dependency updates.

Added:
- db/options.ts: pooler settings, TLS and safe numeric parsing.
- db/query.ts: bound PostgreSQL queries and atomic batches. Values remain
  parameters, never SQL interpolation. Driver error details are not exposed.
- db/validate.ts: verifies every expected table/column without creating anything.
- drizzle-postgres/0000_postgres_baseline.sql
- drizzle-postgres/meta/0000_snapshot.json
- drizzle-postgres/meta/_journal.json
- scripts/migrate-postgres.ts
- tests/fixtures/sqlite-columns.json
- tests/postgres.test.ts
- tests/postgres-integration.test.ts
- PHASE-1-STATUS.md

No frontend component, UI stylesheet, page layout, OpenAI implementation,
classification algorithm, scoring rules, recruiter-note builder, existing
SQLite migration, hosting manifest or Vite configuration was changed.

## B. Dependencies Added

Runtime:
- postgres 3.4.9
- server-only 0.0.1

Development/testing:
- @electric-sql/pglite 0.5.8: isolated PostgreSQL engine, no production connection.
- esbuild 0.27.3: bundles actual server modules for isolated integration tests.
  Pinned to the version already used transitively in the existing project.

No Supabase SDK or Supabase Auth was added.

## C. Tables Created by the Baseline

20 tables, 261 columns and 32 named indexes:

1. organizations
2. users (legacy table retained)
3. app_users
4. app_sessions
5. user_invitations
6. login_events
7. auth_attempts
8. organization_settings
9. candidates
10. candidate_resumes
11. candidate_skills
12. candidate_best_fit_titles
13. candidate_notes
14. candidate_status_history
15. jobs
16. job_requirements
17. applications
18. candidate_job_scores
19. resume_processing_jobs
20. audit_logs

The original schema file contained 17 tables. Three authentication tables and
additional auth fields existed only in migrations/runtime initialization and are
now represented in the PostgreSQL schema as well.

Relationship ID columns are retained. The original schema did not declare foreign
keys; new foreign-key constraints were not invented. Drizzle maintains its own
migration journal separately.

## D. SQLite to PostgreSQL Conversions

| SQLite | PostgreSQL | Contract retained |
| --- | --- | --- |
| TEXT | text | IDs, strings and serialized JSON remain strings |
| INTEGER | bigint, JS number mode | 64-bit storage and millisecond timestamps |
| REAL | double precision | SQLite's 64-bit floating-point precision |
| is_current integer boolean | boolean | Native boolean, queries now use true |
| Numeric auth flags | bigint 0/1 | Existing auth flag behavior |

The driver converts bigint aggregates/timestamps to JS numbers and rejects values
outside the safe integer range rather than silently rounding them. JSON was not
changed to jsonb because existing consumers parse strings.

PostgreSQL folds unquoted aliases, so admin response aliases are quoted. Candidate
search uses ILIKE. Existing application query/result shapes are retained behind
the PostgreSQL adapter; batches now run inside a postgres-js transaction.

## E. Exact Migration Command

Only after reviewing the SQL, confirming the target and taking a D1 backup, run
from the project directory against the intended empty Supabase target:

```powershell
npm run db:migrate:postgres -- --apply
```

This reads DATABASE_URL from .env.local without printing it. It is not invoked by
install, build, startup or tests. Without --apply, the runner refuses to execute.
The baseline contains schema creation, indexes and RLS enablement; no DROP,
TRUNCATE, DELETE or data UPDATE statements.

Do not run the old drizzle/ SQLite migrations against PostgreSQL and do not use
drizzle-kit push for this cutover. The new PostgreSQL history is separate.

IMPORTANT: this command creates schema only. It does not transfer any live rows.
Do not switch traffic to an empty database. Import and reconcile all organizations,
accounts, password hashes/salts, sessions, jobs, candidates, applications, scores,
notes, processing history, audits and resume metadata first.

## F. Remaining Cloudflare Dependencies

Runtime D1 database calls: none.

Intentionally retained, inactive database deployment configuration/history:
- .openai/hosting.json still declares the existing D1 resource.
- vite.config.ts still declares the local D1 binding.
- drizzle/ retains the immutable SQLite migration history.
- @cloudflare/workers-types remains needed for FILES/R2 types.

Cloudflare-specific behavior still in use:
- lib/server.ts imports cloudflare:workers for FILES and existing OpenAI binding.
- R2 FILES reads/writes and stored resume paths are unchanged.
- Vinext/Cloudflare build integration and request waitUntil behavior are unchanged.

These remaining runtime/deployment concerns must be handled separately before
Vercel deployment. Hosted Sites does not support the raw TCP PostgreSQL connection
used here, so do not publish this branch back to the existing hosted Site.

## G. Verification, Errors and Warnings

Passed:
- 31 existing career/matching tests.
- 6 PostgreSQL schema/configuration/parameter-binding tests.
- 9 isolated PostgreSQL integration tests.
- TypeScript checks.
- Scoped lint and git diff whitespace checks.
- Production build using the existing Vinext/Cloudflare build configuration.
- Client output scan: 21 files, no DATABASE_URL, PostgreSQL URL or sk-proj patterns.
- The explicit migration runner refuses execution without --apply.

Integration coverage includes schema creation and missing-schema refusal, atomic
rollback, password authentication, invitation acceptance, session revocation,
server-side admin checks, lockout records, audit records, settings persistence,
notification-status persistence, RLS denial for a browser role, unchanged scoring
and detailed notes, per-job ranking, tenant isolation, job counts/reruns,
candidate search/details, recruiter notes, TXT/PDF intake, duplicate handling,
private resume downloads and processing history.

Limits:
- PGlite validates PostgreSQL SQL behavior; a test transport connects the query
  adapter to that engine. Actual postgres-js TCP/TLS connectivity to Supabase's
  transaction pooler has NOT been exercised.
- R2 is replaced only in tests by an in-memory file store. Real R2 network access
  was not tested or changed.
- OpenAI and email provider requests are disabled in tests. Existing local
  analysis fallback is exercised; live provider behavior is not newly verified.
- Route tests use a standard Response shim, not browser automation.
- No production data transfer or deployment has taken place.

Warnings:
- Node 22.12.0 is installed, below the project's >=22.13.0 requirement. Use a
  supported Node release before deployment.
- Existing build warnings mention punycode, experimental features, plugin timing
  and incomplete static route classification.
- Drizzle CLI generation hit Windows uv_os_get_passwd ENOMEM in the sandbox.
  The baseline was generated offline with Drizzle Kit's generateDrizzleJson and
  generateMigration APIs, then successfully executed in isolated PostgreSQL.
- Existing malformed/empty candidate classification JSON can cause matching to
  fail. This pre-existing behavior was not changed; validate imported profiles.

## H. Manual Supabase and Cutover Tasks

1. Back up D1 and confirm the target is the intended empty PostgreSQL database.
2. Confirm the server-only transaction-pooler URL and TLS trust chain. The client
   uses prepare:false, max:1, bounded timeouts and verified TLS. Do not disable TLS
   verification to work around certificate errors.
3. Apply the reviewed schema explicitly using the command above.
4. Disable the Supabase Data API if unused. All new tables have RLS enabled with
   no browser policies. Do not add broad public policies for candidate/auth data.
5. Use a server database role authorized for the tables. Owners/privileged roles
   bypass RLS; the preserved server-side organization checks remain essential.
   RLS alone does not provide tenant isolation for a privileged backend role.
6. Perform an explicitly reviewed D1 data import. Preserve IDs, hashes, salts,
   ownership, timestamps and R2 paths. Convert is_current 0/1 to boolean.
7. Reconcile row counts, uniqueness, nullable values, JSON validity, authentication,
   per-job scores and resume links before any production traffic switch.
8. Verify actual pooler connectivity, login, uploads and provider integrations in
   staging. Keep production and its existing Cloudflare data unchanged until then.
9. Resume storage/hosting migration belongs to a later approved phase.

Pooler guidance:
[Supabase Drizzle documentation](https://supabase.com/docs/guides/database/drizzle).

STOP: Phase 1 source work is complete. No commit, push, deployment, live schema
application, data cutover or Phase 2 work has been performed.
