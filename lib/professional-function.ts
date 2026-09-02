export const PROFESSIONAL_FUNCTION_VERSION = 'professional-function-v1';

export type ProfessionalFunction =
  | 'SOFTWARE_DEVELOPMENT'
  | 'QUALITY_ENGINEERING'
  | 'TEST_AUTOMATION'
  | 'SECURITY'
  | 'ARCHITECTURE'
  | 'BUSINESS_ANALYSIS'
  | 'FUNCTIONAL_CONSULTING'
  | 'ADMINISTRATION'
  | 'DATA_ENGINEERING'
  | 'DEVOPS'
  | 'PROJECT_MANAGEMENT'
  | 'PRODUCT_MANAGEMENT'
  | 'OTHER';

export type ProfessionalFunctionAnalysis = {
  version: string;
  primary: ProfessionalFunction;
  label: string;
  confidence: number;
  secondary: ProfessionalFunction[];
  scores: Partial<Record<ProfessionalFunction, number>>;
  evidenceCounts: Partial<Record<ProfessionalFunction, number>>;
  functionalExperienceYears: number;
  reason: string;
};

type Definition = {
  id: ProfessionalFunction;
  label: string;
  title: RegExp;
  responsibility: RegExp;
};

const DEFINITIONS: Definition[] = [
  {
    id: 'QUALITY_ENGINEERING',
    label: 'Quality Engineering',
    title: /\b(?:qa|quality assurance|quality engineer|software test(?:er| engineer| analyst| lead| manager)|test lead)\b/i,
    responsibility: /\b(?:owned|led|designed|created|executed|automated|maintained|developed|managed)\b.{0,100}\b(?:test strategy|test plans?|test cases?|test scenarios?|regression(?: testing| suite)?|functional testing|integration testing|system testing|defect management|bug tracking|quality engineering|release validation|uat|sit)\b|\b(?:quality assurance|software testing|regression testing|test strategy|defect lifecycle)\b/i,
  },
  {
    id: 'TEST_AUTOMATION',
    label: 'Test Automation',
    title: /\b(?:sdet|test automation|automation test(?:er| engineer| lead)|qa automation)\b/i,
    responsibility: /\b(?:built|designed|developed|maintained|owned|automated)\b.{0,100}\b(?:automation framework|automated test|test suite|selenium|playwright|cypress|testng|cucumber|rest assured|api testing)\b|\b(?:selenium|playwright|cypress|testng|cucumber|rest assured)\b.{0,80}\b(?:framework|automation|test|suite)\b/i,
  },
  {
    id: 'SOFTWARE_DEVELOPMENT',
    label: 'Software Development',
    title: /\b(?:software|application|salesforce|java|\.net|web|full[- ]?stack|front[- ]?end|back[- ]?end)\s+(?:engineer|developer)|\bdeveloper\b/i,
    responsibility: /\b(?:developed|coded|programmed|built|implemented|refactored|debugged|deployed)\b.{0,100}\b(?:application|feature|service|microservice|api|component|module|apex|lwc|trigger|production code|frontend|backend)\b/i,
  },
  {
    id: 'ARCHITECTURE',
    label: 'Architecture',
    title: /\b(?:enterprise|solution|solutions|technical|software|salesforce|security|data|cloud)\s+architect\b/i,
    responsibility: /\b(?:owned|defined|established|governed|approved|architected|led)\b.{0,120}\b(?:target-state|reference architecture|enterprise architecture|solution architecture|architecture standards|architecture governance|non-functional requirements|technology roadmap|cross-system design)\b/i,
  },
  {
    id: 'SECURITY',
    label: 'Security',
    title: /\b(?:security|cybersecurity|iam|identity)\s+(?:architect|engineer|analyst|consultant|lead)\b/i,
    responsibility: /\b(?:secured|protected|governed|implemented|designed|assessed|monitored)\b.{0,100}\b(?:iam|identity|security controls?|threat|vulnerability|rbac|access control|zero trust|risk|compliance)\b/i,
  },
  {
    id: 'BUSINESS_ANALYSIS',
    label: 'Business Analysis',
    title: /\b(?:business|systems|functional)\s+analyst\b/i,
    responsibility: /\b(?:elicited|gathered|documented|analyzed|translated|facilitated|modeled)\b.{0,100}\b(?:requirements|business process|user stories|acceptance criteria|stakeholder needs|gap analysis)\b/i,
  },
  {
    id: 'FUNCTIONAL_CONSULTING',
    label: 'Functional Consulting',
    title: /\b(?:functional|cpq|salesforce)\s+consultant\b/i,
    responsibility: /\b(?:configured|implemented|facilitated|advised|consulted|mapped)\b.{0,100}\b(?:business process|salesforce|cpq|sales cloud|service cloud|requirements|configuration)\b/i,
  },
  {
    id: 'ADMINISTRATION',
    label: 'Administration',
    title: /\b(?:salesforce|system|platform|database)\s+admin(?:istrator)?\b|\badministrator\b/i,
    responsibility: /\b(?:administered|configured|maintained|provisioned|supported|managed)\b.{0,100}\b(?:users|profiles|permission sets?|workflows?|reports|dashboards|platform|system|database)\b/i,
  },
  {
    id: 'DATA_ENGINEERING',
    label: 'Data Engineering',
    title: /\b(?:data|analytics|etl)\s+(?:engineer|architect|developer)\b/i,
    responsibility: /\b(?:built|developed|designed|modeled|optimized)\b.{0,100}\b(?:data pipeline|etl|elt|warehouse|lakehouse|data model|analytics platform)\b/i,
  },
  {
    id: 'DEVOPS',
    label: 'DevOps / Platform Engineering',
    title: /\b(?:devops|platform|site reliability|sre|cloud)\s+(?:engineer|lead|specialist)\b/i,
    responsibility: /\b(?:automated|built|operated|deployed|maintained)\b.{0,100}\b(?:ci\/cd|infrastructure|kubernetes|terraform|deployment pipeline|cloud platform|observability)\b/i,
  },
  {
    id: 'PROJECT_MANAGEMENT',
    label: 'Project / Program Management',
    title: /\b(?:project|program|delivery)\s+manager\b|\bpmo\b/i,
    responsibility: /\b(?:managed|planned|coordinated|tracked|delivered)\b.{0,100}\b(?:project|program|timeline|budget|milestone|delivery|stakeholder)\b/i,
  },
  {
    id: 'PRODUCT_MANAGEMENT',
    label: 'Product Management',
    title: /\b(?:product owner|product manager|product lead)\b/i,
    responsibility: /\b(?:owned|defined|prioritized|launched|managed)\b.{0,100}\b(?:product strategy|roadmap|backlog|product requirements|product vision)\b/i,
  },
];

