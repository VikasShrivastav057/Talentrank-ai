import type { StructuredJobAnalysis } from './job-intelligence';
import type { CandidateProfile, CandidateScore } from './recruiting';

export const RECRUITER_NOTES_VERSION = 'evidence-notes-v2';

export type RecruiterNoteRequirement = {
  requirement: string;
  importance: string;
  status: 'Strong Match' | 'Partial Match' | 'Not Clearly Demonstrated';
  evidence: string;
  responsibilityLevel: string;
};

export type RecruiterNoteGap = {
  requirement: string;
  severity: 'Critical Gap' | 'Moderate Gap' | 'Minor Gap';
  explanation: string;
};

export type RecruiterNotes = {
  version: string;
  jobTitle: string;
  candidateName: string;
  preview: string;
  whyFit: string[];
  strongestMatches: string[];
  relevantEvidence: Array<{ requirement: string; evidence: string }>;
  requirementAnalysis: RecruiterNoteRequirement[];
  gaps: RecruiterNoteGap[];
  risks: string[];
  recommendation:
    | 'Highly Recommended'
    | 'Recommended'
    | 'Worth Screening'
    | 'Borderline'
    | 'Not Recommended';
  screeningQuestions: string[];
  scoreExplanation: string;
  scoreDrivers: string[];
  experienceSummary: string;
};

