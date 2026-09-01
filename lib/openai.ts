import { getBindings } from './server';
import { extractText } from 'unpdf';
import { extractDocxText } from './docx';
import {
  normalizeScore,
  type CandidateProfile,
  type CandidateScore,
} from './recruiting';
import { evaluateRoleAlignment } from './candidate-insights';

type JsonSchema = Record<string, unknown>;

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

export async function analyzeJobDescription(jd: string) {
  try {
    return await structuredResponse(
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
  } catch {
    const skills = [
      'Salesforce',
      'Sales Cloud',
      'Service Cloud',
      'Selenium',
      'Postman',
      'SOQL',
      'API Testing',
      'Migration Testing',
      'JIRA',
      'SQL',
    ].filter((skill) => jd.toLowerCase().includes(skill.toLowerCase()));
    const title =
      jd
        .match(
          /(?:seeking|hiring|role:?|position:?)[^\n.]{0,20}?([A-Z][A-Za-z ]{3,45}(?:Engineer|Analyst|Tester|Lead|Architect|Manager))/i,
        )?.[1]
        ?.trim() ?? 'New recruiting requirement';
    const years = Number(jd.match(/(\d+)\+?\s*(?:years|yrs)/i)?.[1] ?? 0);
    return {
      job_title: title,
      must_have_skills: skills,
      preferred_skills: [],
      required_experience: years,
      relevant_tools: skills.filter((skill) =>
        ['Selenium', 'Postman', 'JIRA', 'SQL'].includes(skill),
      ),
      domain_knowledge: [],
      certifications: [],
      responsibilities: jd
        .split(/[.\n]/)
        .map((item) => item.trim())
        .filter((item) => item.length > 25)
        .slice(0, 6),
      important_keywords: skills,
    };
  }
}

async function localResumeText(file: File, bytes: Uint8Array) {
  if (file.type === 'text/plain' || /\.(txt|doc)$/i.test(file.name))
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (
    /wordprocessingml/i.test(file.type) ||
    /\.docx$/i.test(file.name)
  ) {
    try {
      const extracted = extractDocxText(bytes);
      if (extracted.length > 80) return extracted.slice(0, 100_000);
    } catch {
      // Keep the original file available when a damaged Word archive fails.
    }
    return '';
  }
  if (/\.pdf$/i.test(file.name)) {
    try {
      const extracted = await extractText(bytes, { mergePages: true });
      if (extracted.text.trim().length > 80)
        return extracted.text.replace(/[ \t]+/g, ' ').slice(0, 100_000);
    } catch {
      // Some damaged PDFs can still expose a basic literal text layer.
    }
    const raw = new TextDecoder('latin1').decode(bytes);
    return [...raw.matchAll(/\((?:[^()\\]|\\[()nrtbf\\]){3,}\)/g)]
      .map((match) =>
        match[0]
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1')
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, ' '),
      )
      .join(' ')
      .replace(/\s+/g, ' ')
      .slice(0, 60_000);
  }
  return '';
}

