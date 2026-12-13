type CandidateInsightInput = {
  title: string;
  resumeText: string;
  skills: string[];
  matched: string[];
  missing: string[];
  strengths: string[];
  evidence: string[];
  relevantExperience: number;
  evidenceScore: number;
  resumeReady?: boolean;
};

export type RoleAlignment = {
  eligible: boolean;
  score: number;
  family: 'testing' | 'development' | 'other';
  reason: string;
};

export type ScreeningQuestion = {
  question: string;
  answerGuide: string;
  focus: string;
};

export type ResumeRedFlag = {
  label: string;
  detail: string;
  severity: 'verify' | 'watch';
  verifyWith: string;
};

const testingTitle = /\b(?:qa|quality assurance|quality engineer|test(?:er| engineer| analyst| lead| manager)|sdet)\b/i;
const developmentTitle = /\b(?:software|application|salesforce|web|full[ -]?stack|front[ -]?end|back[ -]?end) developer\b|\bsoftware engineer\b/i;
const testingResponsibility = /\b(?:test plan|test strateg|test case|test script|regression|functional test|integration test|system test|uat|user acceptance|defect|bug triage|quality assurance|automation framework|automated test|selenium|cypress|playwright|postman|api test|migration validat|data reconciliation|release validat)\b/i;
const developmentResponsibility = /\b(?:(?:developed|designed|implemented|built|coded|programmed|deployed)\s+(?:an?\s+)?(?:application|feature|service|microservice|api|user interface|component|module|platform|website|backend|frontend|apex|lwc)|application architecture|microservice|frontend|backend|full[ -]?stack|apex class|lightning web component|lwc)\b/i;

function evidenceCount(text: string, pattern: RegExp) {
  return text
    .split(/[.\n•]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 24 && pattern.test(item)).length;
}

function jobFamily(jobDescription: string): RoleAlignment['family'] {
  const testing = evidenceCount(jobDescription, testingResponsibility) +
    (testingTitle.test(jobDescription) ? 4 : 0);
  const development = evidenceCount(jobDescription, developmentResponsibility) +
    (developmentTitle.test(jobDescription) ? 4 : 0);
  if (testing >= Math.max(3, development + 1)) return 'testing';
  if (development >= Math.max(3, testing + 1)) return 'development';
  return 'other';
}

export function evaluateRoleAlignment(
  jobDescription: string,
  candidate: Pick<CandidateInsightInput, 'title' | 'resumeText' | 'skills'>,
): RoleAlignment {
  const family = jobFamily(jobDescription);
  if (candidate.resumeText.trim().length < 200)
    return {
      eligible: true,
      score: 0,
      family,
      reason:
        'Resume text extraction is incomplete. Keep this profile visible for repair or manual review, but do not shortlist it.',
    };
  const testEvidence = evidenceCount(candidate.resumeText, testingResponsibility);
  const devEvidence = evidenceCount(candidate.resumeText, developmentResponsibility);
  const hasTestingTitle = testingTitle.test(candidate.title);
  const hasDevelopmentTitle = developmentTitle.test(candidate.title);

  if (family === 'testing') {
    const eligible =
      (hasTestingTitle && testEvidence >= 2) ||
      (testEvidence >= 4 && testEvidence >= Math.ceil(devEvidence * 0.6));
    const developmentPenalty =
      devEvidence >= 4 ? Math.min(18, 6 + devEvidence) : 0;
    const score = Math.min(
      100,
      (hasTestingTitle ? 52 : 0) + Math.min(48, testEvidence * 8) -
        developmentPenalty -
        (hasDevelopmentTitle && testEvidence < devEvidence ? 18 : 0),
    );
    return {
      eligible,
      score: Math.max(0, score),
      family,
      reason: eligible
        ? `${testEvidence} testing responsibility signals support a testing-first profile.`
        : `Testing appears secondary to development or lacks enough responsibility-level evidence (${testEvidence} testing vs ${devEvidence} development signals).`,
    };
  }

  if (family === 'development') {
    const eligible =
      (hasDevelopmentTitle && devEvidence >= 2) ||
      (devEvidence >= 4 && devEvidence >= Math.ceil(testEvidence * 0.7));
    return {
      eligible,
      score: Math.min(100, (hasDevelopmentTitle ? 38 : 0) + devEvidence * 9),
      family,
      reason: eligible
        ? `${devEvidence} development responsibility signals support the JD.`
        : 'The resume does not show development as a primary responsibility.',
    };
  }

  const jdTerms = new Set(
    jobDescription
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((term) => term.length > 3),
  );
  const shared = candidate.skills.filter((skill) =>
    jdTerms.has(skill.toLowerCase()),
  ).length;
  return {
    eligible: true,
    score: Math.min(100, 55 + shared * 7),
    family,
    reason: 'No conflicting primary role family was detected.',
  };
}

