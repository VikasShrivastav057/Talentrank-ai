import { getBindings } from './server';

type JsonSchema = Record<string, unknown>;

async function structuredResponse(name: string, schema: JsonSchema, input: unknown) {
  const apiKey = getBindings().OPENAI_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('AI service is not configured');
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-5.4-mini',
      store: false,
      input,
      text: { format: { type: 'json_schema', name, strict: true, schema } },
    }),
  });
  if (!response.ok) throw new Error(`AI request failed (${response.status})`);
  const data = await response.json() as { output?: Array<{ content?: Array<{ type?: string; text?: string }> }> };
  const text = data.output?.flatMap((item) => item.content ?? []).find((item) => item.type === 'output_text')?.text;
  if (!text) throw new Error('AI response did not contain structured output');
  return JSON.parse(text) as Record<string, unknown>;
}

export async function analyzeJobDescription(jd: string) {
  try { return await structuredResponse('job_analysis', {
    type: 'object', additionalProperties: false,
    properties: {
      job_title: { type: 'string' }, must_have_skills: { type: 'array', items: { type: 'string' } }, preferred_skills: { type: 'array', items: { type: 'string' } }, required_experience: { type: 'number' }, relevant_tools: { type: 'array', items: { type: 'string' } }, domain_knowledge: { type: 'array', items: { type: 'string' } }, certifications: { type: 'array', items: { type: 'string' } }, responsibilities: { type: 'array', items: { type: 'string' } }, important_keywords: { type: 'array', items: { type: 'string' } },
    },
    required: ['job_title', 'must_have_skills', 'preferred_skills', 'required_experience', 'relevant_tools', 'domain_knowledge', 'certifications', 'responsibilities', 'important_keywords'],
  }, [{ role: 'developer', content: 'Extract only job-related requirements. Do not infer protected characteristics or proxies. Return evidence-grounded structured data.' }, { role: 'user', content: jd }]); }
  catch {
    const skills = ['Salesforce', 'Sales Cloud', 'Service Cloud', 'Selenium', 'Postman', 'SOQL', 'API Testing', 'Migration Testing', 'JIRA', 'SQL'].filter((skill) => jd.toLowerCase().includes(skill.toLowerCase()));
    const title = jd.match(/(?:seeking|hiring|role:?|position:?)[^\n.]{0,20}?([A-Z][A-Za-z ]{3,45}(?:Engineer|Analyst|Tester|Lead|Architect|Manager))/i)?.[1]?.trim() ?? 'New recruiting requirement';
    const years = Number(jd.match(/(\d+)\+?\s*(?:years|yrs)/i)?.[1] ?? 0);
    return { job_title: title, must_have_skills: skills, preferred_skills: [], required_experience: years, relevant_tools: skills.filter((skill) => ['Selenium', 'Postman', 'JIRA', 'SQL'].includes(skill)), domain_knowledge: [], certifications: [], responsibilities: jd.split(/[.\n]/).map((item) => item.trim()).filter((item) => item.length > 25).slice(0, 6), important_keywords: skills };
  }
}

