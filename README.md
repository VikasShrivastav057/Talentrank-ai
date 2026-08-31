# TalentRank AI

TalentRank AI is an evidence-led recruiting workspace for bulk resume intake, reusable candidate profiles, job-specific scoring, ranked candidate review, recruiter notes, and future-job talent-pool search.

Recruiters create their own account from `/login`; there are no hardcoded names or shared demo passwords. Passwords use salted PBKDF2 hashes, sessions use hashed random tokens in HTTP-only cookies, and write APIs require a valid session.

## Local development

1. Install Node.js 22.13 or later and run `npm install`.
2. Copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`.
3. Run `npm run dev`.

The Sites development runtime provides local D1 database and R2 object-storage bindings. Resume files are private objects; searchable metadata and job-specific score history are relational records.

## Data and security

- Database schema: `db/schema.ts`
- Generated migrations: `drizzle/`
- Private file binding: `FILES`
- Relational database binding: `DB`
- AI credentials are server-side only.
- When the OpenAI project is temporarily unavailable, uploads and job creation still complete with conservative extraction so recruiters never lose a batch. AI analysis resumes automatically when API capacity is available.
- Recruiter notes are stored separately from AI analysis.
- Match scores support review and never trigger automatic rejection.
- Protected or non-job-related characteristics must never be inferred or used.

## Production architecture

The included deployment runs on OpenAI Sites with D1 and R2. The relational schema maps directly to PostgreSQL; a Supabase deployment can replace the storage adapter with Supabase PostgreSQL, pgvector, private Storage, Auth and organization-scoped RLS policies. Keep service-role and OpenAI keys on server routes only. For high-volume intake, dispatch each `resume_processing_jobs` record to a durable worker queue so one failed file cannot stop a batch.

## LinkedIn workflow

Version 1 accepts files manually exported through authorized LinkedIn Recruiter workflows. It does not scrape LinkedIn, automate login, or collect LinkedIn credentials. A future approved Apply Connect or ATS connector should feed the same candidate, resume, application and audit-log services.

## Deployment

For Sites, use the project hosting workflow. For Vercel plus Supabase, provision the PostgreSQL schema and private bucket, configure the environment variables, replace the D1/R2 adapter, then deploy the Next.js application through Vercel.
