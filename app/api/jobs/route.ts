import { NextResponse } from 'next/server';
import { z } from 'zod';
import { analyzeJobDescription } from '@/lib/openai';
import { createId, ensureCoreTables } from '@/lib/server';
import { getDatabase } from '@/db';
import { getSessionUser } from '@/lib/auth';
import { markJobMatchingFailed, matchJobAgainstTalentPool } from '@/lib/matching-engine';
import { safeJson } from '@/lib/recruiting';
import { getRequestExecutionContext } from 'vinext/shims/request-context';
import {
  completedMatchCondition,
  strongMatchCondition,
} from '@/lib/match-policy';

const jobInput = z.object({
  title: z.string().min(2),
  client: z.string().optional().default(''),
  location: z.string().optional().default(''),
  employmentType: z.string().optional().default('Full-time'),
  minimumExperience: z.coerce.number().min(0).optional().default(0),
  jdText: z.string().min(40),
  notes: z.string().optional().default(''),
});

async function seedDefaultJob(organizationId: string) {
  const DB = getDatabase();
  const count = await DB.prepare(
    'SELECT COUNT(*) AS count FROM jobs WHERE organization_id = ?',
  )
    .bind(organizationId)
    .first<{ count: number }>();
  if (Number(count?.count ?? 0)) return;
  const now = Date.now();
  const jd =
    'Salesforce QA Engineer with 5+ years of hands-on quality engineering. Required: Salesforce, Sales Cloud, Service Cloud, Selenium, API Testing, Postman, SOQL, regression testing and data migration validation. Preferred: Experience Cloud, Copado, JIRA and Salesforce certification. Responsibilities include test planning, automation, integration testing, migration reconciliation, defect management and release evidence.';
  const analysis = await analyzeJobDescription(jd);
  await DB.prepare(
    'INSERT INTO jobs (id, organization_id, title, client, location, employment_type, minimum_experience, jd_text, required_skills_json, preferred_skills_json, structured_jd_json, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(
      'sf-qa',
      organizationId,
      'Salesforce QA Engineer',
      'Northstar Digital',
      'Remote, US',
      'Full-time',
      5,
      jd,
      JSON.stringify(analysis.must_have_skills ?? []),
      JSON.stringify(analysis.preferred_skills ?? []),
      JSON.stringify(analysis),
      'Default active recruiting requirement',
      'Open',
      now,
      now,
    )
    .run();
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user)
      return NextResponse.json(
        { ok: false, error: 'Sign in required.' },
        { status: 401 },
      );
    await ensureCoreTables();
    await seedDefaultJob(user.organization_id);
    const DB = getDatabase();
    const staleBefore = Date.now() - 10 * 60 * 1000;
    await DB.prepare(
      "UPDATE jobs SET matching_status = 'failed', matching_error = 'The previous matching run did not finish. Re-run matching to try again.', updated_at = ? WHERE organization_id = ? AND matching_status = 'matching' AND updated_at < ?",
    )
      .bind(Date.now(), user.organization_id, staleBefore)
      .run();
    const rows = await DB.prepare(
      `SELECT jobs.id, jobs.title, jobs.client, jobs.location, jobs.employment_type, jobs.minimum_experience, jobs.required_skills_json, jobs.preferred_skills_json, jobs.structured_jd_json, jobs.job_family, jobs.primary_role, jobs.role_type, jobs.required_architecture_level, jobs.analysis_version, jobs.critical_requirements_json, jobs.important_requirements_json, jobs.optional_requirements_json, jobs.matching_status, jobs.matching_error, jobs.last_matched_at, jobs.status, jobs.updated_at, COUNT(DISTINCT CASE WHEN candidates.id IS NOT NULL AND ${completedMatchCondition('candidate_job_scores')} THEN candidate_job_scores.candidate_id END) AS applicants, COUNT(DISTINCT CASE WHEN candidates.id IS NOT NULL AND ${strongMatchCondition('candidate_job_scores')} THEN candidate_job_scores.candidate_id END) AS strong_matches FROM jobs LEFT JOIN candidate_job_scores ON candidate_job_scores.job_id = jobs.id LEFT JOIN candidates ON candidates.id = candidate_job_scores.candidate_id AND candidates.organization_id = jobs.organization_id WHERE jobs.organization_id = ? GROUP BY jobs.id ORDER BY jobs.updated_at DESC LIMIT 50`,
    )
      .bind(user.organization_id)
      .all<Record<string, unknown>>();
    const jobs = rows.results.map((row) => {
      const analysis = safeJson<Record<string, unknown>>(
        row.structured_jd_json,
        {},
      );
      return {
        id: row.id,
        title: row.title,
        client: row.client ?? '',
        location: row.location ?? '',
        employmentType: row.employment_type ?? '',
        minimumExperience: Number(row.minimum_experience ?? 0),
        requiredSkills: JSON.parse(
          typeof row.required_skills_json === 'string'
            ? row.required_skills_json
            : '[]',
        ),
        preferredSkills: JSON.parse(
          typeof row.preferred_skills_json === 'string'
            ? row.preferred_skills_json
            : '[]',
        ),
        jobFamily: row.job_family ?? '',
        primaryRole: row.primary_role ?? '',
        roleType: row.role_type ?? analysis.role_type ?? '',
        requiredArchitectureLevel: Number(
          row.required_architecture_level ??
            analysis.required_architecture_level ??
            0,
        ),
        seniority: analysis.seniority ?? '',
        requiredExperience: Number(analysis.required_experience ?? 0),
        technicalRequirements: analysis.technical_requirements ?? [],
        industryRequirements: analysis.industry_requirements ?? [],
        regulatoryRequirements: analysis.regulatory_requirements ?? [],
        responsibilities: analysis.responsibilities ?? [],
        certifications: analysis.certifications ?? [],
        criticalRequirements: safeJson(row.critical_requirements_json, []),
        importantRequirements: safeJson(row.important_requirements_json, []),
        optionalRequirements: safeJson(row.optional_requirements_json, []),
        matchingStatus: row.matching_status ?? 'pending',
        matchingError: row.matching_error ?? null,
        lastMatchedAt: Number(row.last_matched_at ?? 0),
        applicants: Number(row.applicants ?? 0),
        strongMatches: Number(row.strong_matches ?? 0),
        status: row.status,
        updatedAt: Number(row.updated_at),
      };
    });
    return NextResponse.json({ ok: true, jobs });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to load jobs',
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user)
      return NextResponse.json(
        { ok: false, error: 'Sign in required.' },
        { status: 401 },
      );
    const input = jobInput.parse(await request.json());
    await ensureCoreTables();
    const id = createId('job');
    const now = Date.now();
    await getDatabase()
      .prepare(
        'INSERT INTO jobs (id, organization_id, title, client, location, employment_type, minimum_experience, jd_text, required_skills_json, preferred_skills_json, structured_jd_json, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        id,
        user.organization_id,
        input.title,
        input.client,
        input.location,
        input.employmentType,
        input.minimumExperience,
        input.jdText,
        '[]',
        '[]',
        '{}',
        input.notes,
        'Open',
        now,
        now,
      )
      .run();
    const matchingTask = matchJobAgainstTalentPool(
      getDatabase(),
      user.organization_id,
      id,
    );
    const context = getRequestExecutionContext();
    if (context) {
      context.waitUntil(
        matchingTask.catch(async (error) => {
          await markJobMatchingFailed(
            getDatabase(),
            user.organization_id,
            id,
            error instanceof Error ? error.message : 'Matching failed.',
          );
        }),
      );
      return NextResponse.json({
        ok: true,
        id,
        matching: { status: 'started' },
      });
    }
    const matching = await matchingTask;
    return NextResponse.json({
      ok: true,
      id,
      analysis: matching.analysis,
      matching,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to create job',
      },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user)
      return NextResponse.json(
        { ok: false, error: 'Sign in required.' },
        { status: 401 },
      );
    const input = z
      .object({
        jobId: z.string().min(1),
        action: z.enum(['rerun', 'close', 'reopen']),
      })
      .parse(await request.json());
    await ensureCoreTables();
    if (input.action === 'close' || input.action === 'reopen') {
      const status = input.action === 'close' ? 'Closed' : 'Open';
      const result = await getDatabase()
        .prepare(
          'UPDATE jobs SET status = ?, updated_at = ? WHERE id = ? AND organization_id = ?',
        )
        .bind(status, Date.now(), input.jobId, user.organization_id)
        .run();
      if (!result.meta.changes) throw new Error('Job not found.');
      return NextResponse.json({ ok: true, status });
    }
    const matching = await matchJobAgainstTalentPool(
      getDatabase(),
      user.organization_id,
      input.jobId,
    );
    return NextResponse.json({ ok: true, matching });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : 'Unable to re-run matching',
      },
      { status: 400 },
    );
  }
}
