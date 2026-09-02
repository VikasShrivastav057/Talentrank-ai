import {
  classifyCareer,
  classifyJob,
  domainCompatibility,
  analyzeArchitectureOwnership,
  type CareerClassification,
} from './career-classifier.ts';
import type { CandidateProfile, CandidateScore } from './recruiting.ts';

export const MATCHING_VERSION = 'structured-evidence-v6';
export const JOB_ANALYSIS_VERSION = 'structured-jd-v6';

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
  };
}

function findEvidence(resume: string, requirement: string) {
  const definition = REQUIREMENTS.find((item) => item.name === requirement);
  if (!definition) return null;
  return (
    sentences(resume).find((line) => definition.aliases.test(line)) ?? null
  );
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
  const compatibility = domainCompatibility(
    candidateClassification,
    job.career_classification,
  );
  const critical = scoreRequirementSet(resume, job.critical_requirements, 20);
  const responsibilities = scoreRequirementSet(
    resume,
    unique(
      job.critical_requirements.filter(
        (requirement) => !job.technical_requirements.includes(requirement),
      ),
    ),
    15,
  );
  const technical = scoreRequirementSet(resume, job.technical_requirements, 10);
  const important = scoreRequirementSet(resume, job.important_requirements, 0);
  const contextual = scoreRequirementSet(
    resume,
    unique([...job.industry_requirements, ...job.regulatory_requirements]),
    5,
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
    : candidateClassification.roleType === job.role_type
      ? 15
      : job.role_type === 'individual-contributor' &&
          candidateClassification.roleType === 'architect'
        ? 9
        : roleDifference === 1
          ? 8
          : 3;
  const architectureScore =
    job.required_architecture_level >= 4
      ? candidateClassification.architectureOwnershipLevel >= 4 &&
        candidateClassification.architectStrength >= 75
        ? 10
        : candidateClassification.architectureOwnershipLevel === 3
          ? 4
          : 0
      : job.required_architecture_level === 3
        ? candidateClassification.architectureOwnershipLevel >= 3
          ? 10
          : 4
        : candidateClassification.architectureOwnershipLevel <= 3
          ? 10
          : 6;
  const experience = Number(
    candidate.relevant_experience || candidate.total_experience || 0,
  );
  const experienceScore = job.required_experience
    ? Math.round(5 * Math.min(1, experience / job.required_experience))
    : experience
      ? 5
      : 2;
  const domainScore = Math.round((Math.min(100, compatibility) / 100) * 20);
  let overall =
    domainScore +
    roleAlignmentScore +
    critical.score +
    responsibilities.score +
    architectureScore +
    technical.score +
    experienceScore +
    contextual.score;
  if (
    job.role_type === 'architect' &&
    candidateClassification.architectureOwnershipLevel < 4
  )
    overall = Math.min(69, overall);
  if (!specializationAligned) overall = Math.min(59, overall);
  if (compatibility < 55) overall = Math.min(35, overall);
  else if (compatibility < 70) overall = Math.min(69, overall);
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
  const matchLevel =
    overall >= 90
      ? 'Excellent Match'
      : overall >= 80
        ? 'Strong Match'
        : overall >= 70
          ? 'Good Match'
          : overall >= 60
            ? 'Potential Match'
            : 'Weak Match';
  return {
    overall_score: overall,
    must_have_score: critical.score,
    experience_score: architectureScore + experienceScore,
    project_score: responsibilities.score,
    preferred_score: technical.score,
    evidence_score: domainScore + contextual.score,
    matched_skills: matched,
    missing_skills: missing,
    strengths: evidence.slice(0, 8),
    gaps: [
      ...(compatibility < 70
        ? [`Professional-domain compatibility is ${compatibility}%.`]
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
    recommendation:
      compatibility < 55
        ? 'Exclude from the recommended shortlist because the resume does not demonstrate a compatible professional career domain.'
        : `${matchLevel}. Review the cited resume evidence and verify any missing critical requirements during screening.`,
    model_used: MATCHING_VERSION,
    domain_match_score: compatibility,
    match_level: matchLevel,
    detailed_breakdown: {
      domain: domainScore,
      roleAlignment: roleAlignmentScore,
      critical: critical.score,
      responsibilities: responsibilities.score,
      architectureRole: architectureScore,
      technical: technical.score,
      seniority: experienceScore,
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
}