export function buildCandidateInsights(
  jobDescription: string,
  candidate: CandidateInsightInput,
) {
  const alignment = evaluateRoleAlignment(jobDescription, candidate);
  if (candidate.resumeReady === false || candidate.resumeText.trim().length < 200)
    return {
      alignment,
      questions: [],
      redFlags: [{
        severity: 'verify' as const,
        label: 'Résumé extraction needs review',
        detail: 'There is too little reliable extracted text for candidate-specific screening.',
        verifyWith: 'Compare the extracted text with the original résumé. Reprocess the file if sections are missing.',
      }],
    };

  const strongest = [...new Set([...candidate.matched, ...candidate.skills])].slice(0, 3);
  const missing = candidate.missing.slice(0, 2);
  const resumeExamples = candidate.resumeText
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 40 &&
      /\b(?:built|designed|developed|implemented|led|owned|tested|validated)\b/i.test(line));
  const strongEvidence =
    candidate.evidence.find((item) => item.trim().length >= 40) ?? resumeExamples[0];
  const passage = strongEvidence?.replace(/\s+/g, ' ').trim();
  const projectExcerpt = passage && passage.length > 145
    ? passage.slice(0, 144).replace(/\s+\S*$/, '') + '…'
    : passage;
  const questions: ScreeningQuestion[] = [
    {
      focus: projectExcerpt ? 'Project evidence' : 'Role ownership',
      question: projectExcerpt
        ? `Your résumé describes “${projectExcerpt}”. What did you personally own, and what was the outcome?`
        : `Walk me through the most complex ${alignment.family === 'testing' ? 'testing assignment' : 'assignment'} you personally owned. What was your responsibility and what changed because of your work?`,
      answerGuide:
        'A strong answer clearly separates the candidate’s work from the team’s work, explains scope, decisions, tools, risks, and gives a measurable result or concrete outcome.',
    },
    alignment.family === 'testing'
      ? {
          focus: 'Testing depth',
          question:
            'How did you turn business requirements into a risk-based test strategy, and how did you decide what to automate versus test manually?',
          answerGuide:
            'Look for requirement traceability, risk and priority logic, positive and negative coverage, test data, automation ROI, regression selection, defect handling, and release evidence.',
        }
      : {
          focus: 'Technical depth',
          question: `Choose ${strongest[0] ?? 'your strongest listed skill'} and explain a production problem you solved with it, including trade-offs.`,
          answerGuide:
            'A strong answer includes the actual problem, constraints, the candidate’s design or implementation choices, alternatives considered, and a verifiable outcome.',
        },
    {
      focus: strongest.length ? 'Claim verification' : 'Evidence verification',
      question: `Your resume highlights ${strongest.join(', ') || 'several capabilities'}. Describe one recent example that proves hands-on depth in these areas.`,
      answerGuide:
        'Expect a specific project, recent context, exact hands-on actions, artifacts produced, problems encountered, and enough detail for a follow-up technical question.',
    },
    ...(jobDescription.trim() ? [{
      focus: 'JD gap',
      question: missing.length
        ? `The job asks for ${missing.join(' and ')}, but the résumé does not show clear evidence. What direct experience do you have with these requirements?`
        : 'Which requirement in this job would need the most ramp-up, and how would you approach it?',
      answerGuide:
        'Look for a specific, evidence-backed example or a clear gap with a realistic learning plan.',
    }] : []),
    {
      focus: 'Depth and recency',
      question: `For ${strongest[0] ?? 'your primary skill'}, when did you last use it hands-on, how often did you use it, and what was the scale of the work?`,
      answerGuide:
        'Listen for a recent date, duration, frequency, environment, scale, exact actions, and artifacts. General knowledge or team-level descriptions do not prove current hands-on depth.',
    },
    {
      focus: 'Problem diagnosis',
      question:
        alignment.family === 'testing'
          ? 'Describe a high-impact defect that was difficult to reproduce. How did you isolate the cause, document evidence, and verify the fix?'
          : 'Describe a production issue that was difficult to diagnose. How did you isolate the cause, choose a fix, and confirm it was resolved?',
      answerGuide:
        'A strong answer follows a clear diagnostic sequence, names the candidate’s tools and decisions, distinguishes symptoms from root cause, and explains verification and prevention.',
    },
    {
      focus: 'Judgment under pressure',
      question:
        'Tell me about a time you disagreed with a release or delivery decision. What evidence did you present, what trade-off was made, and what happened?',
      answerGuide:
        'Look for professional challenge, evidence-based judgment, risk communication, collaboration, and an outcome. Avoid answers that assign blame without describing the candidate’s action.',
    },
    {
      focus: 'Resume consistency',
      question:
        'Choose the strongest achievement on your resume. Who can verify it, what artifact or metric supports it, and what portion did you personally deliver?',
      answerGuide:
        'Expect a consistent account of personal ownership, a credible verifier or artifact, baseline and outcome metrics, and details that match the resume timeline.',
    },
  ];

  const redFlags: ResumeRedFlag[] = [];
  const totalClaims = new Set([...candidate.skills, ...candidate.matched]).size;
  const evidenceCountForReview = candidate.evidence.length || resumeExamples.length;
  if (totalClaims >= 14 && evidenceCountForReview < 5)
    redFlags.push({
      severity: 'verify',
      label: 'Broad keyword list, limited proof',
      detail: `${totalClaims} skills are listed but only ${evidenceCountForReview} responsibility-level evidence items were extracted. Ask for recent hands-on examples.`,
      verifyWith: 'Select three claimed skills at random and ask for the last project, exact task, artifact produced, and a technical follow-up for each.',
    });
  if (candidate.matched.length >= 5 && candidate.evidenceScore < 6)
    redFlags.push({
      severity: 'verify',
      label: 'Match driven by keywords',
      detail:
        'Several JD terms match, but the evidence-quality score is low. Verify ownership, recency, and depth for the strongest claims.',
      verifyWith: 'Ask the candidate to explain one matched skill without relying on definitions: problem, action, decision, evidence, and measurable result.',
    });
  if (
    alignment.family === 'testing' &&
    (developmentTitle.test(candidate.title) ||
      evidenceCount(candidate.resumeText, developmentResponsibility) >= 4)
  )
    redFlags.push({
      severity: 'watch',
      label: 'Hybrid development and testing profile',
      detail:
        'Confirm that testing was a primary responsibility, not only developer unit testing or occasional release support.',
      verifyWith: 'Ask for the percentage of time spent testing versus development, owned test deliverables, defect examples, and release-signoff responsibility.',
    });
  if (!/(?:\d+%|\b\d+\s+(?:defects|test cases|releases|projects|users|hours|days)\b)/i.test(candidate.resumeText))
    redFlags.push({
      severity: 'watch',
      label: 'Few measurable outcomes',
      detail:
        'The resume contains limited quantified delivery evidence. Ask for scale, defect impact, coverage, cycle-time, or release outcomes.',
      verifyWith: 'Request the baseline, measurement method, candidate contribution, and final result for the strongest stated achievement.',
    });
  if (missing.length)
    redFlags.push({
      severity: 'verify',
      label: 'JD-critical evidence is missing',
      detail: `No clear resume evidence was found for ${missing.join(' and ')}. Do not treat these as demonstrated skills without screening proof.`,
      verifyWith: `Ask for a recent hands-on example involving ${missing.join(' and ')}. Record it as a gap if the answer is conceptual or indirect.`,
    });
  const dateRanges = candidate.resumeText.match(/\b(?:19|20)\d{2}\s*(?:-|–|to)\s*(?:(?:19|20)\d{2}|present|current)\b/gi) ?? [];
  if (candidate.relevantExperience >= 8 && dateRanges.length < 2)
    redFlags.push({
      severity: 'verify',
      label: 'Career timeline needs validation',
      detail: 'The stated experience level is senior, but the extracted resume has limited clear employment date ranges.',
      verifyWith: 'Confirm month-and-year dates for each recent role, overlapping engagements, employment type, and any unexplained gaps.',
    });
  if (/\bexpert\b|\bmaster(?:y)?\b|\bextensive experience\b/gi.test(candidate.resumeText) && (jobDescription.trim() ? candidate.evidenceScore < 7 : evidenceCountForReview < 2))
    redFlags.push({
      severity: 'verify',
      label: 'Strong proficiency language needs proof',
      detail: 'The resume uses high-confidence proficiency language without equally strong extracted delivery evidence.',
      verifyWith: 'Use a scenario question with constraints and trade-offs, then ask for a real project where the same judgment was applied.',
    });

  return { alignment, questions: questions.slice(0, 8), redFlags: redFlags.slice(0, 6) };
}
