import type { CareerClassification } from './career-classifier';
import type { ResumeParseQuality } from './resume-quality';

export type CandidateProfile = {
  full_name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  linkedin_url?: string | null;
  current_title: string;
  current_company: string | null;
  total_experience: number;
  relevant_experience: number;
  skills: string[];
  tools: string[];
  certifications: string[];
  domains: string[];
  education?: string[];
  projects?: string[];
  previous_companies?: string[];
  summary: string;
  best_fit_titles: string[];
  evidence: string[];
  resume_text?: string;
  analysis_mode?: 'openai' | 'local';
  analysis_issue?: string;
  career_classification?: CareerClassification;
  resume_parse?: ResumeParseQuality;
};

export type CandidateScore = {
  overall_score: number;
  must_have_score: number;
  experience_score: number;
  project_score: number;
  preferred_score: number;
  evidence_score: number;
  matched_skills: string[];
  missing_skills: string[];
  strengths: string[];
  gaps: string[];
  resume_evidence: string[];
  recommendation: string;
  model_used?: string;
  domain_match_score?: number;
  match_level?: string;
  professional_function_match?: number;
  role_match?: number;
  critical_requirement_match?: number;
  responsibility_match?: number;
  functional_experience_match?: number;
  technical_match?: number;
  platform_match?: number;
  candidate_category?: string;
  professional_function?: string;
  professional_function_label?: string;
  explanation?: string;
  potential_gap?: string;
  detailed_breakdown?: {
    domain?: number;
    professionalFunction?: number;
    roleAlignment: number;
    critical: number;
    responsibilities: number;
    architectureRole?: number;
    functionalExperience?: number;
    technical: number;
    seniority: number;
    platform?: number;
    industryRegulatory: number;
  };
  requirement_results?: Array<{
    requirement: string;
    importance: string;
    status: string;
    evidence: string | null;
  }>;
};

export function safeJson<T>(value: unknown, fallback: T): T {
  try {
    return typeof value === 'string' ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function normalizeScore(score: CandidateScore): CandidateScore {
  const clamp = (value: unknown, max: number) =>
    Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
  const normalized = {
    ...score,
    must_have_score: clamp(score.must_have_score, 25),
    experience_score: clamp(score.experience_score, 15),
    project_score: clamp(score.project_score, 20),
    preferred_score: clamp(score.preferred_score, 15),
    evidence_score: clamp(score.evidence_score, 25),
  };
  normalized.overall_score = Math.min(
    100,
    normalized.must_have_score +
      normalized.experience_score +
      normalized.project_score +
      normalized.preferred_score +
      normalized.evidence_score,
  );
  return normalized;
}

export function recommendationLabel(score: number) {
  if (score >= 90) return 'Strong fit';
  if (score >= 80) return 'Good fit';
  if (score >= 70) return 'Possible fit';
  return 'Recruiter review required';
}