const LABELS = Object.fromEntries(DEFINITIONS.map((item) => [item.id, item.label]));

function segments(text: string) {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((value) => value.replace(/^[*\-\s]+/, '').trim())
    .filter((value) => value.length > 24);
}

function isIncidentalQa(line: string) {
  return /\b(?:unit tests? for (?:my|our|the)?\s*(?:code|classes?|components?)|apex unit tests?|junit tests?|supported uat|participated in uat|worked with (?:the )?qa|fixed defects?|debugged|code validation)\b/i.test(
    line,
  );
}

export function analyzeProfessionalFunction(
  text: string,
  title = '',
  totalExperience = 0,
): ProfessionalFunctionAnalysis {
  const resumeSegments = segments(text);
  const raw = DEFINITIONS.map((definition) => {
    const evidence = resumeSegments.filter(
      (line) =>
        definition.responsibility.test(line) &&
        !(
          (definition.id === 'QUALITY_ENGINEERING' ||
            definition.id === 'TEST_AUTOMATION') &&
          isIncidentalQa(line)
        ),
    );
    const titleScore = definition.title.test(title) ? 52 : 0;
    const recentTitleScore = resumeSegments
      .slice(0, 24)
      .filter((line) => definition.title.test(line)).length * 8;
    return {
      definition,
      evidence,
      score: Math.min(100, titleScore + recentTitleScore + evidence.length * 13),
    };
  }).sort((a, b) => b.score - a.score);
  const titlePriority: Array<[ProfessionalFunction, RegExp]> = [
    [
      'QUALITY_ENGINEERING',
      /\b(?:qa|quality assurance|quality engineer|software test(?:er| engineer| analyst| lead| manager)|test lead)\b/i,
    ],
    [
      'TEST_AUTOMATION',
      /\b(?:sdet|test automation|automation test(?:er| engineer| lead)|qa automation)\b/i,
    ],
    [
      'SECURITY',
      /\b(?:security|cybersecurity|iam|identity)\s+(?:architect|engineer|analyst|consultant|lead|specialist)\b/i,
    ],
    ['DATA_ENGINEERING', /\b(?:data|analytics|etl)\s+(?:engineer|architect|developer)\b/i],
    ['BUSINESS_ANALYSIS', /\b(?:business|systems|functional)\s+analyst\b/i],
    ['ADMINISTRATION', /\b(?:salesforce|system|platform|database)\s+admin(?:istrator)?\b/i],
    ['FUNCTIONAL_CONSULTING', /\b(?:functional|cpq|salesforce)\s+consultant\b/i],
    [
      'SOFTWARE_DEVELOPMENT',
      /\b(?:software|application|salesforce|java|\.net|web|full[- ]?stack|front[- ]?end|back[- ]?end)\s+(?:engineer|developer)|\bdeveloper\b/i,
    ],
  ];
  const titlePrimary = titlePriority.find(([, pattern]) => pattern.test(title))?.[0];
  const winner =
    raw.find((item) => item.definition.id === titlePrimary) ?? raw[0];
  const primary = winner?.score ? winner.definition.id : 'OTHER';
  const runnerUp = raw[1]?.score ?? 0;
  const confidence = winner?.score
    ? Math.max(45, Math.min(99, winner.score - Math.round(runnerUp * 0.35)))
    : 30;
  const secondary = raw
    .filter(
      (item) =>
        item.definition.id !== primary &&
        item.score >= 52 &&
        item.evidence.length >= 3,
    )
    .slice(0, 2)
    .map((item) => item.definition.id);
  const primaryEvidence = winner?.evidence.length ?? 0;
  const functionalExperienceYears = totalExperience
    ? Math.round(
        Math.min(
          totalExperience,
          totalExperience * Math.min(1, (primaryEvidence + (winner?.score ? 2 : 0)) / 8),
        ) * 10,
      ) / 10
    : 0;
  return {
    version: PROFESSIONAL_FUNCTION_VERSION,
    primary,
    label: LABELS[primary] ?? 'Other',
    confidence,
    secondary,
    scores: Object.fromEntries(raw.map((item) => [item.definition.id, item.score])),
    evidenceCounts: Object.fromEntries(
      raw.map((item) => [item.definition.id, item.evidence.length]),
    ),
    functionalExperienceYears,
    reason:
      primary === 'OTHER'
        ? 'The resume does not contain enough responsibility-level evidence for a confident professional-function classification.'
        : `${LABELS[primary]} is supported by ${primaryEvidence} responsibility-level evidence item${primaryEvidence === 1 ? '' : 's'}${winner.definition.title.test(title) ? ' and the current title' : ''}.`,
  };
}