function fallbackProfile(file: File, readable: string): CandidateProfile {
  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(resume|cv)\b/gi, '')
    .trim();
  const detectedName =
    readable.match(
      /^([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3})(?=\s+Email:)/,
    )?.[1] ??
    readable
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(
        (line) =>
          /^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,4}$/.test(line) &&
          !/engineer|analyst|manager|tester|lead|resume|curriculum|professional summary|career summary|qualifications|experience|skills/i.test(
            line,
          ),
      );
  const skills = [
    'Salesforce',
    'Sales Cloud',
    'Service Cloud',
    'Experience Cloud',
    'Selenium',
    'Cypress',
    'Playwright',
    'WebdriverIO',
    'Cucumber',
    'Tosca',
    'Appium',
    'Postman',
    'REST APIs',
    'SOAP',
    'SOQL',
    'API Testing',
    'Migration Testing',
    'Regression Testing',
    'Exploratory Testing',
    'UAT',
    'JIRA',
    'Azure DevOps',
    'BrowserStack',
    'Data Loader',
    'SQL',
    'Java',
    'JavaScript',
    'TypeScript',
    'Python',
    'AWS',
    'Azure',
    'React',
    'Node.js',
  ].filter((skill) => readable.toLowerCase().includes(skill.toLowerCase()));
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
      /\b(?:Senior |Lead |Principal |Semi-Senior )?(?:Salesforce )?(?:Quality Assurance|Software Quality|Quality|QA|Test Automation|Automation|API|Test)(?: Engineer| Analyst| Tester| Lead| Manager| Architect)\b/i,
    )?.[0] ?? 'Candidate profile';
  const certifications = [
    'Salesforce Administrator',
    'Salesforce Associate',
    'AWS Cloud Practitioner',
    'ISTQB Certified Tester',
  ].filter((certification) =>
    readable.toLowerCase().includes(certification.toLowerCase()),
  );
  const roleText = `${title} ${readable}`.toLowerCase();
  const bestFitTitles = [
    skills.includes('Salesforce') &&
    /quality|qa|test|selenium|playwright|regression/.test(roleText)
      ? 'Senior Salesforce QA Engineer'
      : null,
    /selenium|playwright|webdriverio|cypress|cucumber|tosca/.test(roleText)
      ? 'QA Automation Engineer'
      : null,
    /postman|rest api|soap|api testing/.test(roleText)
      ? 'API Test Engineer'
      : null,
    /lead|mentor|guiding|managed|supervis/.test(roleText)
      ? 'Quality Engineering Lead'
      : null,
    skills.includes('Salesforce') ? 'Salesforce Test Engineer' : null,
    title === 'Candidate profile' ? 'Quality Assurance Engineer' : title,
  ].filter((role): role is string => Boolean(role));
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
    best_fit_titles: [...new Set(bestFitTitles)].slice(0, 5),
    evidence,
    resume_text: readable,
    analysis_mode: 'local',
  };
}

export async function analyzeResume(file: File): Promise<CandidateProfile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const readable = await localResumeText(file, bytes);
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
            'Extract a reusable candidate profile using only demonstrated resume evidence. Never infer protected traits, penalize gaps, or invent experience. Best-fit titles must be supported by evidence.',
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
    return {
      ...result,
      resume_text: readable,
      analysis_mode: 'openai',
    } as CandidateProfile;
  } catch {
    return fallbackProfile(file, readable);
  }
}

export async function scoreCandidateForJob(
  candidate: unknown,
  jobDescription: string,
): Promise<CandidateScore> {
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
            'Score this candidate only against this specific job. First verify that the resume shows the JD role family as a primary responsibility. For a testing JD, development work, unit testing, or a few QA keywords do not make a tester; require repeated hands-on test planning, execution, automation, defect, validation, or release-quality evidence. Reward demonstrated responsibility evidence more than listed keywords. Use only job-related evidence. Never infer protected traits, penalize employment gaps, or make a hiring decision. Component scores must sum to the overall score and never exceed their maxima.',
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
          'gpt-5.4-mini:pdf-text-v4-calibrated-role-gated',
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
    const jobSkills = [
      'Salesforce',
      'Sales Cloud',
      'Service Cloud',
      'Experience Cloud',
      'Selenium',
      'Cypress',
      'Playwright',
      'Postman',
      'SOQL',
      'API Testing',
      'Migration Testing',
      'JIRA',
      'SQL',
      'Java',
      'JavaScript',
      'TypeScript',
      'Python',
      'AWS',
      'Azure',
      'React',
      'Node.js',
    ].filter((skill) => jd.includes(skill.toLowerCase()));
    const evidence = [
      ...(profile.evidence ?? []),
      ...(profile.projects ?? []),
    ].filter((item, index, items) => items.indexOf(item) === index);
    const relevantEvidence = evidence.filter((item) => {
      const normalized = item.toLowerCase();
      return (
        matched.some((skill) => normalized.includes(skill.toLowerCase())) ||
        /quality|\bqa\b|test|automation|uat|regression|salesforce|api|agile|scrum|defect/.test(
          normalized,
        )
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
        'deterministic-fallback-v6:pdf-text-v4-calibrated-role-gated',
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
        'evidence-calibrated:pdf-text-v4-calibrated-role-gated',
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
    model_used: 'evidence-calibrated:pdf-text-v4-calibrated-role-gated',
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
  if (alignment.eligible || alignment.family === 'other') return score;
  const cap = 59;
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
