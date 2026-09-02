import { getBindings } from './server';
import { extractText } from 'unpdf';
import { extractDocxText } from './docx';
import {
  normalizeScore,
  type CandidateProfile,
  type CandidateScore,
} from './recruiting';
import { evaluateRoleAlignment } from './candidate-insights';
import { classifyCareer, classifyJob, domainCompatibility } from './career-classifier';
import {
  analyzeJobStructure,
  scoreStructuredCandidate,
} from './job-intelligence';
import { assessResumeCompleteness } from './resume-quality';

type JsonSchema = Record<string, unknown>;

const JOB_SKILL_CATALOG = [
  'Salesforce', 'Sales Cloud', 'Service Cloud', 'Experience Cloud', 'Apex', 'LWC',
  'Selenium', 'Cypress', 'Playwright', 'Postman', 'API Testing', 'Regression Testing',
  'Java', 'JavaScript', 'TypeScript', 'Python', 'C#', '.NET', 'React', 'Angular', 'Vue', 'Node.js',
  'AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes', 'Terraform', 'DevOps', 'CI/CD',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Snowflake', 'Databricks', 'Power BI', 'Tableau',
  'Machine Learning', 'Data Engineering', 'Data Analysis', 'ETL', 'Spark', 'Kafka',
  'SAP', 'Oracle', 'Workday', 'ServiceNow', 'JIRA', 'Confluence', 'Agile', 'Scrum',
  'Project Management', 'Program Management', 'Product Management', 'Business Analysis',
  'Accounting', 'Financial Analysis', 'FP&A', 'Bookkeeping', 'QuickBooks', 'Excel',
  'Recruiting', 'Talent Acquisition', 'Human Resources', 'Payroll', 'Employee Relations',
  'Sales', 'Business Development', 'Customer Success', 'Marketing', 'SEO', 'Operations',
  'Supply Chain', 'Procurement', 'Logistics', 'Healthcare', 'Banking', 'Insurance',
  'Security Architecture', 'Cybersecurity', 'Data Security', 'IAM', 'RBAC',
  'Access Control', 'Identity Governance', 'Cloud Security', 'Zero Trust',
  'Microsoft Purview', 'Microsoft Entra ID', 'DLP', 'NIST', 'ISO 27001',
  'HIPAA', 'SOC 2', 'PCI DSS', 'Security Governance', 'Threat Modeling',
];

async function structuredResponse(
  name: string,
  schema: JsonSchema,
  input: unknown,
) {
  const apiKey = getBindings().OPENAI_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('AI service is not configured');
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      store: false,
      input,
      text: { format: { type: 'json_schema', name, strict: true, schema } },
    }),
  });
  if (!response.ok) throw new Error(`AI request failed (${response.status})`);
  const data = (await response.json()) as {
    output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
  };
  const text = data.output
    ?.flatMap((item) => item.content ?? [])
    .find((item) => item.type === 'output_text')?.text;
  if (!text) throw new Error('AI response did not contain structured output');
  return JSON.parse(text) as Record<string, unknown>;
}

export async function analyzeJobDescription(jd: string, suppliedTitle = '') {
  try {
    const result = await structuredResponse(
      'job_analysis',
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          job_title: { type: 'string' },
          must_have_skills: { type: 'array', items: { type: 'string' } },
          preferred_skills: { type: 'array', items: { type: 'string' } },
          required_experience: { type: 'number' },
          relevant_tools: { type: 'array', items: { type: 'string' } },
          domain_knowledge: { type: 'array', items: { type: 'string' } },
          certifications: { type: 'array', items: { type: 'string' } },
          responsibilities: { type: 'array', items: { type: 'string' } },
          important_keywords: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'job_title',
          'must_have_skills',
          'preferred_skills',
          'required_experience',
          'relevant_tools',
          'domain_knowledge',
          'certifications',
          'responsibilities',
          'important_keywords',
        ],
      },
      [
        {
          role: 'developer',
          content:
            'Extract only job-related requirements. Do not infer protected characteristics or proxies. Return evidence-grounded structured data.',
        },
        { role: 'user', content: jd },
      ],
    );
    const structured = analyzeJobStructure(
      jd,
      suppliedTitle ||
        (typeof result.job_title === 'string' ? result.job_title : ''),
    );
    return { ...result, ...structured };
  } catch {
    return analyzeJobStructure(jd, suppliedTitle);
  }
}