function unique(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function responsibilityLevel(evidence: string) {
  const levels: Array<[RegExp, string]> = [
    [/\b(?:led|owned|governed|directed|established)\b/i, 'Led / owned'],
    [/\b(?:architected|designed|defined)\b/i, 'Architected / designed'],
    [/\b(?:developed|implemented|built|created)\b/i, 'Developed / implemented'],
    [/\b(?:configured|administered|managed)\b/i, 'Configured / managed'],
    [/\b(?:supported|assisted|participated)\b/i, 'Supported'],
  ];
  return levels.find(([pattern]) => pattern.test(evidence))?.[1] ?? 'Demonstrated';
}

function recommendation(score: CandidateScore): RecruiterNotes['recommendation'] {
  if (score.candidate_category === 'EXCELLENT' && score.overall_score >= 90)
    return 'Highly Recommended';
  if (score.candidate_category === 'STRONG') return 'Recommended';
  if (score.candidate_category === 'GOOD') return 'Worth Screening';
  if (score.candidate_category === 'POTENTIAL') return 'Borderline';
  return 'Not Recommended';
}

function statusLabel(status: string): RecruiterNoteRequirement['status'] {
  if (status === 'strong_match') return 'Strong Match';
  if (status === 'partial_match') return 'Partial Match';
  return 'Not Clearly Demonstrated';
}

function questionFor(requirement: string, matched: boolean) {
  return matched
    ? `Walk me through a recent example where you personally used ${requirement}. What did you own, what decisions did you make, and what was the result?`
    : `The resume does not clearly demonstrate ${requirement}. What direct experience do you have with it, and what was your personal responsibility?`;
}

export function buildRecruiterNotes(
  profile: CandidateProfile,
  job: StructuredJobAnalysis,
  score: CandidateScore,
): RecruiterNotes {
  const requirements = score.requirement_results ?? [];
  const requirementAnalysis = requirements.map((item) => ({
    requirement: item.requirement,
    importance: item.importance,
    status: statusLabel(item.status),
    evidence: item.evidence?.trim() || 'Not clearly demonstrated in the resume.',
    responsibilityLevel: item.evidence
      ? responsibilityLevel(item.evidence)
      : 'Not demonstrated',
  }));
  const matched = requirementAnalysis.filter(
    (item) => item.status === 'Strong Match',
  );
  const partial = requirementAnalysis.filter(
    (item) => item.status === 'Partial Match',
  );
  const missing = requirementAnalysis.filter(
    (item) => item.status === 'Not Clearly Demonstrated',
  );
  const strongestMatches = unique([
    ...matched.map((item) => item.requirement),
    ...score.matched_skills,
  ]).slice(0, 6);
  const evidence = unique([
    ...matched.map((item) => item.evidence),
    ...score.resume_evidence,
  ]).slice(0, 6);
  const aligned = ['EXCELLENT', 'STRONG', 'GOOD'].includes(
    score.candidate_category ?? '',
  );
  const firstMatches = strongestMatches.slice(0, 3).join(', ');
  const matchDescription = score.match_level?.toLowerCase() ?? 'job match';
  const matchArticle = /^[aeiou]/i.test(matchDescription) ? 'an' : 'a';
  const functionSentence = score.professional_function_match != null
    ? `The professional-function alignment is ${score.professional_function_match}%, so platform or keyword overlap is not being used as a substitute for the candidate's actual career function.`
    : '';
  const whyFit = aligned
    ? [
        `${profile.full_name} is ${matchArticle} ${matchDescription} for the ${job.job_title} position because the resume provides direct evidence for ${firstMatches || 'the role’s core responsibilities'}.`,
        matched.length
          ? `${matched.slice(0, 3).map((item) => `${item.requirement} (${item.responsibilityLevel.toLowerCase()})`).join(', ')} align with requirements taken directly from this job description.`
          : 'The stored score is supported by the resume evidence shown below; any requirement without evidence is explicitly marked for validation.',
        functionSentence,
      ].filter(Boolean)
    : [
        `${profile.full_name} is not a strong functional match for the ${job.job_title} position. ${score.potential_gap || 'The resume does not provide enough evidence for the job’s primary responsibilities.'}`,
        strongestMatches.length
          ? `The resume does show transferable overlap in ${firstMatches}, but that overlap does not replace sustained experience in the required professional function.`
          : 'No substantial job-specific requirement alignment is clearly demonstrated in the stored resume evidence.',
        functionSentence,
      ].filter(Boolean);
  const gaps: RecruiterNoteGap[] = [
    ...partial.map((item) => ({
      requirement: item.requirement,
      severity: (item.importance === 'optional'
        ? 'Minor Gap'
        : 'Moderate Gap') as RecruiterNoteGap['severity'],
      explanation: `${item.requirement} has related or transferable resume evidence, but the exact depth required by the job should be validated.`,
    })),
    ...missing.map((item) => ({
      requirement: item.requirement,
      severity: (item.importance === 'critical'
        ? 'Critical Gap'
        : item.importance === 'important'
          ? 'Moderate Gap'
          : 'Minor Gap') as RecruiterNoteGap['severity'],
      explanation:
        item.importance === 'optional'
          ? `${item.requirement} is not directly demonstrated. It is an optional requirement, so this should be validated without treating it as an automatic rejection reason.`
          : `${item.requirement} is not clearly demonstrated in the resume and should be validated during screening.`,
    })),
  ];
  const risks = unique([
    ...gaps.slice(0, 3).map((gap) => `${gap.severity}: ${gap.explanation}`),
    ...(score.candidate_category === 'ADJACENT' ||
    score.candidate_category === 'NOT_RECOMMENDED'
      ? [score.potential_gap || 'Primary professional-function mismatch.']
      : []),
    ...(job.role_type === 'architect' &&
    (profile.career_classification?.architectureOwnershipLevel ?? 0) < 4
      ? [
          'Architecture ownership risk: repeated cross-system design ownership is not clearly demonstrated at the level required by this job.',
        ]
      : []),
  ]);
  const screeningQuestions = unique([
    ...missing.slice(0, 3).map((item) => questionFor(item.requirement, false)),
    ...matched.slice(0, 2).map((item) => questionFor(item.requirement, true)),
    `Which responsibilities in the ${job.job_title} job description are closest to your most recent work, and which would require the most ramp-up?`,
  ]).slice(0, 5);
  const scoreDrivers = unique([
    score.professional_function_match != null
      ? `${score.professional_function_match}% professional-function alignment`
      : '',
    score.critical_requirement_match != null
      ? `${score.critical_requirement_match}% critical-requirement coverage`
      : '',
    score.responsibility_match != null
      ? `${score.responsibility_match}% responsibility alignment`
      : '',
    score.technical_match != null
      ? `${score.technical_match}% technical alignment`
      : '',
    strongestMatches.length
      ? `Direct evidence for ${strongestMatches.slice(0, 4).join(', ')}`
      : '',
    gaps.length
      ? `${gaps.length} requirement${gaps.length === 1 ? '' : 's'} not clearly demonstrated`
      : 'No material requirement gap found in the extracted evidence',
  ]).slice(0, 6);
  const experienceSummary = profile.total_experience > 0
    ? `The resume indicates approximately ${profile.total_experience} years of total experience${profile.relevant_experience > 0 ? ` and approximately ${profile.relevant_experience} years identified as relevant experience` : ''}. Exact duration and recency should be confirmed where dates are unclear.`
    : 'Reliable total and relevant experience duration could not be calculated from the resume and should be confirmed during screening.';
  const preview = aligned
    ? `${profile.full_name} aligns with this ${job.job_title} role through ${firstMatches || 'job-specific resume evidence'}. ${gaps[0] ? gaps[0].explanation : 'No material requirement gap was found in the extracted evidence.'}`
    : `${profile.full_name} has some transferable overlap, but the resume does not show a strong primary-function match for this ${job.job_title} role. ${score.potential_gap || ''}`.trim();

  return {
    version: RECRUITER_NOTES_VERSION,
    jobTitle: job.job_title,
    candidateName: profile.full_name,
    preview,
    whyFit,
    strongestMatches,
    relevantEvidence: evidence.map((item, index) => ({
      requirement: matched[index]?.requirement ?? 'Resume evidence',
      evidence: item,
    })),
    requirementAnalysis,
    gaps,
    risks,
    recommendation: recommendation(score),
    screeningQuestions,
    scoreExplanation: `The ${score.overall_score}/100 AI match score comes from the stored structured scoring model for this candidate and this job. The recruiter notes explain that score and do not recalculate or override it.`,
    scoreDrivers,
    experienceSummary,
  };
}

export function recruiterNotesToText(notes: RecruiterNotes, score: number) {
  const section = (title: string, values: string[]) =>
    values.length ? `\n\n${title}\n${values.map((value) => `- ${value}`).join('\n')}` : '';
  return [
    `AI Recruiter Notes: ${notes.candidateName} for ${notes.jobTitle}`,
    `AI Match: ${score}/100`,
    `Recommendation: ${notes.recommendation}`,
    `\nWhy This Candidate Fits\n${notes.whyFit.join(' ')}`,
    section('Strongest Matching Areas', notes.strongestMatches),
    section(
      'Relevant Resume Evidence',
      notes.relevantEvidence.map(
        (item) => `${item.requirement}: ${item.evidence}`,
      ),
    ),
    section(
      'Gaps / Areas to Validate',
      notes.gaps.map((item) => `${item.severity} — ${item.explanation}`),
    ),
    section('Potential Risks', notes.risks),
    `\n\nWhy the AI Score Is High\n${notes.scoreExplanation}`,
    section('Main Score Drivers', notes.scoreDrivers),
    section('Suggested Screening Questions', notes.screeningQuestions),
  ].join('');
}
