import type { StructuredJobAnalysis } from './job-intelligence';
import type { CandidateProfile, CandidateScore } from './recruiting';

export const RECRUITER_NOTES_VERSION = 'ai-why-check-v2';

export type EvidenceLevel =
  | 'Direct hands-on'
  | 'Supporting / indirect'
  | 'Skills-section only'
  | 'No evidence';

export type RecruiterNoteRequirement = {
  requirement: string;
  importance: string;
  status: 'Strong Match' | 'Partial Match' | 'Not Clearly Demonstrated';
  evidence: string;
  responsibilityLevel: string;
  matchLevel:
    | 'Excellent Match'
    | 'Strong Match'
    | 'Partial Match'
    | 'Weak Match'
    | 'No Evidence';
  evidenceLevel: EvidenceLevel;
  explanation: string;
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
  fitLabel:
    | 'Strong Fit'
    | 'Good Fit'
    | 'Moderate Fit'
    | 'Weak Fit'
    | 'Not Recommended';
  overallSummary: string[];
  topMatchReasons: Array<{
    requirement: string;
    evidence: string;
    whyItMatters: string;
    evidenceLevel: EvidenceLevel;
  }>;
  mustHaveAnalysis: Array<{
    requirement: string;
    status: 'Meets' | 'Partially Meets' | 'Does Not Meet';
    evidence: string;
    explanation: string;
  }>;
  niceToHaveAnalysis: Array<{
    skill: string;
    evidence: string;
    valueToRole: string;
  }>;
  directExperienceAnalysis: Array<{
    label: EvidenceLevel;
    count: number;
    explanation: string;
  }>;
  recentExperienceAnalysis: string[];
  domainAnalysis: Array<{
    domain: string;
    estimatedYears: number | null;
    explanation: string;
  }>;
  leadershipAnalysis: string;
  relevantProjects: Array<{
    company: string;
    role: string;
    dates: string;
    relevantWork: string[];
    whyThisMatters: string;
  }>;
  transferableSkills: string[];
  strengths: string[];
  weaknesses: string[];
  submissionJustification: string | null;
  nonSubmissionReason: string | null;
  recruiterRecommendation:
    | 'Submit Immediately'
    | 'Strong Candidate – Screen First'
    | 'Potential Candidate – Clarify Gaps'
    | 'Keep as Backup'
    | 'Do Not Submit';
  confidence: 'High' | 'Medium' | 'Low';
  confidenceExplanation: string;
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

function evidenceLevel(evidence: string): EvidenceLevel {
  if (!evidence || /not clearly demonstrated/i.test(evidence))
    return 'No evidence';
  if (
    /\b(?:architected|designed|defined|established|governed|owned|led|developed|implemented|built|created|configured|administered|managed)\b/i.test(
      evidence,
    )
  )
    return 'Direct hands-on';
  if (/\b(?:supported|assisted|participated|worked with|exposure)\b/i.test(evidence))
    return 'Supporting / indirect';
  return evidence.split(/\s+/).length <= 8
    ? 'Skills-section only'
    : 'Supporting / indirect';
}

function detailedMatchLevel(
  status: string,
  evidence: string,
): RecruiterNoteRequirement['matchLevel'] {
  if (status === 'strong_match')
    return evidenceLevel(evidence) === 'Direct hands-on'
      ? 'Excellent Match'
      : 'Strong Match';
  if (status === 'partial_match') return 'Partial Match';
  return evidence ? 'Weak Match' : 'No Evidence';
}

function fitLabel(score: CandidateScore): RecruiterNotes['fitLabel'] {
  if (
    ['NOT_RECOMMENDED', 'ADJACENT'].includes(score.candidate_category ?? '') ||
    score.overall_score < 50
  )
    return 'Not Recommended';
  if (score.overall_score >= 90) return 'Strong Fit';
  if (score.overall_score >= 80) return 'Good Fit';
  if (score.overall_score >= 65) return 'Moderate Fit';
  return 'Weak Fit';
}

function recruiterRecommendation(
  score: CandidateScore,
): RecruiterNotes['recruiterRecommendation'] {
  if (score.candidate_category === 'EXCELLENT' && score.overall_score >= 90)
    return 'Submit Immediately';
  if (['EXCELLENT', 'STRONG'].includes(score.candidate_category ?? ''))
    return 'Strong Candidate – Screen First';
  if (['GOOD', 'POTENTIAL'].includes(score.candidate_category ?? ''))
    return 'Potential Candidate – Clarify Gaps';
  if (score.candidate_category === 'ADJACENT') return 'Keep as Backup';
  return 'Do Not Submit';
}

function overlapRequirement(requirement: string, content: string) {
  const terms = requirement
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((term) => term.length >= 4);
  const normalized = content.toLowerCase();
  return terms.some((term) => normalized.includes(term));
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
    matchLevel: detailedMatchLevel(item.status, item.evidence?.trim() ?? ''),
    evidenceLevel: evidenceLevel(item.evidence?.trim() ?? ''),
    explanation:
      item.status === 'strong_match'
        ? `The resume provides ${evidenceLevel(item.evidence?.trim() ?? '').toLowerCase()} evidence that supports this ${item.importance} requirement.`
        : item.status === 'partial_match'
          ? `Related experience is present, but the resume does not prove the full depth or ownership expected for this ${item.importance} requirement.`
          : `No clear evidence found in resume for this ${item.importance} requirement.`,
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
    ...missing.slice(0, 4).map((item) => questionFor(item.requirement, false)),
    ...partial.slice(0, 2).map((item) => questionFor(item.requirement, false)),
    ...matched.slice(0, 2).map((item) => questionFor(item.requirement, true)),
    `Which responsibilities in the ${job.job_title} job description are closest to your most recent work, and which would require the most ramp-up?`,
  ]).slice(0, 8);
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

  const currentFit = fitLabel(score);
  const topMatchReasons = requirementAnalysis
    .filter((item) => item.status !== 'Not Clearly Demonstrated')
    .slice(0, 10)
    .map((item) => ({
      requirement: item.requirement,
      evidence: item.evidence,
      whyItMatters: `${item.requirement} is a ${item.importance} requirement for the ${job.job_title} role, so demonstrated responsibility carries more weight than a keyword-only mention.`,
      evidenceLevel: item.evidenceLevel,
    }));
  const mustHaveAnalysis = requirementAnalysis
    .filter((item) => item.importance === 'critical')
    .map((item) => ({
      requirement: item.requirement,
      status: (item.status === 'Strong Match'
        ? 'Meets'
        : item.status === 'Partial Match'
          ? 'Partially Meets'
          : 'Does Not Meet') as 'Meets' | 'Partially Meets' | 'Does Not Meet',
      evidence: item.evidence,
      explanation: item.explanation,
    }));
  const niceToHaveAnalysis = requirementAnalysis
    .filter((item) => item.importance === 'optional')
    .map((item) => ({
      skill: item.requirement,
      evidence: item.evidence,
      valueToRole:
        item.status === 'Not Clearly Demonstrated'
          ? 'This is preferred rather than mandatory and should not independently disqualify the candidate.'
          : `This evidence adds useful breadth for the ${job.job_title} role without replacing the critical requirements.`,
    }));
  const evidenceCounts = requirementAnalysis.reduce(
    (counts, item) => {
      counts[item.evidenceLevel] += 1;
      return counts;
    },
    {
      'Direct hands-on': 0,
      'Supporting / indirect': 0,
      'Skills-section only': 0,
      'No evidence': 0,
    } as Record<EvidenceLevel, number>,
  );
  const directExperienceAnalysis = (
    Object.entries(evidenceCounts) as Array<[EvidenceLevel, number]>
  ).map(([label, count]) => ({
    label,
    count,
    explanation:
      label === 'Direct hands-on'
        ? 'Project or responsibility evidence uses ownership and delivery language.'
        : label === 'Supporting / indirect'
          ? 'Related work is described, but personal ownership or depth is not fully clear.'
          : label === 'Skills-section only'
            ? 'The technology appears without enough project responsibility evidence.'
            : 'No clear evidence found in resume.',
  }));
  const classification = profile.career_classification;
  const employmentHistory = classification?.employmentHistory ?? [];
  const recentExperienceAnalysis = employmentHistory.length
    ? employmentHistory.slice(0, 3).map((role, index) => {
        const work = unique([
          ...role.architecture,
          ...role.leadership,
          ...role.handsOn,
          ...role.responsibilities,
        ]).slice(0, 2);
        return `${index === 0 ? 'Most recent documented role' : `Earlier documented role ${index + 1}`}: ${role.title || 'Role not clearly identified'} at ${role.company || 'company not clearly identified'} (${role.dates || 'dates unclear'}). ${work.length ? work.join(' ') : 'The extracted resume does not provide enough responsibility detail to measure recency relevance.'}`;
      })
    : [
        'The extracted resume does not contain sufficiently structured employment dates to separate the last 2 years, last 5 years, and older experience reliably.',
      ];
  const domainAnalysis = (classification?.domainExperience ?? [])
    .slice(0, 6)
    .map((item) => ({
      domain: item.domain,
      estimatedYears: item.estimatedYears || null,
      explanation: `The estimate is based on responsibility evidence across the resume, not the employer name alone.${classification?.industries?.length ? ` Identified industry context includes ${classification.industries.slice(0, 3).join(', ')}.` : ''}`,
    }));
  const leadershipAnalysis = classification
    ? `${profile.full_name} is classified as ${classification.roleType.replace(/-/g, ' ')} with architecture ownership level ${classification.architectureOwnershipLevel}/5 and ${classification.leadershipLevel.replace(/-/g, ' ')} leadership scope. ${classification.architectureOwnershipLevel >= 4 ? 'Repeated design, governance, or cross-system ownership supports architect-level responsibility.' : classification.architectureOwnershipLevel >= 3 ? 'The resume supports technical leadership, but enterprise architecture ownership should still be confirmed.' : 'The resume supports hands-on delivery more strongly than architecture or organizational leadership.'}`
    : 'Architecture and leadership level could not be determined reliably from the extracted resume evidence.';
  const relevantProjects = employmentHistory.slice(0, 4).map((role) => {
    const relevantWork = unique([
      ...role.architecture,
      ...role.leadership,
      ...role.handsOn,
      ...role.responsibilities,
    ]).slice(0, 5);
    const roleText = `${role.title} ${role.technologies.join(' ')} ${relevantWork.join(' ')}`;
    const linkedRequirements = requirementAnalysis
      .filter((item) => overlapRequirement(item.requirement, roleText))
      .map((item) => item.requirement)
      .slice(0, 3);
    return {
      company: role.company || 'Company not clearly identified',
      role: role.title || 'Role not clearly identified',
      dates: role.dates || 'Dates unclear',
      relevantWork: relevantWork.length
        ? relevantWork
        : ['No detailed responsibility evidence was extracted for this role.'],
      whyThisMatters: linkedRequirements.length
        ? `This role contains evidence related to ${linkedRequirements.join(', ')} for the current JD.`
        : `This role provides career context, but direct alignment to the ${job.job_title} requirements should be confirmed.`,
    };
  });
  const transferableSkills = partial.slice(0, 5).map(
    (item) =>
      `${item.requirement}: ${item.evidence} This is related evidence, but the recruiter should confirm how directly it transfers to the JD requirement.`,
  );
  const strengths = unique([
    ...topMatchReasons.map(
      (item) => `${item.requirement} — ${item.evidence}`,
    ),
    ...score.strengths,
  ]).slice(0, 5);
  const weaknesses = unique([
    ...gaps.map((gap) => `${gap.requirement} — ${gap.explanation}`),
    ...risks,
  ]).slice(0, 5);
  const overallSummary = unique([
    `${profile.full_name} is assessed as ${currentFit} for the ${job.job_title} position with a ${score.overall_score}/100 job-specific match score.`,
    aligned
      ? `The strongest resume-supported alignment is in ${strongestMatches.slice(0, 4).join(', ') || 'the documented core responsibilities'}.`
      : `The resume shows transferable overlap, but it does not demonstrate sustained ownership of the job's primary professional function.`,
    topMatchReasons[0]
      ? `The clearest evidence is ${topMatchReasons[0].evidence}`
      : 'No clear evidence found in resume for the most important JD requirement.',
    `Critical-requirement coverage is ${score.critical_requirement_match ?? 0}% and responsibility alignment is ${score.responsibility_match ?? 0}%.`,
    gaps[0]
      ? `The main area to validate is ${gaps[0].requirement}: ${gaps[0].explanation}`
      : 'No material critical gap was identified in the extracted evidence.',
    `The recommendation is based only on the stored resume and this job description; protected or personal characteristics are not used.`,
  ]).slice(0, 8);
  const recommendationResult = recruiterRecommendation(score);
  const submit = ['Strong Fit', 'Good Fit'].includes(currentFit);
  const submissionJustification = submit
    ? `I would recommend ${recommendationResult === 'Submit Immediately' ? 'submitting' : 'screening and then submitting'} ${profile.full_name} for the ${job.job_title} position. The resume provides job-specific evidence for ${strongestMatches.slice(0, 4).join(', ') || 'the core responsibilities'}, with ${score.critical_requirement_match ?? 0}% critical-requirement coverage. ${gaps[0] ? `The recruiter should confirm ${gaps[0].requirement}, but this gap should be weighed against the stronger direct evidence.` : 'No material critical gap was identified in the extracted evidence.'}`
    : null;
  const nonSubmissionReason = submit
    ? null
    : `I would not submit ${profile.full_name} immediately for the ${job.job_title} position. ${score.potential_gap || 'The resume does not provide enough direct evidence for the role’s primary responsibilities.'} ${strongestMatches.length ? `There is transferable overlap in ${strongestMatches.slice(0, 3).join(', ')}, but it does not yet resolve the central evidence gaps.` : 'No substantial job-specific requirement alignment is clearly demonstrated.'}`;
  const directCount = evidenceCounts['Direct hands-on'];
  const confidence: RecruiterNotes['confidence'] =
    profile.resume_parse?.status === 'INCOMPLETE' || requirements.length < 3
      ? 'Low'
      : directCount >= Math.max(2, Math.ceil(requirements.length / 2))
        ? 'High'
        : 'Medium';
  const confidenceExplanation =
    confidence === 'High'
      ? 'The resume contains detailed responsibility or project evidence for several major JD requirements.'
      : confidence === 'Medium'
        ? 'Relevant evidence exists, but some responsibilities, dates, or ownership levels remain unclear.'
        : 'The resume contains limited structured project evidence, so recruiter validation is essential.';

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
    fitLabel: currentFit,
    overallSummary,
    topMatchReasons,
    mustHaveAnalysis,
    niceToHaveAnalysis,
    directExperienceAnalysis,
    recentExperienceAnalysis,
    domainAnalysis,
    leadershipAnalysis,
    relevantProjects,
    transferableSkills,
    strengths,
    weaknesses,
    submissionJustification,
    nonSubmissionReason,
    recruiterRecommendation: recommendationResult,
    confidence,
    confidenceExplanation,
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
