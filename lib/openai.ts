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
  return structuredResponse('job_analysis', {
    type: 'object', additionalProperties: false,
    properties: {
      job_title: { type: 'string' }, must_have_skills: { type: 'array', items: { type: 'string' } }, preferred_skills: { type: 'array', items: { type: 'string' } }, required_experience: { type: 'number' }, relevant_tools: { type: 'array', items: { type: 'string' } }, domain_knowledge: { type: 'array', items: { type: 'string' } }, certifications: { type: 'array', items: { type: 'string' } }, responsibilities: { type: 'array', items: { type: 'string' } }, important_keywords: { type: 'array', items: { type: 'string' } },
    },
    required: ['job_title', 'must_have_skills', 'preferred_skills', 'required_experience', 'relevant_tools', 'domain_knowledge', 'certifications', 'responsibilities', 'important_keywords'],
  }, [{ role: 'developer', content: 'Extract only job-related requirements. Do not infer protected characteristics or proxies. Return evidence-grounded structured data.' }, { role: 'user', content: jd }]);
}

export async function analyzeResume(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  const fileData = `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
  return structuredResponse('candidate_profile', {
    type: 'object', additionalProperties: false,
    properties: {
      full_name: { type: 'string' }, email: { type: ['string', 'null'] }, phone: { type: ['string', 'null'] }, location: { type: ['string', 'null'] }, current_title: { type: 'string' }, current_company: { type: ['string', 'null'] }, total_experience: { type: 'number' }, relevant_experience: { type: 'number' }, skills: { type: 'array', items: { type: 'string' } }, tools: { type: 'array', items: { type: 'string' } }, certifications: { type: 'array', items: { type: 'string' } }, domains: { type: 'array', items: { type: 'string' } }, summary: { type: 'string' }, best_fit_titles: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string' } }, evidence: { type: 'array', items: { type: 'string' } },
    },
    required: ['full_name', 'email', 'phone', 'location', 'current_title', 'current_company', 'total_experience', 'relevant_experience', 'skills', 'tools', 'certifications', 'domains', 'summary', 'best_fit_titles', 'evidence'],
  }, [{ role: 'developer', content: 'Extract a reusable candidate profile using only demonstrated resume evidence. Never infer protected traits, penalize gaps, or invent experience. Best-fit titles must be supported by evidence.' }, { role: 'user', content: [{ type: 'input_file', filename: file.name, file_data: fileData }, { type: 'input_text', text: 'Analyze this authorized candidate resume.' }] }]);
}

export async function scoreCandidateForJob(candidate: unknown, jobDescription: string) {
  return structuredResponse('candidate_job_score', {
    type: 'object', additionalProperties: false,
    properties: {
      overall_score: { type: 'integer', minimum: 0, maximum: 100 }, must_have_score: { type: 'integer', minimum: 0, maximum: 35 }, experience_score: { type: 'integer', minimum: 0, maximum: 25 }, project_score: { type: 'integer', minimum: 0, maximum: 20 }, preferred_score: { type: 'integer', minimum: 0, maximum: 10 }, evidence_score: { type: 'integer', minimum: 0, maximum: 10 }, matched_skills: { type: 'array', items: { type: 'string' } }, missing_skills: { type: 'array', items: { type: 'string' } }, strengths: { type: 'array', items: { type: 'string' } }, gaps: { type: 'array', items: { type: 'string' } }, resume_evidence: { type: 'array', items: { type: 'string' } }, recommendation: { type: 'string' },
    },
    required: ['overall_score', 'must_have_score', 'experience_score', 'project_score', 'preferred_score', 'evidence_score', 'matched_skills', 'missing_skills', 'strengths', 'gaps', 'resume_evidence', 'recommendation'],
  }, [{ role: 'developer', content: 'Score this candidate only against this specific job. Reward demonstrated evidence more than listed keywords. Use only job-related evidence. Never infer protected traits, penalize employment gaps, or make a hiring decision.' }, { role: 'user', content: JSON.stringify({ candidate, job_description: jobDescription }) }]);
}