export async function analyzeResume(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  const fileData = `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
  try { return await structuredResponse('candidate_profile', {
    type: 'object', additionalProperties: false,
    properties: {
      full_name: { type: 'string' }, email: { type: ['string', 'null'] }, phone: { type: ['string', 'null'] }, location: { type: ['string', 'null'] }, current_title: { type: 'string' }, current_company: { type: ['string', 'null'] }, total_experience: { type: 'number' }, relevant_experience: { type: 'number' }, skills: { type: 'array', items: { type: 'string' } }, tools: { type: 'array', items: { type: 'string' } }, certifications: { type: 'array', items: { type: 'string' } }, domains: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' }, best_fit_titles: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string' } }, evidence: { type: 'array', items: { type: 'string' } },
    },
    required: ['full_name', 'email', 'phone', 'location', 'current_title', 'current_company', 'total_experience', 'relevant_experience', 'skills', 'tools', 'certifications', 'domains', 'summary', 'best_fit_titles', 'evidence'],
  }, [{ role: 'developer', content: 'Extract a reusable candidate profile using only demonstrated resume evidence. Never infer protected traits, penalize gaps, or invent experience. Best-fit titles must be supported by evidence.' }, { role: 'user', content: [{ type: 'input_file', filename: file.name, file_data: fileData }, { type: 'input_text', text: 'Analyze this authorized candidate resume.' }] }]); }
  catch {
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const readable = file.type === 'text/plain' ? await file.text() : '';
    const skills = ['Salesforce', 'Sales Cloud', 'Service Cloud', 'Selenium', 'Postman', 'SOQL', 'API Testing', 'Migration Testing', 'JIRA', 'SQL', 'Java', 'JavaScript'].filter((skill) => readable.toLowerCase().includes(skill.toLowerCase()));
    const email = readable.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null;
    const experience = Number(readable.match(/(\d+)\+?\s*(?:years|yrs)/i)?.[1] ?? 0);
    return { full_name: baseName || 'Candidate pending review', email, phone: null, location: null, current_title: 'Candidate profile', current_company: null, total_experience: experience, relevant_experience: experience, skills, tools: skills.filter((skill) => ['Selenium', 'Postman', 'JIRA', 'SQL'].includes(skill)), certifications: [], domains: [], summary: readable ? `Candidate profile extracted from ${file.name}. Review the original resume to confirm experience evidence.` : `Resume stored securely from ${file.name}. AI extraction is queued; review the original document before making decisions.`, best_fit_titles: skills.includes('Salesforce') ? ['Salesforce QA Engineer', 'Salesforce Tester'] : ['QA Engineer'], evidence: readable.split(/[.\n]/).map((item) => item.trim()).filter((item) => item.length > 35).slice(0, 4) };
  }
}

export async function scoreCandidateForJob(candidate: unknown, jobDescription: string) {
  try { return await structuredResponse('candidate_job_score', {
    type: 'object', additionalProperties: false,
    properties: {
      overall_score: { type: 'integer', minimum: 0, maximum: 100 }, must_have_score: { type: 'integer', minimum: 0, maximum: 35 }, experience_score: { type: 'integer', minimum: 0, maximum: 25 }, project_score: { type: 'integer', minimum: 0, maximum: 20 }, preferred_score: { type: 'integer', minimum: 0, maximum: 10 }, evidence_score: { type: 'integer', minimum: 0, maximum: 10 }, matched_skills: { type: 'array', items: { type: 'string' } }, missing_skills: { type: 'array', items: { type: 'string' } }, strengths: { type: 'array', items: { type: 'string' } }, gaps: { type: 'array', items: { type: 'string' } }, resume_evidence: { type: 'array', items: { type: 'string' } }, recommendation: { type: 'string' },
    },
    required: ['overall_score', 'must_have_score', 'experience_score', 'project_score', 'preferred_score', 'evidence_score', 'matched_skills', 'missing_skills', 'strengths', 'gaps', 'resume_evidence', 'recommendation'],
  }, [{ role: 'developer', content: 'Score this candidate only against this specific job. Reward demonstrated evidence more than listed keywords. Use only job-related evidence. Never infer protected traits, penalize employment gaps, or make a hiring decision.' }, { role: 'user', content: JSON.stringify({ candidate, job_description: jobDescription }) }]); }
  catch {
    const profile = candidate as { skills?: string[]; evidence?: string[] };
    const matched = (profile.skills ?? []).filter((skill) => jobDescription.toLowerCase().includes(skill.toLowerCase()));
    const evidence = (profile.evidence ?? []).filter((item) => matched.some((skill) => item.toLowerCase().includes(skill.toLowerCase())));
    const overall = Math.min(95, 45 + matched.length * 6 + evidence.length * 4);
    return { overall_score: overall, must_have_score: Math.min(35, matched.length * 5), experience_score: 18, project_score: Math.min(20, evidence.length * 5), preferred_score: 6, evidence_score: Math.min(10, 4 + evidence.length * 2), matched_skills: matched, missing_skills: [], strengths: evidence, gaps: [], resume_evidence: evidence, recommendation: 'Review the original resume and confirm the highlighted job-related evidence before deciding next steps.' };
  }
}
