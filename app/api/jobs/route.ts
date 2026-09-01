import { NextResponse } from 'next/server';
import { z } from 'zod';
import { analyzeJobDescription } from '@/lib/openai';
import { evaluateRoleAlignment } from '@/lib/candidate-insights';
import { safeJson } from '@/lib/recruiting';
import {
  createId,
  ensureCoreTables,
  getBindings,
} from '@/lib/server';
import { getSessionUser } from '@/lib/auth';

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
  const { DB } = getBindings();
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
    const rows = await getBindings()
      .DB.prepare(
        `SELECT jobs.*, COUNT(DISTINCT applications.id) AS applicants, SUM(CASE WHEN candidate_job_scores.overall_score >= 80 THEN 1 ELSE 0 END) AS strong_matches FROM jobs LEFT JOIN applications ON applications.job_id = jobs.id LEFT JOIN candidate_job_scores ON candidate_job_scores.job_id = jobs.id AND candidate_job_scores.candidate_id = applications.candidate_id WHERE jobs.organization_id = ? GROUP BY jobs.id ORDER BY jobs.updated_at DESC`,
      )
      .bind(user.organization_id)
      .all<Record<string, unknown>>();
    const jobs = await Promise.all(
      rows.results.map(async (row) => {
        const highScorers = await getBindings()
          .DB.prepare(
            `SELECT candidates.current_title, candidates.skills_json, candidate_resumes.resume_text
             FROM applications
             JOIN candidates ON candidates.id = applications.candidate_id
             JOIN candidate_job_scores ON candidate_job_scores.candidate_id = candidates.id AND candidate_job_scores.job_id = applications.job_id
             LEFT JOIN candidate_resumes ON candidate_resumes.id = (
               SELECT id FROM candidate_resumes AS latest_resume
               WHERE latest_resume.candidate_id = candidates.id
               ORDER BY latest_resume.uploaded_at DESC LIMIT 1
             )
             WHERE applications.job_id = ? AND candidate_job_scores.overall_score >= 80`,
          )
          .bind(row.id)
          .all<Record<string, unknown>>();
        const strongMatches = highScorers.results.filter((candidate) =>
          evaluateRoleAlignment(textValue(row.jd_text), {
            title: textValue(candidate.current_title, 'Candidate'),
            resumeText: textValue(candidate.resume_text),
            skills: safeJson<string[]>(candidate.skills_json, []),
          }).eligible,
        ).length;
        return {
          id: row.id,
          title: row.title,
          client: row.client ?? '',
          location: row.location ?? '',
          employmentType: row.employment_type ?? '',
          minimumExperience: Number(row.minimum_experience ?? 0),
          jdText: row.jd_text,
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
          applicants: Number(row.applicants ?? 0),
          strongMatches,
          status: row.status,
          updatedAt: Number(row.updated_at),
        };
      }),
    );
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

function textValue(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number'
    ? `${value}`
    : fallback;
}

export async function POST(request: Request) {
  try {
    if (!(await getSessionUser(request)))
      return NextResponse.json(
        { ok: false, error: 'Sign in required.' },
        { status: 401 },
      );
    const input = jobInput.parse(await request.json());
    const analysis = await analyzeJobDescription(input.jdText);
    await ensureCoreTables();
    const id = createId('job');
    const now = Date.now();
    await getBindings()
      .DB.prepare(
        'INSERT INTO jobs (id, organization_id, title, client, location, employment_type, minimum_experience, jd_text, required_skills_json, preferred_skills_json, structured_jd_json, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        id,
        (await getSessionUser(request))!.organization_id,
        input.title || String(analysis.job_title),
        input.client,
        input.location,
        input.employmentType,
        input.minimumExperience,
        input.jdText,
        JSON.stringify(analysis.must_have_skills ?? []),
        JSON.stringify(analysis.preferred_skills ?? []),
        JSON.stringify(analysis),
        input.notes,
        'Open',
        now,
        now,
      )
      .run();
    return NextResponse.json({ ok: true, id, analysis });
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