export function professionalFunctionCompatibility(
  candidate: ProfessionalFunctionAnalysis,
  job: ProfessionalFunctionAnalysis,
) {
  if (candidate.primary === job.primary) return 100;
  const qualityPair = new Set<ProfessionalFunction>([
    'QUALITY_ENGINEERING',
    'TEST_AUTOMATION',
  ]);
  if (qualityPair.has(candidate.primary) && qualityPair.has(job.primary)) return 95;
  if (candidate.secondary.includes(job.primary)) return 68;
  const candidateEvidence = candidate.evidenceCounts[job.primary] ?? 0;
  if (candidateEvidence >= 5) return 65;
  if (candidateEvidence >= 3) return 52;
  const adjacent: Partial<Record<ProfessionalFunction, ProfessionalFunction[]>> = {
    SOFTWARE_DEVELOPMENT: ['DEVOPS', 'ARCHITECTURE', 'TEST_AUTOMATION'],
    TEST_AUTOMATION: ['SOFTWARE_DEVELOPMENT', 'QUALITY_ENGINEERING'],
    QUALITY_ENGINEERING: ['TEST_AUTOMATION'],
    ARCHITECTURE: ['SOFTWARE_DEVELOPMENT', 'SECURITY', 'DATA_ENGINEERING'],
    BUSINESS_ANALYSIS: ['FUNCTIONAL_CONSULTING', 'PRODUCT_MANAGEMENT'],
    FUNCTIONAL_CONSULTING: ['BUSINESS_ANALYSIS', 'ADMINISTRATION'],
    ADMINISTRATION: ['FUNCTIONAL_CONSULTING'],
    DEVOPS: ['SOFTWARE_DEVELOPMENT'],
  };
  if (adjacent[candidate.primary]?.includes(job.primary)) return 40;
  return 20;
}

export function detectPlatform(text: string) {
  const platforms: Array<[string, RegExp]> = [
    ['Salesforce', /\b(?:salesforce|sales cloud|service cloud|apex|lwc|soql|cpq)\b/i],
    ['Java', /\b(?:java|spring boot)\b/i],
    ['Microsoft', /\b(?:azure|\.net|power platform|dynamics 365|microsoft fabric)\b/i],
    ['AWS', /\baws\b/i],
    ['Data Platform', /\b(?:snowflake|databricks|spark|data warehouse|lakehouse)\b/i],
  ];
  return platforms.find(([, pattern]) => pattern.test(text))?.[0] ?? 'General';
}