async function localResumeText(file: File, bytes: Uint8Array) {
  if (file.type === 'text/plain' || /\.txt$/i.test(file.name))
    return {
      text: new TextDecoder('utf-8', { fatal: false }).decode(bytes),
      pageCount: null,
    };
  if (/\.doc$/i.test(file.name)) {
    const text = new TextDecoder('windows-1252', { fatal: false })
      .decode(bytes)
      .split('')
      .map((character) => {
        const code = character.charCodeAt(0);
        return code < 32 && ![9, 10, 13].includes(code) ? ' ' : character;
      })
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    return { text, pageCount: null };
  }
  if (
    /wordprocessingml/i.test(file.type) ||
    /\.docx$/i.test(file.name)
  ) {
    try {
      const extracted = extractDocxText(bytes);
      if (extracted.length > 80) return { text: extracted, pageCount: null };
    } catch {
      // Keep the original file available when a damaged Word archive fails.
    }
    return { text: '', pageCount: null };
  }
  if (/\.pdf$/i.test(file.name)) {
    try {
      const extracted = await extractText(bytes, { mergePages: true });
      if (extracted.text.trim().length > 80)
        return {
          text: extracted.text.replace(/[ \t]+/g, ' '),
          pageCount:
            'totalPages' in extracted && typeof extracted.totalPages === 'number'
              ? extracted.totalPages
              : null,
        };
    } catch {
      // Some damaged PDFs can still expose a basic literal text layer.
    }
    const raw = new TextDecoder('latin1').decode(bytes);
    return {
      text: [...raw.matchAll(/\((?:[^()\\]|\\[()nrtbf\\]){3,}\)/g)]
      .map((match) =>
        match[0]
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1')
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, ' '),
      )
      .join(' ')
      .replace(/\s+/g, ' '),
      pageCount: null,
    };
  }
  return { text: '', pageCount: null };
}

