import {
  classifyCareer,
  classifyJob,
  domainCompatibility,
  analyzeArchitectureOwnership,
  type CareerClassification,
} from './career-classifier.ts';
import type { CandidateProfile, CandidateScore } from './recruiting.ts';
import {
  analyzeProfessionalFunction,
  detectPlatform,
  professionalFunctionCompatibility,
  type ProfessionalFunctionAnalysis,
} from './professional-function.ts';

export const MATCHING_VERSION = 'function-gated-v8';
export const JOB_ANALYSIS_VERSION = 'function-aware-jd-v8';

type Importance = 'critical' | 'important' | 'optional';

type RequirementDefinition = {
  name: string;
  aliases: RegExp;
  domains: string[];
  defaultImportance: Importance;
  technical?: boolean;
  regulatory?: boolean;
  industry?: boolean;
};

const REQUIREMENTS: RequirementDefinition[] = [
  {
    name: 'Security Architecture',
    aliases:
      /\b(?:security architecture|security design|security reference architecture|enterprise security framework|security roadmap)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
  },
  {
    name: 'Data Security',
    aliases:
      /\b(?:data security|data protection|information protection|protecting sensitive (?:data|information)|dspm)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
  },
  {
    name: 'IAM',
    aliases:
      /\b(?:iam|identity and access management|identity governance|identity lifecycle|entra id|active directory)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
  },
  {
    name: 'RBAC',
    aliases:
      /\b(?:rbac|role[- ]based (?:access|authorization)(?: controls?| models?)?)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
  },
  {
    name: 'Row-Level Security',
    aliases: /\b(?:row[- ]level security|rls|data segmentation)\b/i,
    domains: ['cybersecurity', 'data_engineering'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Access Control',
    aliases:
      /\b(?:access controls?|authorization models?|authentication|privileged access|least privilege)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
  },
  {
    name: 'Security Governance',
    aliases:
      /\b(?:security governance|security standards|security polic(?:y|ies)|security controls?|architecture governance)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
  },
  {
    name: 'Cloud Security',
    aliases:
      /\b(?:cloud security|azure security|aws security|secure cloud|zero trust)\b/i,
    domains: ['cybersecurity', 'cloud_devops'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Microsoft Purview',
    aliases: /\b(?:microsoft )?purview\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Power BI Security',
    aliases:
      /\bpower bi\b.{0,50}\b(?:security|access|rls|row[- ]level)|\b(?:security|access|rls|row[- ]level)\b.{0,50}\bpower bi\b/i,
    domains: ['cybersecurity', 'data_engineering'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Microsoft Fabric',
    aliases: /\bmicrosoft fabric\b/i,
    domains: ['data_engineering', 'cybersecurity'],
    defaultImportance: 'optional',
    technical: true,
  },
  {
    name: 'Regulatory Compliance',
    aliases:
      /\b(?:regulatory requirements?|regulatory compliance|compliance architecture|audit[- ]ready)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'important',
    regulatory: true,
  },
  {
    name: 'HIPAA',
    aliases: /\b(?:hipaa|hitech)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'important',
    regulatory: true,
  },
  {
    name: 'NIST',
    aliases: /\bnist(?: csf)?\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'important',
    regulatory: true,
  },
  {
    name: 'ISO 27001',
    aliases: /\biso ?27001\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'important',
    regulatory: true,
  },
  {
    name: 'Healthcare',
    aliases: /\b(?:healthcare|health plan|clinical|patient|phi)\b/i,
    domains: [],
    defaultImportance: 'important',
    industry: true,
  },
  {
    name: 'Test Strategy',
    aliases: /\b(?:test strategy|quality strategy|test planning|test plan)\b/i,
    domains: ['quality_engineering'],
    defaultImportance: 'critical',
  },
  {
    name: 'Test Automation',
    aliases:
      /\b(?:test automation|automation framework|automated testing|selenium|playwright|cypress|testng|cucumber)\b/i,
    domains: ['quality_engineering'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Regression Testing',
    aliases: /\bregression test(?:ing|s| suite)?\b/i,
    domains: ['quality_engineering'],
    defaultImportance: 'critical',
  },
  {
    name: 'API Testing',
    aliases: /\b(?:api testing|postman|rest assured|service testing)\b/i,
    domains: ['quality_engineering'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Defect Management',
    aliases:
      /\b(?:defect management|defect lifecycle|bug tracking|jira|azure devops)\b/i,
    domains: ['quality_engineering'],
    defaultImportance: 'critical',
  },
  {
    name: 'Salesforce Testing',
    aliases:
      /\b(?:salesforce testing|testing salesforce|salesforce qa|sales cloud testing|service cloud testing)\b/i,
    domains: ['quality_engineering', 'salesforce'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Software Engineering',
    aliases:
      /\b(?:software engineering|application development|develop(?:ed|ing) applications?|production code)\b/i,
    domains: ['software_engineering'],
    defaultImportance: 'critical',
  },
  {
    name: 'Backend Development',
    aliases:
      /\b(?:backend development|microservices?|spring boot|node\.js api|restful api development)\b/i,
    domains: ['software_engineering'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Frontend Development',
    aliases:
      /\b(?:frontend development|react|angular|vue|user interface development)\b/i,
    domains: ['software_engineering'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Java',
    aliases: /\bjava\b/i,
    domains: ['software_engineering'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: '.NET',
    aliases: /\b(?:\.net|c#|asp\.net)\b/i,
    domains: ['software_engineering'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Python',
    aliases: /\bpython\b/i,
    domains: ['software_engineering', 'data_engineering', 'ai_ml'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'Data Engineering',
    aliases:
      /\b(?:data engineering|data pipelines?|etl|elt|lakehouse|data warehouse)\b/i,
    domains: ['data_engineering'],
    defaultImportance: 'critical',
  },
  {
    name: 'Data Architecture',
    aliases:
      /\b(?:data architecture|data model(?:ing)?|information architecture)\b/i,
    domains: ['data_engineering'],
    defaultImportance: 'critical',
  },
  {
    name: 'Cloud Platform',
    aliases: /\b(?:aws|azure|google cloud|cloud platform)\b/i,
    domains: ['cloud_devops'],
    defaultImportance: 'important',
    technical: true,
  },
  {
    name: 'DevOps',
    aliases:
      /\b(?:devops|ci\/cd|terraform|kubernetes|docker|infrastructure as code)\b/i,
    domains: ['cloud_devops'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Salesforce Platform',
    aliases:
      /\b(?:salesforce|sales cloud|service cloud|experience cloud|apex|lwc|soql)\b/i,
    domains: ['salesforce'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'MuleSoft Anypoint',
    aliases: /\b(?:mulesoft|anypoint platform|cloudhub)\b/i,
    domains: ['integration'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'SailPoint IAM',
    aliases: /\b(?:sailpoint|identityiq|identitynow)\b/i,
    domains: ['cybersecurity'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'ServiceNow',
    aliases: /\bservicenow\b/i,
    domains: ['other_technology', 'it_support'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'SAP SuccessFactors',
    aliases: /\b(?:successfactors|sap hcm)\b/i,
    domains: ['other_technology'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Oracle Fusion HCM',
    aliases: /\b(?:oracle fusion hcm|oracle cloud hcm)\b/i,
    domains: ['other_technology'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Workday Integration',
    aliases: /\bworkday\b.{0,50}\b(?:integration|studio|eib|core connector)\b/i,
    domains: ['integration', 'other_technology'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Snowflake',
    aliases: /\bsnowflake\b/i,
    domains: ['data_engineering'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Databricks',
    aliases: /\bdatabricks\b/i,
    domains: ['data_engineering'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Mainframe COBOL',
    aliases: /\b(?:cobol|jcl|cics|mainframe)\b/i,
    domains: ['software_engineering'],
    defaultImportance: 'critical',
    technical: true,
  },
  {
    name: 'Salesforce CPQ',
    aliases: /\b(?:salesforce )?cpq\b/i,
    domains: ['salesforce'],
    defaultImportance: 'critical',
    technical: true,
  },
];

export type JobRequirement = {
  requirement: string;
  importance: Importance;
  kind: 'responsibility' | 'technical' | 'industry' | 'regulatory';
};

export type StructuredJobAnalysis = {
  analysis_version: string;
  job_title: string;
  job_family: string;
  primary_role: string;
  role_type: 'individual-contributor' | 'technical-lead' | 'architect';
  required_architecture_level: number;
  acceptable_titles: string[];
  seniority: string;
  required_experience: number;
  critical_requirements: string[];
  important_requirements: string[];
  optional_requirements: string[];
  technical_requirements: string[];
  industry_requirements: string[];
  regulatory_requirements: string[];
  responsibilities: string[];
  must_have_skills: string[];
  preferred_skills: string[];
  relevant_tools: string[];
  domain_knowledge: string[];
  certifications: string[];
  important_keywords: string[];
  career_classification: CareerClassification;
  professional_function: ProfessionalFunctionAnalysis;
  platform: string;
};

function unique(values: string[]) {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function sentences(text: string) {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((value) => value.replace(/^[•*\-–—\s]+/, '').trim())
    .filter((value) => value.length > 18);
}

function inferImportance(
  definition: RequirementDefinition,
  evidenceLine: string,
): Importance {
  if (/\b(?:preferred|nice to have|bonus|plus)\b/i.test(evidenceLine))
    return 'optional';
  if (
    /\b(?:required|must|critical|essential|minimum|needed|responsible for|design|architect|lead)\b/i.test(
      evidenceLine,
    )
  )
    return 'critical';
  return definition.defaultImportance;
}

export function analyzeJobStructure(
  jd: string,
  suppliedTitle = '',
): StructuredJobAnalysis {
  const classification = classifyJob(jd, suppliedTitle);
  const architecture = analyzeArchitectureOwnership(jd, suppliedTitle);
  const lines = sentences(jd);
  const found = REQUIREMENTS.flatMap((definition) => {
    const line = lines.find((candidate) => definition.aliases.test(candidate));
    if (!line) return [];
    return [{ definition, importance: inferImportance(definition, line) }];
  });
  const domainCore = found.filter(({ definition }) =>
    definition.domains.includes(classification.primaryDomainId),
  );
  const critical = unique(
    domainCore
      .filter(
        ({ importance, definition }) =>
          importance === 'critical' &&
          !definition.industry &&
          !definition.regulatory,
      )
      .map(({ definition }) => definition.name),
  );
  const important = unique(
    found
      .filter(({ importance }) => importance === 'important')
      .map(({ definition }) => definition.name),
  );
  const optional = unique(
    found
      .filter(({ importance }) => importance === 'optional')
      .map(({ definition }) => definition.name),
  );
  const requiredExperience = Number(
    jd.match(/(\d+)\+?\s*(?:years|yrs)/i)?.[1] ?? 0,
  );
  const title =
    suppliedTitle ||
    lines
      .find((line) =>
        /\b(?:architect|engineer|developer|analyst|tester|manager|lead|scientist)\b/i.test(
          line,
        ),
      )
      ?.slice(0, 90) ||
    classification.primaryRole;
  const ensuredCritical = critical.length
    ? critical
    : unique(
        domainCore
          .filter(
            ({ definition }) => !definition.industry && !definition.regulatory,
          )
          .slice(0, 6)
          .map(({ definition }) => definition.name),
      );
  const explicitlyArchitect =
    classification.roleType === 'architect' &&
    classification.architectureOwnershipLevel >= 4;
  const requiredArchitectureLevel = explicitlyArchitect
    ? Math.max(4, classification.architectureOwnershipLevel)
    : classification.roleType === 'technical-lead'
      ? 3
      : Math.min(2, architecture.level);
  return {
    analysis_version: JOB_ANALYSIS_VERSION,
    job_title: title,
    job_family: classification.primaryDomain,
    primary_role: classification.primaryRole,
    role_type:
      requiredArchitectureLevel >= 4
        ? 'architect'
        : requiredArchitectureLevel >= 3
          ? 'technical-lead'
          : 'individual-contributor',
    required_architecture_level: requiredArchitectureLevel,
    acceptable_titles: unique([
      classification.primaryRole,
      ...classification.relatedRoles,
    ]),
    seniority:
      classification.roleType === 'architect' ||
      classification.seniority === 'principal'
        ? 'Architect / Principal'
        : classification.roleType === 'technical-lead' ||
            classification.seniority === 'lead' ||
            classification.seniority === 'senior'
          ? 'Senior / Lead'
          : 'Professional',
    required_experience: requiredExperience,
    critical_requirements: ensuredCritical,
    important_requirements: important,
    optional_requirements: optional,
    technical_requirements: unique(
      found
        .filter(({ definition }) => definition.technical)
        .map(({ definition }) => definition.name),
    ),
    industry_requirements: unique(
      found
        .filter(({ definition }) => definition.industry)
        .map(({ definition }) => definition.name),
    ),
    regulatory_requirements: unique(
      found
        .filter(({ definition }) => definition.regulatory)
        .map(({ definition }) => definition.name),
    ),
    responsibilities: lines
      .filter((line) =>
        /\b(?:design|architect|develop|implement|lead|own|govern|manage|test|build|define|establish)\w*\b/i.test(
          line,
        ),
      )
      .slice(0, 12),
    must_have_skills: ensuredCritical,
    preferred_skills: unique([...important, ...optional]),
    relevant_tools: unique(
      found
        .filter(({ definition }) => definition.technical)
        .map(({ definition }) => definition.name),
    ),
    domain_knowledge: unique([
      ...important,
      ...found
        .filter(
          ({ definition }) => definition.industry || definition.regulatory,
        )
        .map(({ definition }) => definition.name),
    ]),
    certifications: unique(
      lines
        .filter((line) =>
          /\b(?:certification|certified|cissp|pmp|istqb)\b/i.test(line),
        )
        .slice(0, 5),
    ),
    important_keywords: unique(found.map(({ definition }) => definition.name)),
    career_classification: classification,
    professional_function: analyzeProfessionalFunction(
      jd,
      title,
      requiredExperience,
    ),
    platform: detectPlatform(`${title}\n${jd}`),
  };
}

const deliveryAction = /\b(?:architected|built|designed|developed|implemented|integrated|led|owned|reduced|tested|validated)\b/i;

function findEvidence(resume: string, requirement: string) {
  const definition = REQUIREMENTS.find((item) => item.name === requirement);
  if (!definition) return null;
  const matches = sentences(resume).filter((line) => definition.aliases.test(line));
  return matches.find((line) => line.length >= 40 && deliveryAction.test(line)) ?? matches[0] ?? null;
}

function scoreRequirementSet(
  resume: string,
  requirements: string[],
  maximum: number,
) {
  if (!requirements.length)
    return {
      score: maximum,
      matched: [] as string[],
      missing: [] as string[],
      evidence: [] as string[],
    };
  const results = requirements.map((requirement) => ({
    requirement,
    evidence: findEvidence(resume, requirement),
  }));
  const matched = results.filter((item) => item.evidence);
  return {
    score: Math.round(maximum * (matched.length / requirements.length)),
    matched: matched.map((item) => item.requirement),
    missing: results
      .filter((item) => !item.evidence)
      .map((item) => item.requirement),
    evidence: matched.map((item) => item.evidence as string),
  };
}

export function describeJobMatch(score: CandidateScore) {
  if (score.candidate_category === 'PENDING_REPROCESSING')
    return {
      explanation: 'The résumé needs reprocessing before a reliable match can be explained.',
      potential_gap: 'A complete, readable résumé is required for job-specific checks.',
    };

  const requirements = score.requirement_results ?? [];
  const matches = unique([
    ...requirements.filter((item) => item.status === 'strong_match' && item.evidence).map((item) => item.requirement),
    ...score.matched_skills,
  ]).slice(0, 3);
  const passages = unique(score.resume_evidence).filter((item) => item.length >= 35);
  const evidence = passages.find((item) => deliveryAction.test(item)) ?? passages[0];
  const compactEvidence = evidence?.replace(/\s+/g, ' ').trim();
  const excerpt = compactEvidence && compactEvidence.length > 165
    ? compactEvidence.slice(0, 164).replace(/\s+\S*$/, '') + '…'
    : compactEvidence;
  const functionGap = score.professional_function_match != null &&
    score.professional_function_match < 65 && score.potential_gap;
  const missing = unique([
    ...requirements
      .filter((item) => item.importance !== 'optional' && item.status !== 'strong_match')
      .map((item) => item.requirement),
    ...score.missing_skills.filter((skill) => !requirements.some((item) => item.requirement === skill && item.importance === 'optional')),
  ]).slice(0, 3);

  const explanation = [
    functionGap ? score.explanation : '',
    matches.length ? `Résumé evidence for ${matches.join(', ')}.` : '',
    excerpt ? `Example: “${excerpt}”` : '',
  ].filter(Boolean).join(' ');

  return {
    explanation: explanation || 'The extracted résumé provides limited detail for this match. Review the job requirements against the original file.',
    potential_gap: functionGap
      ? score.potential_gap!
      : missing.length
        ? `Verify direct experience with ${missing.join(', ')}. The extracted résumé does not clearly demonstrate the required depth.`
        : matches.length
          ? `No specific gap identified. Verify the candidate’s ownership, recency and outcomes for ${matches[0]}.`
          : 'Confirm the candidate’s recent responsibilities and supporting examples during screening.',
  };
}

export function scoreStructuredCandidate(
  candidate: CandidateProfile,
  job: StructuredJobAnalysis,
): CandidateScore {
  const resume =
    candidate.resume_text ??
    [
      candidate.summary,
      ...(candidate.projects ?? []),
      ...(candidate.evidence ?? []),
    ].join('\n');
  const candidateClassification =
    candidate.career_classification ??
    classifyCareer(resume, candidate.current_title);
  const domainCompatibilityScore = domainCompatibility(
    candidateClassification,
    job.career_classification,
  );
  const candidateFunction = analyzeProfessionalFunction(
    resume,
    candidate.current_title,
    Number(candidate.total_experience || 0),
  );
  const functionCompatibility = professionalFunctionCompatibility(
    candidateFunction,
    job.professional_function,
  );
  const resumeStatus = candidate.resume_parse?.status;
  const isIncomplete =
    resumeStatus === 'INCOMPLETE' ||
    resumeStatus === 'FAILED' ||
    /^Needs Reprocessing$/i.test(candidate.current_title);
  const critical = scoreRequirementSet(resume, job.critical_requirements, 20);
  const responsibilityRequirements = unique(
    job.critical_requirements.filter(
      (requirement) => !job.technical_requirements.includes(requirement),
    ),
  );
  const responsibilities = responsibilityRequirements.length
    ? scoreRequirementSet(resume, responsibilityRequirements, 15)
    : {
        score: Math.round((functionCompatibility / 100) * 15),
        matched: [] as string[],
        missing: [] as string[],
        evidence: [] as string[],
      };
  const technical = scoreRequirementSet(resume, job.technical_requirements, 7);
  const important = scoreRequirementSet(resume, job.important_requirements, 0);
  const contextual = scoreRequirementSet(
    resume,
    unique([...job.industry_requirements, ...job.regulatory_requirements]),
    2,
  );
  const roleDifference = Math.abs(
    candidateClassification.architectureOwnershipLevel -
      job.required_architecture_level,
  );
  const requiredSpecializations = (
    job.career_classification.specializations ?? []
  ).filter((value) =>
    job.primary_role.toLowerCase().includes(value.split(' ')[0].toLowerCase()),
  );
  const candidateSpecializations =
    candidateClassification.specializations ?? [];
  const specializationAligned =
    !requiredSpecializations.length ||
    requiredSpecializations.some((required) =>
      candidateSpecializations.some(
        (candidateValue) =>
          candidateValue.includes(required) ||
          required.includes(candidateValue),
      ),
    );
  const roleAlignmentScore = !specializationAligned
    ? 3
    : functionCompatibility >= 90 && candidateClassification.roleType === job.role_type
      ? 15
      : functionCompatibility >= 65 && roleDifference <= 1
        ? 10
        : functionCompatibility >= 50
          ? 7
          : 2;
  const functionalExperienceScore = job.required_experience
    ? Math.round(
        10 *
          Math.min(
            1,
            candidateFunction.functionalExperienceYears /
              Math.max(1, job.required_experience),
          ),
      )
    : Math.min(10, Math.round(candidateFunction.functionalExperienceYears));
  const seniorityScore = Number(candidate.total_experience || 0) > 0 ? 3 : 1;
  const functionScore = Math.round((functionCompatibility / 100) * 25);
  const candidatePlatform = detectPlatform(
    `${candidate.current_title}\n${resume}`,
  );
  const platformScore =
    job.platform === 'General' || candidatePlatform === job.platform ? 3 : 0;
  let overall =
    functionScore +
    roleAlignmentScore +
    critical.score +
    responsibilities.score +
    functionalExperienceScore +
    technical.score +
    seniorityScore +
    platformScore +
    contextual.score;
  const criticalCoverage = job.critical_requirements.length
    ? Math.round(
        (critical.matched.length / job.critical_requirements.length) * 100,
      )
    : 100;
  if (isIncomplete) overall = 0;
  else if (functionCompatibility < 30) overall = Math.min(35, overall);
  else if (functionCompatibility < 50) overall = Math.min(49, overall);
  else if (functionCompatibility < 65) overall = Math.min(64, overall);
  if (
    job.role_type === 'architect' &&
    candidateClassification.architectureOwnershipLevel < 4
  )
    overall = Math.min(69, overall);
  if (!specializationAligned) overall = Math.min(59, overall);
  if (criticalCoverage < 40) overall = Math.min(59, overall);
  if (overall >= 98 && !(functionCompatibility >= 95 && criticalCoverage >= 95))
    overall = 97;
  const matched = unique([
    ...critical.matched,
    ...technical.matched,
    ...important.matched,
    ...contextual.matched,
  ]);
  const missing = unique([
    ...critical.missing,
    ...technical.missing,
    ...important.missing,
  ]);
  const evidence = unique([
    ...critical.evidence,
    ...responsibilities.evidence,
    ...technical.evidence,
    ...contextual.evidence,
  ]).slice(0, 12);
  const candidateCategory = isIncomplete
    ? 'PENDING_REPROCESSING'
    : functionCompatibility < 30
      ? 'NOT_RECOMMENDED'
      : functionCompatibility < 65
        ? 'ADJACENT'
        : overall >= 90
          ? 'EXCELLENT'
          : overall >= 80
            ? 'STRONG'
            : overall >= 70
              ? 'GOOD'
              : overall >= 60
                ? 'POTENTIAL'
                : 'NOT_RECOMMENDED';
  const matchLevel =
    candidateCategory === 'PENDING_REPROCESSING'
      ? 'Pending Reprocessing'
      : candidateCategory === 'ADJACENT'
        ? 'Adjacent Profile'
        : candidateCategory === 'NOT_RECOMMENDED'
          ? 'Not Recommended'
          : `${candidateCategory[0]}${candidateCategory.slice(1).toLowerCase()} Match`;
  const whyMatched = `${candidateFunction.label} function is ${functionCompatibility}% compatible with this ${job.professional_function.label} role${platformScore ? `, with matching ${job.platform} platform experience` : ''}.`;
  const potentialGap = isIncomplete
    ? 'The stored resume is incomplete and must be reprocessed before a confident match can be produced.'
    : functionCompatibility < 65
      ? `Primary profession is ${candidateFunction.label}; the job requires ${job.professional_function.label}. Platform overlap cannot replace sustained functional experience.`
      : critical.missing.length
        ? `Missing or unclear critical evidence: ${critical.missing.slice(0, 3).join(', ')}.`
        : 'No material functional gap found in the extracted resume evidence.';
  const score: CandidateScore = {
    overall_score: overall,
    must_have_score: functionScore,
    experience_score: functionalExperienceScore + seniorityScore,
    project_score: roleAlignmentScore + responsibilities.score,
    preferred_score: critical.score + technical.score,
    evidence_score: platformScore + contextual.score,
    matched_skills: matched,
    missing_skills: missing,
    strengths: evidence.slice(0, 8),
    gaps: [
      ...(functionCompatibility < 65
        ? [`Professional-function compatibility is ${functionCompatibility}%.`]
        : []),
      ...critical.missing.map(
        (requirement) => `Critical requirement not evidenced: ${requirement}.`,
      ),
      ...important.missing.map(
        (requirement) => `Important requirement not evidenced: ${requirement}.`,
      ),
      ...(job.role_type === 'architect' &&
      candidateClassification.architectureOwnershipLevel < 4
        ? [
            `Architecture ownership is level ${candidateClassification.architectureOwnershipLevel}/5; this role requires repeated cross-system ownership at level 4 or 5.`,
          ]
        : []),
      ...(!specializationAligned
        ? [
            `The resume does not demonstrate the job's required specialization: ${requiredSpecializations.join(', ')}.`,
          ]
        : []),
    ],
    resume_evidence: evidence,
    recommendation: `${matchLevel}. ${potentialGap}`,
    model_used: MATCHING_VERSION,
    domain_match_score: domainCompatibilityScore,
    match_level: matchLevel,
    professional_function_match: functionCompatibility,
    role_match: roleAlignmentScore,
    critical_requirement_match: criticalCoverage,
    responsibility_match: Math.round((responsibilities.score / 15) * 100),
    functional_experience_match: functionalExperienceScore * 10,
    technical_match: job.technical_requirements.length
      ? Math.round((technical.score / 7) * 100)
      : 100,
    platform_match: platformScore ? 100 : 0,
    candidate_category: candidateCategory,
    professional_function: candidateFunction.primary,
    professional_function_label: candidateFunction.label,
    explanation: whyMatched,
    potential_gap: potentialGap,
    detailed_breakdown: {
      professionalFunction: functionScore,
      roleAlignment: roleAlignmentScore,
      critical: critical.score,
      responsibilities: responsibilities.score,
      functionalExperience: functionalExperienceScore,
      technical: technical.score,
      seniority: seniorityScore,
      platform: platformScore,
      industryRegulatory: contextual.score,
    },
    requirement_results: [
      ...job.critical_requirements.map((requirement) => ({
        requirement,
        importance: 'critical',
        status: critical.matched.includes(requirement)
          ? 'strong_match'
          : 'not_found',
        evidence: findEvidence(resume, requirement),
      })),
      ...job.important_requirements.map((requirement) => ({
        requirement,
        importance: 'important',
        status: important.matched.includes(requirement)
          ? 'strong_match'
          : 'not_found',
        evidence: findEvidence(resume, requirement),
      })),
      ...job.optional_requirements.map((requirement) => ({
        requirement,
        importance: 'optional',
        status: findEvidence(resume, requirement)
          ? 'strong_match'
          : 'not_found',
        evidence: findEvidence(resume, requirement),
      })),
    ],
  };
  const narrative = describeJobMatch(score);
  return { ...score, ...narrative, recommendation: `${matchLevel}. ${narrative.potential_gap}` };
}