function fallbackProfile(file: File, readable: string): CandidateProfile {
  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(resume|cv)\b/gi, '')
    .trim();
  const resumeLines = readable
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const headingName =
    /^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,4}$/.test(
      resumeLines[0] ?? '',
    ) &&
    /\b(?:engineer|analyst|manager|tester|lead|architect|developer|consultant|specialist|administrator|director)\b/i.test(
      resumeLines[1] ?? '',
    )
      ? resumeLines[0]
      : '';
  const detectedName =
    headingName ||
    (readable.match(
      /^([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3})(?=\s+Email:)/,
    )?.[1] ??
      resumeLines.find(
        (line) =>
          /^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,4}$/.test(line) &&
          !/engineer|analyst|manager|tester|lead|resume|curriculum|professional summary|career summary|qualifications|experience|skills|requirements|regulatory|security|architecture/i.test(
            line,
          ),
      ));
  const skills = JOB_SKILL_CATALOG.filter((skill) =>
    readable.toLowerCase().includes(skill.toLowerCase()),
  );
  const email =
    readable.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null;
  const phone =
    readable.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0]?.trim() ?? null;
  const linkedin =
    readable.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[\w-]+/i)?.[0] ??
    null;
  const experience = Math.min(
    50,
    Number(readable.match(/(\d+(?:\.\d+)?)\+?\s*(?:years|yrs)/i)?.[1] ?? 0),
  );
  const explicitlyRelevantExperience = Number(
    readable.match(
      /(?:includes?\s+)?(\d+(?:\.\d+)?)\+?\s*years?\s+of\s+(?:hands-on\s+)?Salesforce/i,
    )?.[1] ?? experience,
  );
  const evidence = readable
    .split(/[.\n•]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 35 && item.length < 320)
    .slice(0, 8);
  const title =
    readable.match(
      /\b(?:Senior |Lead |Principal |Staff |Junior )?(?:[A-Za-z+#.]+\s+){0,3}(?:Engineer|Developer|Analyst|Consultant|Recruiter|Accountant|Designer|Specialist|Administrator|Manager|Architect|Tester|Director)\b/i,
    )?.[0] ?? 'Candidate profile';
  const certifications = [
    'Salesforce Administrator',
    'Salesforce Associate',
    'AWS Cloud Practitioner',
    'ISTQB Certified Tester',
  ].filter((certification) =>
    readable.toLowerCase().includes(certification.toLowerCase()),
  );
  const classification = classifyCareer(readable, title);
  return {
    full_name: detectedName || baseName || 'Candidate pending review',
    email,
    phone,
    location: null,
    linkedin_url: linkedin,
    current_title: title,
    current_company: null,
    total_experience: experience,
    relevant_experience: Math.min(experience, explicitlyRelevantExperience),
    skills,
    tools: skills.filter((skill) =>
      [
        'Selenium',
        'Cypress',
        'Playwright',
        'Postman',
        'JIRA',
        'SQL',
        'SOQL',
      ].includes(skill),
    ),
    certifications,
    domains: [],
    education: [],
    projects: evidence.slice(0, 3),
    previous_companies: [],
    summary: readable
      ? `Profile extracted from ${file.name}. Confirm the highlighted evidence against the original resume.`
      : `The original ${file.name} is stored securely, but readable text could not be extracted locally. Retry AI analysis or review the original file.`,
    best_fit_titles: [classification.primaryRole, ...classification.relatedRoles],
    evidence,
    resume_text: readable,
    analysis_mode: 'local',
  };
}

export async function analyzeResume(file: File): Promise<CandidateProfile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const extracted = await localResumeText(file, bytes);
  const readable = extracted.text;
  const resumeParse = assessResumeCompleteness(readable, extracted.pageCount);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  const fileData = `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
  try {
    const result = await structuredResponse(
      'candidate_profile',
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          full_name: { type: 'string' },
          email: { type: ['string', 'null'] },
          phone: { type: ['string', 'null'] },
          location: { type: ['string', 'null'] },
          linkedin_url: { type: ['string', 'null'] },
          current_title: { type: 'string' },
          current_company: { type: ['string', 'null'] },
          total_experience: { type: 'number' },
          relevant_experience: { type: 'number' },
          skills: { type: 'array', items: { type: 'string' } },
          tools: { type: 'array', items: { type: 'string' } },
          certifications: { type: 'array', items: { type: 'string' } },
          domains: { type: 'array', items: { type: 'string' } },
          education: { type: 'array', items: { type: 'string' } },
          projects: { type: 'array', items: { type: 'string' } },
          previous_companies: { type: 'array', items: { type: 'string' } },
          summary: { type: 'string' },
          best_fit_titles: {
            type: 'array',
            minItems: 1,
            maxItems: 5,
            items: { type: 'string' },
          },
          evidence: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'full_name',
          'email',
          'phone',
          'location',
          'linkedin_url',
          'current_title',
          'current_company',
          'total_experience',
          'relevant_experience',
          'skills',
          'tools',
          'certifications',
          'domains',
          'education',
          'projects',
          'previous_companies',
          'summary',
          'best_fit_titles',
          'evidence',
        ],
      },
      [
        {
          role: 'developer',
          content:
            'You are an expert US technology recruiter and career classifier. Determine what the candidate actually does from the full resume. Weight responsibility depth, duration, recency, seniority, architecture ownership and career progression above isolated keywords. Distinguish security testing from software QA testing, security controls from quality controls, and regulatory validation from QA validation. Assign only professionally credible best-fit titles supported by substantial career evidence. Never infer protected traits, penalize gaps, or invent experience.',
        },
        {
          role: 'user',
          content: [
            { type: 'input_file', filename: file.name, file_data: fileData },
            {
              type: 'input_text',
              text: 'Analyze this authorized candidate resume.',
            },
          ],
        },
      ],
    );
    const profile = {
      ...result,
      resume_text: readable,
      analysis_mode: 'openai',
      resume_parse: resumeParse,
    } as CandidateProfile;
    const classification = classifyCareer(readable, profile.current_title);
    return {
      ...profile,
      best_fit_titles: [classification.primaryRole, ...classification.relatedRoles],
    };
  } catch {
    return { ...fallbackProfile(file, readable), resume_parse: resumeParse };
  }
}

export async function scoreCandidateForJob(
  candidate: unknown,
  jobDescription: string,
): Promise<CandidateScore> {
  const structuredJob = analyzeJobStructure(jobDescription);
  if (
    jobDescription.trim() ||
    structuredJob.critical_requirements.length ||
    structuredJob.important_requirements.length
  )
    return scoreStructuredCandidate(
      candidate as CandidateProfile,
      structuredJob,
    );
  try {
    const result = await structuredResponse(
      'candidate_job_score',
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          overall_score: { type: 'integer', minimum: 0, maximum: 100 },
          must_have_score: { type: 'integer', minimum: 0, maximum: 35 },
          experience_score: { type: 'integer', minimum: 0, maximum: 25 },
          project_score: { type: 'integer', minimum: 0, maximum: 20 },
          preferred_score: { type: 'integer', minimum: 0, maximum: 10 },
          evidence_score: { type: 'integer', minimum: 0, maximum: 10 },
          matched_skills: { type: 'array', items: { type: 'string' } },
          missing_skills: { type: 'array', items: { type: 'string' } },
          strengths: { type: 'array', items: { type: 'string' } },
          gaps: { type: 'array', items: { type: 'string' } },
          resume_evidence: { type: 'array', items: { type: 'string' } },
          recommendation: { type: 'string' },
        },
        required: [
          'overall_score',
          'must_have_score',
          'experience_score',
          'project_score',
          'preferred_score',
          'evidence_score',
          'matched_skills',
          'missing_skills',
          'strengths',
          'gaps',
          'resume_evidence',
          'recommendation',
        ],
      },
      [
        {
          role: 'developer',
          content:
            'You are an expert US IT recruiter evaluating one candidate against one specific JD. This score belongs only to this candidate-job pair. First verify primary career-domain compatibility, then actual responsibilities, depth, recency, seniority, architecture ownership, technologies, industry and regulatory evidence. Use semantic responsibility evidence rather than exact keywords. Security testing is not software QA. Technology use is not architecture unless the resume shows design, ownership, governance, frameworks, standards or reviews. Every score must be evidence-backed. Never infer protected traits, penalize employment gaps, or make a hiring decision. Component scores must sum to the overall score and never exceed their maxima.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            candidate,
            job_description: jobDescription,
          }),
        },
      ],
    );
    return calibrateCandidateScore(
      normalizeScore({
        ...result,
        model_used:
          'gpt-5.4-mini:career-domain-v2-jd-specific',
      } as CandidateScore),
      candidate,
      jobDescription,
    );
  } catch {
    const profile = candidate as {
      skills?: string[];
      tools?: string[];
      certifications?: string[];
      projects?: string[];
      evidence?: string[];
      total_experience?: number;
      relevant_experience?: number;
    };
    const jd = jobDescription.toLowerCase();
    const matched = (profile.skills ?? []).filter((skill) =>
      jd.includes(skill.toLowerCase()),
    );
    const jobSkills = JOB_SKILL_CATALOG.filter((skill) =>
      jd.includes(skill.toLowerCase()),
    );
    const evidence = [
      ...(profile.evidence ?? []),
      ...(profile.projects ?? []),
    ].filter((item, index, items) => items.indexOf(item) === index);
    const relevantEvidence = evidence.filter((item) => {
      const normalized = item.toLowerCase();
      return (
        matched.some((skill) => normalized.includes(skill.toLowerCase())) ||
        jobSkills.some((skill) => normalized.includes(skill.toLowerCase()))
      );
    });
    const ratio = jobSkills.length ? matched.length / jobSkills.length : 0.4;
    const numberWords: Record<string, number> = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
    };
    const requirementMatch = jobDescription.match(
      /(?:([0-9]+)|\b(one|two|three|four|five|six|seven|eight|nine|ten)\b)\+?\s*(?:years|yrs)/i,
    );
    const requiredExperience = requirementMatch
      ? Number(
          requirementMatch[1] ??
            numberWords[requirementMatch[2]?.toLowerCase()],
        )
      : 5;
    const candidateExperience =
      Number(profile.relevant_experience ?? profile.total_experience) || 0;
    const experience = Math.min(
      25,
      Math.round(
        25 * Math.min(1, candidateExperience / Math.max(1, requiredExperience)),
      ),
    );
    const supportingBreadth = new Set([
      ...(profile.tools ?? []),
      ...(profile.certifications ?? []),
      ...(profile.skills ?? []).filter((skill) => !matched.includes(skill)),
    ]).size;
    const score = normalizeScore({
      overall_score: 0,
      must_have_score: Math.round(35 * ratio),
      experience_score: experience,
      project_score: Math.min(20, relevantEvidence.length * 3),
      preferred_score: Math.min(
        10,
        Math.round(matched.length + supportingBreadth * 0.35),
      ),
      evidence_score: relevantEvidence.length
        ? Math.min(10, 2 + relevantEvidence.length)
        : 0,
      matched_skills: matched,
      missing_skills: jobSkills.filter((skill) => !matched.includes(skill)),
      strengths: relevantEvidence.length
        ? relevantEvidence.slice(0, 8)
        : matched.map((skill) => `Resume includes ${skill}.`),
      gaps: jobSkills
        .filter((skill) => !matched.includes(skill))
        .map((skill) => `No clear ${skill} evidence was found.`),
      resume_evidence: relevantEvidence.slice(0, 10),
      recommendation:
        'Recruiter review required. Confirm the highlighted evidence in the original resume before deciding next steps.',
      model_used:
        'deterministic-fallback-v8:career-domain-v2-jd-specific',
    });
    return calibrateCandidateScore(score, candidate, jobDescription);
  }
}

export function calibrateCandidateScore(
  score: CandidateScore,
  candidate: unknown,
  jobDescription: string,
) {
  const disciplined = applyRoleDiscipline(score, candidate, jobDescription);
  const profile = candidate as {
    current_title?: string;
    resume_text?: string;
    skills?: string[];
    relevant_experience?: number;
    total_experience?: number;
  };
  const alignment = evaluateRoleAlignment(jobDescription, {
    title: profile.current_title ?? 'Candidate',
    resumeText: profile.resume_text ?? '',
    skills: profile.skills ?? [],
  });
  const requiredExperience = Number(
    jobDescription.match(/(\d+)\+?\s*(?:years|yrs)/i)?.[1] ?? 0,
  );
  const candidateExperience = Number(
    profile.relevant_experience ?? profile.total_experience ?? 0,
  );
  const experienceRatio = requiredExperience
    ? Math.min(1, candidateExperience / requiredExperience)
    : candidateExperience
      ? 1
      : 0.5;
  const distinctEvidence = new Set(
    disciplined.resume_evidence
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  ).size;
  const ceiling = Math.min(
    98,
    Math.round(
      54 +
        Math.min(18, disciplined.matched_skills.length * 3) +
        Math.min(12, distinctEvidence * 1.5) +
        experienceRatio * 10 +
        Math.max(0, 4 - disciplined.missing_skills.length * 2) -
        (alignment.family === 'other'
          ? 0
          : Math.max(0, (100 - alignment.score) * 0.35)),
    ),
  );
  if (disciplined.overall_score <= ceiling)
    return {
      ...disciplined,
      model_used:
        'evidence-calibrated:career-domain-v2-jd-specific',
    };
  const scale = ceiling / Math.max(1, disciplined.overall_score);
  return normalizeScore({
    ...disciplined,
    must_have_score: Math.floor(disciplined.must_have_score * scale),
    experience_score: Math.floor(disciplined.experience_score * scale),
    project_score: Math.floor(disciplined.project_score * scale),
    preferred_score: Math.floor(disciplined.preferred_score * scale),
    evidence_score: Math.floor(disciplined.evidence_score * scale),
    recommendation:
      'Evidence-calibrated score. Verify the highlighted responsibilities and missing requirements during screening before deciding next steps.',
    model_used: 'evidence-calibrated:career-domain-v2-jd-specific',
  });
}

function applyRoleDiscipline(
  score: CandidateScore,
  candidate: unknown,
  jobDescription: string,
) {
  const profile = candidate as {
    current_title?: string;
    resume_text?: string;
    skills?: string[];
  };
  const alignment = evaluateRoleAlignment(jobDescription, {
    title: profile.current_title ?? 'Candidate',
    resumeText: profile.resume_text ?? '',
    skills: profile.skills ?? [],
  });
  const candidateClassification = classifyCareer(profile.resume_text ?? '', profile.current_title ?? 'Candidate');
  const jobClassification = classifyJob(jobDescription);
  const compatibility = domainCompatibility(candidateClassification, jobClassification);
  if (compatibility >= 55 && (alignment.eligible || alignment.family === 'other')) return score;
  const cap = Math.min(59, Math.max(25, compatibility));
  const scale = score.overall_score > cap ? cap / score.overall_score : 1;
  const disciplined = normalizeScore({
    ...score,
    must_have_score: Math.floor(score.must_have_score * scale),
    experience_score: Math.floor(score.experience_score * scale),
    project_score: Math.floor(score.project_score * scale),
    preferred_score: Math.floor(score.preferred_score * scale),
    evidence_score: Math.floor(score.evidence_score * scale),
    gaps: [alignment.reason, ...score.gaps],
    recommendation:
      'Do not include in the JD shortlist. The resume does not show this role family as a primary responsibility. Recruiter may review it separately for another role.',
    model_used: `${score.model_used ?? 'evidence-scorer'}:role-gated`,
  });
  return disciplined;
}
