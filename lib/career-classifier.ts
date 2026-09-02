import {
  analyzeProfessionalFunction,
  type ProfessionalFunction,
} from './professional-function.ts';

export const CAREER_CLASSIFIER_VERSION = 'career-authoritative-role-v9';

type DomainDefinition = {
  id: string;
  label: string;
  role: string;
  title: RegExp;
  responsibility: RegExp;
  tools: RegExp;
  architecture?: RegExp;
  adjacent: string[];
};

const DOMAINS: DomainDefinition[] = [
  {
    id: 'cybersecurity',
    label: 'Cybersecurity / Security Architecture',
    role: 'Security Architect',
    title:
      /\b(?:cyber|information|data|cloud|enterprise|solution)?\s*security\s+(?:architect|engineer|consultant|lead|analyst)|\biam\s+architect\b/i,
    responsibility:
      /\b(?:architect(?:ed|ure)|designed|defined|established|governed|owned|led|implemented|configured|reviewed)\b.{0,90}\b(?:security|iam|identity|rbac|access control|authorization|cyber|threat|risk|nist|hipaa|security governance|security controls|data protection|zero trust|compliance|ping identity|pingfederate|pingaccess)\b|\b(?:security architecture|security design|identity governance|access-control framework|security strategy|threat model|regulatory compliance)\b/i,
    tools:
      /\b(?:iam|rbac|nist|hipaa|soc 2|iso 27001|purview|entra|okta|cyberark|ping identity|pingfederate|pingaccess|zero trust|cloud security|data security|security governance)\b/i,
    architecture:
      /\b(?:architected|security architecture|designed|defined|established|framework|standards|strategy|architecture review|governed)\b/i,
    adjacent: ['cloud_devops', 'enterprise_architecture'],
  },
  {
    id: 'quality_engineering',
    label: 'Quality Engineering / Software QA',
    role: 'Quality Engineering Lead',
    title:
      /\b(?:qa|quality assurance|quality engineer|test automation|sdet|software test|automation test)(?:\s+(?:engineer|analyst|lead|manager|architect|tester))?\b/i,
    responsibility:
      /\b(?:designed|built|developed|owned|led|executed|automated|planned|created)\b.{0,80}\b(?:test strategy|test plan|test cases|test automation|automation framework|regression testing|functional testing|integration testing|performance testing|api testing|defect management|quality engineering|uat|sit)\b|\b(?:selenium|playwright|cypress|testng|cucumber)\b.{0,70}\b(?:framework|automation|test|suite)\b/i,
    tools:
      /\b(?:selenium|playwright|cypress|testng|cucumber|webdriverio|tosca|appium|jmeter|postman|api testing|regression testing)\b/i,
    architecture:
      /\b(?:automation framework architecture|test architecture|quality strategy|qa strategy|led qa|managed qa)\b/i,
    adjacent: ['software_engineering'],
  },
  {
    id: 'software_engineering',
    label: 'Software Engineering',
    role: 'Software Engineer',
    title:
      /\b(?:software|full[- ]?stack|front[- ]?end|back[- ]?end|application|web|mobile)\s+(?:engineer|developer|architect)|\bdeveloper\b/i,
    responsibility:
      /\b(?:designed|developed|built|implemented|coded|programmed|deployed|refactored)\b.{0,80}\b(?:application|service|microservice|api|frontend|backend|feature|component|module|platform|system)\b/i,
    tools:
      /\b(?:java|javascript|typescript|python|c#|\.net|react|angular|vue|node\.js|spring|django|microservices)\b/i,
    architecture:
      /\b(?:software architect|solution design|system design|architecture|technical design)\b/i,
    adjacent: ['cloud_devops', 'quality_engineering', 'data_engineering'],
  },
  {
    id: 'data_engineering',
    label: 'Data Engineering / Data Architecture',
    role: 'Data Architect',
    title:
      /\b(?:data|analytics|database)\s+(?:architect|engineer|analyst|scientist)|\bbi\s+(?:architect|developer|analyst)\b/i,
    responsibility:
      /\b(?:designed|architected|built|developed|modeled|implemented|optimized)\b.{0,80}\b(?:data platform|data pipeline|data model|warehouse|lakehouse|etl|analytics|database|reporting|business intelligence)\b/i,
    tools:
      /\b(?:sql|snowflake|databricks|spark|kafka|etl|power bi|tableau|postgresql|oracle|data warehouse|data lake)\b/i,
    architecture:
      /\b(?:data architect|data architecture|data model|platform design|lakehouse architecture)\b/i,
    adjacent: ['ai_ml', 'software_engineering', 'enterprise_architecture'],
  },
  {
    id: 'ai_ml',
    label: 'Artificial Intelligence / Machine Learning',
    role: 'Machine Learning Engineer',
    title:
      /\b(?:machine learning|ml|ai|artificial intelligence|data science)\s+(?:engineer|architect|scientist|lead)|\bdata scientist\b/i,
    responsibility:
      /\b(?:trained|developed|deployed|evaluated|fine-tuned|built|designed)\b.{0,80}\b(?:model|machine learning|llm|neural|prediction|recommendation|computer vision|nlp|ai system)\b/i,
    tools:
      /\b(?:pytorch|tensorflow|scikit|mlflow|langchain|openai|machine learning|llm|nlp)\b/i,
    architecture:
      /\b(?:ai architect|ml architecture|model architecture|ai platform design)\b/i,
    adjacent: ['data_engineering', 'software_engineering'],
  },
  {
    id: 'cloud_devops',
    label: 'Cloud / DevOps / Platform Engineering',
    role: 'Cloud Architect',
    title:
      /\b(?:cloud|devops|platform|site reliability|sre)\s+(?:architect|engineer|consultant|lead)|\bsolutions architect\b/i,
    responsibility:
      /\b(?:designed|architected|built|implemented|automated|operated|migrated)\b.{0,80}\b(?:cloud|infrastructure|platform|deployment|ci\/cd|container|kubernetes|reliability|observability)\b/i,
    tools:
      /\b(?:aws|azure|google cloud|kubernetes|docker|terraform|jenkins|devops|ci\/cd|ansible)\b/i,
    architecture:
      /\b(?:cloud architect|cloud architecture|platform architecture|infrastructure design|landing zone)\b/i,
    adjacent: [
      'cybersecurity',
      'software_engineering',
      'enterprise_architecture',
    ],
  },
  {
    id: 'enterprise_architecture',
    label: 'Enterprise / Solution Architecture',
    role: 'Enterprise Architect',
    title: /\b(?:enterprise|solution|solutions|technology)\s+architect\b/i,
    responsibility:
      /\b(?:defined|designed|architected|governed|established|led)\b.{0,90}\b(?:enterprise architecture|solution architecture|target architecture|roadmap|standards|capability model|architecture governance|technology strategy)\b/i,
    tools:
      /\b(?:togaf|archimate|enterprise architecture|solution design|reference architecture)\b/i,
    architecture:
      /\b(?:enterprise architect|solution architect|architecture governance|reference architecture|target architecture)\b/i,
    adjacent: [
      'cybersecurity',
      'cloud_devops',
      'data_engineering',
      'software_engineering',
    ],
  },
  {
    id: 'salesforce',
    label: 'Salesforce / CRM',
    role: 'Salesforce Professional',
    title:
      /\bsalesforce\s+(?:(?:technical |solution )?architect|developer|consultant|administrator|admin|engineer|lead|qa(?: engineer| lead)?|test(?:er| engineer| lead)?|business analyst|functional consultant)\b/i,
    responsibility:
      /\b(?:designed|architected|configured|developed|implemented|integrated)\b.{0,80}\b(?:salesforce|sales cloud|service cloud|experience cloud|apex|lightning|lwc|crm)\b/i,
    tools:
      /\b(?:salesforce|sales cloud|service cloud|experience cloud|apex|lwc|soql|crm)\b/i,
    architecture:
      /\b(?:salesforce architect|solution architecture|technical architecture|platform design)\b/i,
    adjacent: ['software_engineering', 'enterprise_architecture'],
  },
  {
    id: 'business_analysis',
    label: 'Business Analysis',
    role: 'Business Analyst',
    title: /\b(?:business|systems|functional)\s+analyst\b/i,
    responsibility:
      /\b(?:elicited|gathered|documented|analyzed|translated|facilitated|modeled)\b.{0,80}\b(?:requirements|business process|user stories|acceptance criteria|stakeholder needs|process improvement)\b/i,
    tools:
      /\b(?:requirements|user stories|business process|bpmn|visio|jira|confluence)\b/i,
    adjacent: ['project_management', 'product_management'],
  },
  {
    id: 'project_management',
    label: 'Project / Program Management',
    role: 'Program Manager',
    title: /\b(?:project|program|delivery)\s+manager|\bpmo\b/i,
    responsibility:
      /\b(?:managed|led|planned|coordinated|delivered|tracked|governed)\b.{0,80}\b(?:project|program|portfolio|timeline|budget|milestone|delivery|risk|stakeholder)\b/i,
    tools:
      /\b(?:pmp|project management|program management|pmo|ms project|smartsheet)\b/i,
    adjacent: ['business_analysis', 'product_management'],
  },
  {
    id: 'product_management',
    label: 'Product Management',
    role: 'Product Manager',
    title:
      /\b(?:product owner|product manager|product lead|product director)\b/i,
    responsibility:
      /\b(?:owned|defined|prioritized|launched|managed|developed)\b.{0,80}\b(?:product strategy|roadmap|backlog|product requirements|customer discovery|go-to-market|product vision)\b/i,
    tools:
      /\b(?:product roadmap|backlog|product strategy|a\/b testing|product analytics)\b/i,
    adjacent: [
      'business_analysis',
      'project_management',
      'software_engineering',
    ],
  },
  {
    id: 'power_platform',
    label: 'Microsoft Power Platform',
    role: 'Power Platform Engineer',
    title:
      /\b(?:power platform|power apps|power automate)\s+(?:architect|developer|consultant|engineer)\b/i,
    responsibility:
      /\b(?:designed|developed|built|implemented|configured)\b.{0,80}\b(?:power apps|power automate|power platform|dataverse|canvas app|model-driven app)\b/i,
    tools:
      /\b(?:power apps|power automate|power platform|dataverse|power pages)\b/i,
    architecture:
      /\b(?:power platform architect|solution architecture|platform governance)\b/i,
    adjacent: ['software_engineering', 'business_analysis'],
  },
  {
    id: 'dynamics_365',
    label: 'Microsoft Dynamics 365 / CRM',
    role: 'Dynamics 365 Consultant',
    title:
      /\b(?:dynamics 365|d365)\s+(?:architect|developer|consultant|engineer|analyst)\b/i,
    responsibility:
      /\b(?:designed|developed|configured|implemented|integrated)\b.{0,80}\b(?:dynamics 365|d365|finance and operations|customer engagement|dataverse)\b/i,
    tools:
      /\b(?:dynamics 365|d365|x\+\+|finance and operations|customer engagement)\b/i,
    architecture:
      /\b(?:dynamics 365 architect|solution architecture|technical architecture)\b/i,
    adjacent: ['power_platform', 'enterprise_architecture'],
  },
  {
    id: 'database',
    label: 'Database Engineering / Administration',
    role: 'Database Engineer',
    title:
      /\b(?:database|oracle|sql server|postgresql)\s+(?:architect|administrator|engineer|developer)|\bdba\b/i,
    responsibility:
      /\b(?:designed|administered|optimized|tuned|migrated|secured)\b.{0,80}\b(?:database|schema|sql server|oracle|postgresql|replication|backup)\b/i,
    tools:
      /\b(?:oracle|sql server|postgresql|mysql|pl\/sql|t-sql|database administration)\b/i,
    architecture:
      /\b(?:database architect|database architecture|schema design)\b/i,
    adjacent: ['data_engineering'],
  },
  {
    id: 'networking',
    label: 'Network Engineering',
    role: 'Network Engineer',
    title:
      /\b(?:network|networking)\s+(?:architect|engineer|administrator|consultant)\b/i,
    responsibility:
      /\b(?:designed|implemented|configured|operated|secured)\b.{0,80}\b(?:network|routing|switching|firewall|wan|lan|sd-wan)\b/i,
    tools: /\b(?:cisco|routing|switching|firewall|wan|lan|sd-wan|vpn)\b/i,
    architecture:
      /\b(?:network architect|network architecture|network design)\b/i,
    adjacent: ['cloud_devops', 'cybersecurity'],
  },
  {
    id: 'integration',
    label: 'Integration / Middleware',
    role: 'Integration Engineer',
    title:
      /\b(?:integration|middleware|api)\s+(?:architect|engineer|developer|consultant)\b/i,
    responsibility:
      /\b(?:designed|developed|implemented|integrated)\b.{0,80}\b(?:integration|middleware|api gateway|message broker|esb|event-driven)\b/i,
    tools: /\b(?:mulesoft|boomi|kafka|api gateway|middleware|esb)\b/i,
    architecture:
      /\b(?:integration architect|integration architecture|api architecture)\b/i,
    adjacent: ['software_engineering', 'cloud_devops'],
  },
  {
    id: 'it_support',
    label: 'IT Support / End User Computing',
    role: 'IT Support Specialist',
    title:
      /\b(?:it support|help desk|service desk|desktop support|systems support)\s*(?:engineer|analyst|specialist|technician)?\b/i,
    responsibility:
      /\b(?:supported|resolved|troubleshot|administered|maintained)\b.{0,80}\b(?:end users|incidents|tickets|desktop|laptop|workstation|service desk)\b/i,
    tools:
      /\b(?:service desk|active directory|intune|ticketing|desktop support)\b/i,
    adjacent: ['cloud_devops'],
  },
  {
    id: 'other_technology',
    label: 'Other Technology',
    role: 'Technology Professional',
    title: /$a/,
    responsibility: /$a/,
    tools: /$a/,
    adjacent: [],
  },
];

export type CareerClassification = {
  version: string;
  primaryDomainId: string;
  primaryDomain: string;
  primaryRole: string;
  roleCluster: string;
  relatedRoles: string[];
  domainStrengths: Array<{ domainId: string; domain: string; score: number }>;
  architectureLevel: 'architect' | 'lead' | 'practitioner';
  confidence: number;
  primaryRoleConfidence: number;
  architectureOwnershipLevel: 0 | 1 | 2 | 3 | 4 | 5;
  developerStrength: number;
  architectStrength: number;
  seniority: 'entry' | 'professional' | 'senior' | 'lead' | 'principal';
  leadershipLevel: 'individual' | 'team-lead' | 'multi-team' | 'enterprise';
  roleType: 'individual-contributor' | 'technical-lead' | 'architect';
  classificationReasons: string[];
  specializations: string[];
  roleStrengths: Record<string, number>;
  handsOnLevel: 'limited' | 'working' | 'strong' | 'expert';
  careerDirection: string;
  professionalSummary: string;
  domainExperience: Array<{ domain: string; estimatedYears: number }>;
  skillContexts: Array<{
    skill: string;
    estimatedYears: number | null;
    recency: string;
    proficiency: string;
    usageContext: string;
    evidence: string;
  }>;
  employmentHistory: Array<{
    title: string;
    company: string;
    dates: string;
    responsibilities: string[];
    technologies: string[];
    leadership: string[];
    architecture: string[];
    handsOn: string[];
  }>;
  industries: string[];
  regulatoryKnowledge: string[];
  professionalFunction: ProfessionalFunction;
  professionalFunctionLabel: string;
  secondaryProfessionalFunctions: ProfessionalFunction[];
  professionalFunctionConfidence: number;
  functionalExperienceYears: number;
};

type SalesforceRoleAnalysis = {
  role: string;
  ownership: ArchitectureOwnership;
  strengths: Record<string, number>;
  reasons: string[];
};

const SPECIALIZATION_SIGNALS: Array<[string, RegExp]> = [
  ['MuleSoft', /\b(?:mulesoft|anypoint|cloudhub)\b/i],
  ['SailPoint IAM', /\b(?:sailpoint|identityiq|identitynow)\b/i],
  ['Ping Identity', /\b(?:ping identity|pingfederate|pingaccess|pingone)\b/i],
  ['ServiceNow', /\bservicenow\b/i],
  ['SAP SuccessFactors', /\b(?:successfactors|sap hcm)\b/i],
  ['SAP FICO', /\bsap\b.{0,30}\b(?:fico|fi\/co|finance and controlling)\b/i],
  ['Oracle Fusion HCM', /\b(?:oracle fusion hcm|oracle cloud hcm)\b/i],
  [
    'Workday Integration',
    /\bworkday\b.{0,50}\b(?:integration|studio|eib|core connector)\b/i,
  ],
  ['Snowflake', /\bsnowflake\b/i],
  ['Databricks', /\bdatabricks\b/i],
  [
    'Azure Data',
    /\bazure\b.{0,50}\b(?:data factory|synapse|data lake|data engineering)\b/i,
  ],
  ['Power BI', /\bpower bi\b/i],
  ['Microsoft Fabric', /\bmicrosoft fabric\b/i],
  ['Salesforce CPQ', /\b(?:salesforce )?cpq\b/i],
  ['Salesforce', /\bsalesforce\b/i],
  ['Azure DevOps', /\bazure devops\b/i],
  ['AWS', /\baws\b/i],
  ['Mainframe COBOL', /\b(?:cobol|jcl|cics|mainframe)\b/i],
  ['Informatica MDM', /\binformatica\b.{0,40}\bmdm\b/i],
  ['Informatica', /\binformatica\b/i],
  ['Oracle', /\boracle\b/i],
];

function discoverSpecializations(text: string) {
  return SPECIALIZATION_SIGNALS.filter(([, pattern]) => pattern.test(text)).map(
    ([name]) => name,
  );
}

function scoreSalesforceSegments(text: string, pattern: RegExp, points = 16) {
  return Math.min(
    100,
    weightedSegments(text).filter((segment) => pattern.test(segment.text))
      .length * points,
  );
}

function analyzeSalesforceRole(
  text: string,
  currentTitle: string,
  experience: number,
): SalesforceRoleAnalysis {
  const combined = `${currentTitle}\n${text}`;
  const developerPattern =
    /\b(?:apex|lwc|lightning web components?|aura|triggers?|batch apex|scheduled apex|soql|sosl|platform events?|visualforce|custom objects?|rest|soap|feature development|bug fix(?:ing)?|unit test(?:ing)?|git|copado|gearset|sandbox|ci\/cd)\b/i;
  const developerActionPattern =
    /\b(?:developed|coded|programmed|implemented|built|debugged|fixed|deployed|maintained)\b.{0,100}\b(?:salesforce|apex|lwc|aura|trigger|flow|api|integration|feature|component|code)\b/i;
  const leadPattern =
    /\b(?:technical lead|lead developer|led (?:a |the )?(?:salesforce )?development team|mentored developers?|code reviews?|reviewed pull requests?|technical design|solution design)\b/i;
  const architectOwnershipPattern =
    /\b(?:own(?:ed|s|ing)?|define(?:d|s|ing)?|establish(?:ed|es|ing)?|create(?:d|s|ing)?|govern(?:ed|s|ing)?|approve(?:d|s|ing)?|direct(?:ed|s|ing)?|lead(?:s|ing)?|led)\b.{0,120}\b(?:enterprise|multi-cloud|cross-system|target-state|reference|integration|security|identity|data|deployment|platform|solution|salesforce)\b.{0,80}\b(?:architecture|architectural design|sharing model|environment strategy|governance|standards|roadmap|patterns?|non-functional requirements?|nfrs?)\b|\b(?:define(?:d|s|ing)?|own(?:ed|s|ing)?|establish(?:ed|es|ing)?|create(?:d|s|ing)?)\b.{0,120}\b(?:salesforce )?(?:security architecture|sharing model|identity architecture|data architecture|environment strategy|platform governance|reference architecture|target-state architecture|architecture standards)\b/i;
  const enterprisePattern =
    /\b(?:enterprise(?:-wide)?|multi-cloud|across multiple (?:teams|systems|clouds|applications)|architecture review board|multiple development teams|architecture authority|platform selection|product selection|target-state|reference architecture|non-functional requirements?|nfrs?|scalability|availability|enterprise systems)\b/i;
  const moduleDesignPattern =
    /\b(?:designed|built|developed|implemented)\b.{0,90}\b(?:lwc|aura|apex framework|component|module|flow|trigger|rest api|soap api|integration)\b/i;
  const qaPattern =
    /\b(?:salesforce testing|qa engineer|qa lead|quality assurance|test automation|selenium|regression testing|api testing|test cases?|test plan|defect management|uat|sit)\b/i;
  const businessAnalystPattern =
    /\b(?:business analyst|requirements gathering|elicited requirements|user stories|acceptance criteria|process mapping|stakeholder workshops?|business process analysis|gap analysis)\b/i;
  const adminPattern =
    /\b(?:salesforce administrator|salesforce admin|user administration|profiles and permission sets|permission sets|roles and profiles|reports and dashboards|workflow rules|validation rules|data loader|user support)\b/i;
  const functionalPattern =
    /\b(?:functional consultant|functional design|configured sales cloud|configured service cloud|business process|requirements workshops?|stakeholder workshops?|solution workshops?|declarative configuration)\b/i;
  const items = weightedSegments(text);
  const architectEvidence = items
    .filter((segment) => architectOwnershipPattern.test(segment.text))
    .map((segment) => segment.text);
  const enterpriseEvidence = items
    .filter((segment) => enterprisePattern.test(segment.text))
    .map((segment) => segment.text);
  const moduleEvidence = items
    .filter((segment) => moduleDesignPattern.test(segment.text))
    .map((segment) => segment.text);
  const developerEvidence = items
    .filter(
      (segment) =>
        developerActionPattern.test(segment.text) ||
        developerPattern.test(segment.text),
    )
    .map((segment) => segment.text);
  const leadSignalCount = countMatches(text, leadPattern);
  let ownershipLevel: 0 | 1 | 2 | 3 | 4 | 5 = 0;
  if (architectEvidence.length >= 4 && enterpriseEvidence.length >= 2)
    ownershipLevel = 5;
  else if (architectEvidence.length >= 2 && enterpriseEvidence.length >= 1)
    ownershipLevel = 4;
  else if (leadSignalCount >= 2) ownershipLevel = 3;
  else if (moduleEvidence.length >= 2) ownershipLevel = 2;
  else if (developerEvidence.length) ownershipLevel = 1;
  const architectStrength = Math.min(
    100,
    architectEvidence.length * 28 +
      enterpriseEvidence.length * 14 +
      (ownershipLevel >= 4 ? 12 : 0),
  );
  const developerStrength = Math.min(
    100,
    developerEvidence.length * 15 +
      moduleEvidence.length * 8 +
      (/\b(?:salesforce )?developer\b/i.test(currentTitle) ? 24 : 0),
  );
  const strengths = {
    developer: developerStrength,
    technicalLead: Math.min(
      100,
      leadSignalCount * 24 +
        moduleEvidence.length * 7 +
        (/\b(?:technical lead|lead developer)\b/i.test(currentTitle) ? 30 : 0),
    ),
    architect: architectStrength,
    administrator: Math.min(
      100,
      scoreSalesforceSegments(combined, adminPattern, 22) +
        (/\bsalesforce (?:administrator|admin)\b/i.test(currentTitle) ? 30 : 0),
    ),
    functionalConsultant: Math.min(
      100,
      scoreSalesforceSegments(combined, functionalPattern, 20) +
        (/\bfunctional consultant\b/i.test(currentTitle) ? 30 : 0),
    ),
    qa: Math.min(
      100,
      scoreSalesforceSegments(combined, qaPattern, 20) +
        (/\b(?:qa|test|quality)\b/i.test(currentTitle) ? 32 : 0),
    ),
    businessAnalyst: Math.min(
      100,
      scoreSalesforceSegments(combined, businessAnalystPattern, 22) +
        (/\bbusiness analyst\b/i.test(currentTitle) ? 32 : 0),
    ),
  };
  const ownership: ArchitectureOwnership = {
    level: ownershipLevel,
    architectStrength,
    developerStrength,
    strongEvidence: architectEvidence.slice(0, 8),
    componentEvidence: moduleEvidence.slice(0, 8),
    reasons: [
      developerEvidence.length
        ? `${developerEvidence.length} Salesforce implementation evidence item${developerEvidence.length === 1 ? '' : 's'} found.`
        : 'Limited Salesforce implementation evidence found.',
      leadSignalCount
        ? `${leadSignalCount} technical leadership signal${leadSignalCount === 1 ? '' : 's'} found.`
        : 'No repeated Salesforce technical-lead ownership found.',
      architectEvidence.length >= 2 && enterpriseEvidence.length >= 1
        ? 'Repeated Salesforce architecture ownership with enterprise scope was demonstrated.'
        : 'Salesforce architecture ownership gate was not met.',
    ],
  };
  const senior =
    experience >= 7 ||
    /\b(?:senior|lead|principal|staff)\b/i.test(currentTitle);
  const architectAllowed = ownershipLevel >= 4 && architectStrength >= 75;
  let role = 'Salesforce Professional';
  if (architectAllowed) role = 'Salesforce Architect';
  else if (
    /\b(?:salesforce )?cpq\b/i.test(combined) &&
    (!/\b(?:salesforce )?developer\b/i.test(currentTitle) ||
      developerStrength < 50)
  )
    role = senior
      ? 'Senior Salesforce CPQ Consultant'
      : 'Salesforce CPQ Consultant';
  else if (
    strengths.qa >= 50 &&
    strengths.qa >= Math.max(strengths.developer, strengths.businessAnalyst)
  )
    role = /\blead|manager\b/i.test(currentTitle)
      ? 'Salesforce QA Lead'
      : 'Salesforce QA Engineer';
  else if (
    strengths.businessAnalyst >= 50 &&
    strengths.businessAnalyst >= strengths.developer
  )
    role = senior
      ? 'Senior Salesforce Business Analyst'
      : 'Salesforce Business Analyst';
  else if (
    strengths.administrator >= 50 &&
    strengths.administrator > strengths.developer
  )
    role = senior
      ? 'Senior Salesforce Administrator'
      : 'Salesforce Administrator';
  else if (
    strengths.functionalConsultant >= 50 &&
    strengths.functionalConsultant > strengths.developer
  )
    role = senior
      ? 'Senior Salesforce Functional Consultant'
      : 'Salesforce Functional Consultant';
  else if (
    (strengths.technicalLead >= 60 && strengths.developer >= 35) ||
    (/\b(?:salesforce )?technical lead\b/i.test(currentTitle) &&
      developerEvidence.length > 0)
  )
    role = 'Salesforce Technical Lead';
  else if (strengths.developer >= 25)
    role = senior ? 'Senior Salesforce Developer' : 'Salesforce Developer';
  else if (strengths.functionalConsultant >= 30) role = 'Salesforce Consultant';
  return { role, ownership, strengths, reasons: ownership.reasons };
}

function marketRole(
  domainId: string,
  text: string,
  currentTitle: string,
  experience: number,
  ownership: ArchitectureOwnership,
) {
  const specializations = discoverSpecializations(text);
  const specialization = specializations[0] ?? '';
  const senior =
    experience >= 7 ||
    /\b(?:senior|lead|principal|staff)\b/i.test(currentTitle);
  const prefix =
    senior &&
    !/\b(?:senior|lead|principal|manager|director)\b/i.test(specialization)
      ? 'Senior '
      : '';
  const architect = ownership.level >= 4 && ownership.architectStrength >= 75;
  const recentTitle = currentTitle
    .replace(/\s+/g, ' ')
    .replace(/[^a-zA-Z0-9+#./& -]/g, '')
    .trim();
  const specificTitle =
    /\b(?:developer|engineer|architect|consultant|analyst|administrator|dba|manager|scrum master|product owner|tester|scientist)\b/i.test(
      recentTitle,
    ) &&
    !/^(?:senior |lead |principal )?(?:consultant|engineer|developer|architect|analyst)$/i.test(
      recentTitle,
    );
  if (specificTitle) {
    if (!/\barchitect\b/i.test(recentTitle) || architect) return recentTitle;
    return recentTitle.replace(
      /\barchitect\b/i,
      ownership.level >= 3 ? 'Technical Lead' : 'Engineer',
    );
  }
  const functional =
    /\b(?:functional|configuration|configured|business process|requirements|workshops?|stakeholders?)\b/i.test(
      text,
    );
  const development =
    /\b(?:developed|coded|programmed|implemented|apex|cobol|java|spring|api development)\b/i.test(
      text,
    );
  const operations =
    /\b(?:soc analyst|siem|incident response|security operations|threat monitoring)\b/i.test(
      text,
    );
  if (operations) return senior ? 'Senior SOC Analyst' : 'SOC Analyst';
  if (architect)
    return `${specialization || domainLabelRole(domainId)} Architect`.replace(
      / Architect Architect$/,
      ' Architect',
    );
  if (specialization) {
    if (/SailPoint IAM|Ping Identity/.test(specialization))
      return `${prefix}${specialization} Engineer`;
    if (
      /Azure DevOps/.test(specialization) &&
      /\b(?:devops|ci\/cd|terraform|kubernetes)\b/i.test(text)
    )
      return `${prefix}Azure DevOps Engineer`;
    if (
      /AWS/.test(specialization) &&
      /\b(?:devops|ci\/cd|terraform|kubernetes)\b/i.test(text)
    )
      return `${prefix}AWS DevOps Engineer`;
    if (/Snowflake|Databricks/.test(specialization))
      return `${prefix}${specialization} Data Engineer`;
    if (/Azure Data/.test(specialization))
      return `${prefix}Azure Data Engineer`;
    if (/Power BI/.test(specialization)) return `${prefix}Power BI Developer`;
    if (/Mainframe COBOL/.test(specialization))
      return `${prefix}Mainframe COBOL Developer`;
    if (
      /SAP|Oracle Fusion HCM|ServiceNow/.test(specialization) &&
      functional &&
      !development
    )
      return `${prefix}${specialization} Consultant`;
    if (/Workday Integration/.test(specialization))
      return `${prefix}Workday Integration Consultant`;
    if (/MuleSoft|Informatica/.test(specialization))
      return `${prefix}${specialization} Developer`;
    if (/Salesforce CPQ/.test(specialization))
      return `${prefix}Salesforce CPQ Consultant`;
    return `${prefix}${specialization} ${development ? 'Developer' : 'Consultant'}`;
  }
  return '';
}

function domainLabelRole(domainId: string) {
  return (
    DOMAINS.find((domain) => domain.id === domainId)
      ?.label.split('/')[0]
      .trim() ?? 'Technology'
  );
}

function countMatches(text: string, pattern: RegExp) {
  const flags = pattern.flags.includes('g')
    ? pattern.flags
    : `${pattern.flags}g`;
  return [...text.matchAll(new RegExp(pattern.source, flags))].length;
}

function weightedSegments(text: string) {
  const parts = text
    .split(/\n|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 18);
  return parts.map((part, index) => ({
    text: part,
    weight:
      index < parts.length * 0.35
        ? 1.35
        : index < parts.length * 0.7
          ? 1
          : 0.72,
  }));
}

export type ArchitectureOwnership = {
  level: 0 | 1 | 2 | 3 | 4 | 5;
  architectStrength: number;
  developerStrength: number;
  strongEvidence: string[];
  componentEvidence: string[];
  reasons: string[];
};

export function analyzeArchitectureOwnership(
  text: string,
  title = '',
): ArchitectureOwnership {
  const items = weightedSegments(text);
  const enterprisePattern =
    /\b(?:enterprise(?:[- ]wide)?|cross[- ]system|across (?:organizational boundaries|multiple systems|teams|applications)|target[- ]state|reference architecture|architecture roadmap|architecture governance|architecture review(?: board)?|architectural principles|architecture standards|technology selection|platform selection|non[- ]functional requirements?|nfrs?|scalability,? reliability|availability architecture|multiple (?:applications|systems|teams)|[3-9]\+ (?:applications|systems|teams))\b/i;
  const ownershipPattern =
    /\b(?:own(?:ed|s|ing)?|define(?:d|s|ing)?|establish(?:ed|es|ing)?|create(?:d|s|ing)?|govern(?:ed|s|ing)?|set|approve(?:d|s|ing)?|direct(?:ed|s|ing)?|lead(?:s|ing)?|led)\b.{0,100}\b(?:enterprise|solution|system|application|platform|integration|cloud|security|data|deployment|technical)?\s*architecture|\b(?:establish(?:ed|es|ing)?|define(?:d|s|ing)?|create(?:d|s|ing)?)\b.{0,100}\b(?:standards|principles|reference architecture|roadmap|patterns|architecture decisions?)\b/i;
  const solutionPattern =
    /\b(?:led|owned|defined|designed)\b.{0,90}\b(?:solution design|system design|technical design|integration design|distributed system)\b|\btechnical lead\b/i;
  const componentPattern =
    /\b(?:designed|developed|built|implemented)\b.{0,80}\b(?:rest APIs?|database schema|tables|modules?|components?|microservices?|user interfaces?|design patterns?)\b|\b(?:code review|mentored developers?|worked with architects?|contributed to technical design)\b/i;
  const implementationPattern =
    /\b(?:coded|developed|implemented|debugged|fixed|tested|deployed|maintained|optimized|programmed)\b.{0,80}\b(?:application|service|api|feature|module|code|software|system)\b/i;
  const strongEvidence = items
    .filter((item) => ownershipPattern.test(item.text))
    .map((item) => item.text);
  const enterpriseEvidence = items
    .filter((item) => enterprisePattern.test(item.text))
    .map((item) => item.text);
  const solutionEvidence = items
    .filter((item) => solutionPattern.test(item.text))
    .map((item) => item.text);
  const componentEvidence = items
    .filter((item) => componentPattern.test(item.text))
    .map((item) => item.text);
  const implementationEvidence = items
    .filter((item) => implementationPattern.test(item.text))
    .map((item) => item.text);
  const repeatedOwnership = strongEvidence.length >= 2;
  const hasEnterpriseScope = enterpriseEvidence.length >= 2;
  let level: 0 | 1 | 2 | 3 | 4 | 5 = 0;
  if (strongEvidence.length >= 4 && hasEnterpriseScope) level = 5;
  else if (repeatedOwnership && enterpriseEvidence.length >= 1) level = 4;
  else if (
    solutionEvidence.length >= 2 ||
    (strongEvidence.length >= 1 && /\barchitect\b/i.test(title))
  )
    level = 3;
  else if (componentEvidence.length >= 2) level = 2;
  else if (implementationEvidence.length || componentEvidence.length) level = 1;
  const architectStrength = Math.min(
    100,
    strongEvidence.length * 26 +
      enterpriseEvidence.length * 15 +
      solutionEvidence.length * 6 +
      (level >= 4 ? 15 : 0),
  );
  const developerStrength = Math.min(
    100,
    implementationEvidence.length * 12 +
      componentEvidence.length * 7 +
      (/(?:developer|software engineer|programmer)/i.test(title) ? 22 : 0),
  );
  const reasons = [
    implementationEvidence.length
      ? `${implementationEvidence.length} hands-on implementation responsibility${implementationEvidence.length === 1 ? '' : 'ies'} found.`
      : 'Limited hands-on implementation evidence found.',
    componentEvidence.length
      ? `${componentEvidence.length} component or module design signal${componentEvidence.length === 1 ? '' : 's'} found.`
      : 'No repeated component-design responsibility found.',
    repeatedOwnership
      ? `${strongEvidence.length} repeated architecture-ownership statements found.`
      : 'Repeated architecture ownership was not demonstrated.',
    hasEnterpriseScope
      ? 'Cross-system or enterprise architecture scope was demonstrated.'
      : 'Enterprise-wide or cross-system decision scope was not demonstrated.',
  ];
  return {
    level,
    architectStrength,
    developerStrength,
    strongEvidence: strongEvidence.slice(0, 8),
    componentEvidence: componentEvidence.slice(0, 8),
    reasons,
  };
}

function inferredExperience(text: string) {
  return Math.min(
    50,
    Number(text.match(/(\d+(?:\.\d+)?)\+?\s*(?:years|yrs)/i)?.[1] ?? 0),
  );
}

function softwareRole(
  text: string,
  title: string,
  experience: number,
  ownership: ArchitectureOwnership,
) {
  const senior =
    experience >= 7 || /\b(?:senior|lead|principal|staff)\b/i.test(title);
  if (ownership.level >= 4 && ownership.architectStrength >= 75)
    return 'Software Architect';
  if (
    /\btechnical lead\b/i.test(title) ||
    (ownership.level === 3 && /\b(?:lead|mentor|guided|managed)\b/i.test(text))
  )
    return 'Technical Lead';
  const prefix = senior ? 'Senior ' : '';
  if (
    /\bjava\b/i.test(text) &&
    /\b(?:spring|spring boot|j2ee|java developer)\b/i.test(text)
  )
    return `${prefix}Java Developer`;
  if (/\b(?:c#|\.net|asp\.net)\b/i.test(text)) return `${prefix}.NET Developer`;
  if (
    /\bpython\b/i.test(text) &&
    /\b(?:django|flask|fastapi|python developer)\b/i.test(text)
  )
    return `${prefix}Python Developer`;
  if (/\bfull[- ]?stack\b/i.test(`${title} ${text.slice(0, 2500)}`))
    return `${prefix}Full-Stack Developer`;
  if (/\b(?:backend|microservices?|server-side)\b/i.test(`${title} ${text}`))
    return `${prefix}Backend Developer`;
  if (/\b(?:frontend|react|angular|vue)\b/i.test(`${title} ${text}`))
    return `${prefix}Frontend Developer`;
  return `${prefix}Software Engineer`;
}

function nonSoftwareRole(
  domain: DomainDefinition,
  ownership: ArchitectureOwnership,
  title: string,
) {
  const architectAllowed =
    ownership.level >= 4 && ownership.architectStrength >= 75;
  if (architectAllowed) return domain.role;
  const roles: Record<string, string> = {
    cybersecurity: /\b(?:lead|principal|manager)\b/i.test(title)
      ? 'Security Engineering Lead'
      : 'Security Engineer',
    data_engineering: /\b(?:lead|principal|manager)\b/i.test(title)
      ? 'Lead Data Engineer'
      : 'Data Engineer',
    cloud_devops: /\b(?:lead|principal|manager)\b/i.test(title)
      ? 'Cloud Engineering Lead'
      : 'Cloud Engineer',
    enterprise_architecture:
      ownership.level >= 3 ? 'Technical Lead' : 'Senior Software Engineer',
    salesforce: /\bdeveloper\b/i.test(title)
      ? 'Salesforce Developer'
      : 'Salesforce Consultant',
    power_platform: 'Power Platform Engineer',
    dynamics_365: 'Dynamics 365 Consultant',
    integration:
      ownership.level >= 3
        ? 'Integration Technical Lead'
        : 'Integration Engineer',
    database: 'Database Engineer',
    quality_engineering: /\b(?:lead|manager)\b/i.test(title)
      ? 'Quality Engineering Lead'
      : 'QA Engineer',
  };
  return roles[domain.id] ?? domain.role.replace(/Architect$/i, 'Engineer');
}

function specialtyRoles(
  domainId: string,
  text: string,
  primaryRole: string,
  ownership: ArchitectureOwnership,
) {
  const roles: string[] = [];
  const add = (condition: boolean, role: string) => {
    if (condition && role !== primaryRole) roles.push(role);
  };
  if (domainId === 'cybersecurity') {
    add(
      ownership.level >= 4 &&
        /\bdata security|data protection|purview|row-level security\b/i.test(
          text,
        ),
      'Data Security Architect',
    );
    add(
      ownership.level >= 4 &&
        /\biam|identity|rbac|access control|authorization\b/i.test(text),
      'IAM Architect',
    );
    add(
      ownership.level >= 4 &&
        /\bcloud security|azure security|aws security\b/i.test(text),
      'Cloud Security Architect',
    );
    add(ownership.level >= 4, 'Cybersecurity Architect');
    add(
      ownership.level < 4 &&
        /\biam|identity|rbac|access control|authorization\b/i.test(text),
      'IAM Security Engineer',
    );
  } else if (domainId === 'quality_engineering') {
    add(
      /\bautomation framework|selenium|playwright|cypress\b/i.test(text),
      ownership.level >= 4
        ? 'QA Automation Architect'
        : 'QA Automation Engineer',
    );
    add(/\bapi testing|postman\b/i.test(text), 'API Test Engineer');
  } else if (domainId === 'data_engineering') {
    add(
      ownership.level >= 4 && /\bwarehouse|lakehouse|data model\b/i.test(text),
      'Data Architect',
    );
    add(
      ownership.level >= 4 && /\bpower bi|tableau|analytics\b/i.test(text),
      'Analytics Architect',
    );
  } else if (domainId === 'cloud_devops') {
    add(
      ownership.level >= 4 && /\bkubernetes|platform|sre\b/i.test(text),
      'Platform Architect',
    );
    add(
      ownership.level >= 4 && /\bdevops|ci\/cd|terraform\b/i.test(text),
      'DevOps Architect',
    );
  } else if (domainId === 'software_engineering') {
    add(
      ownership.level >= 4 && ownership.architectStrength >= 75,
      'Software Architect',
    );
    add(ownership.level === 3, 'Technical Lead');
    add(/\bfull[- ]?stack\b/i.test(text), 'Full-Stack Engineer');
    add(/\bjava\b/i.test(text) && /\bspring\b/i.test(text), 'Java Developer');
    add(/\b(?:backend|microservices?)\b/i.test(text), 'Backend Engineer');
  } else if (domainId === 'salesforce') {
    add(
      ownership.level >= 4 && /\bapex|lwc|technical\b/i.test(text),
      'Salesforce Technical Architect',
    );
    add(
      ownership.level >= 4 &&
        /\bsales cloud|service cloud|experience cloud\b/i.test(text),
      'Salesforce Solution Architect',
    );
  }
  return [...new Set(roles)].slice(0, 3);
}

const CONTEXTUAL_SKILLS: Array<[string, RegExp]> = [
  ['Salesforce', /\bsalesforce\b/i],
  ['Apex', /\bapex\b/i],
  ['LWC', /\b(?:lwc|lightning web components?)\b/i],
  ['Aura', /\baura\b/i],
  ['SOQL', /\bsoql\b/i],
  ['Java', /\bjava\b/i],
  ['.NET', /\b(?:\.net|c#|asp\.net)\b/i],
  ['Python', /\bpython\b/i],
  ['JavaScript / TypeScript', /\b(?:javascript|typescript)\b/i],
  ['Selenium', /\bselenium\b/i],
  ['Playwright', /\bplaywright\b/i],
  ['API Testing', /\b(?:api testing|postman|rest assured)\b/i],
  ['AWS', /\baws\b/i],
  ['Azure', /\bazure\b/i],
  ['DevOps / CI/CD', /\b(?:devops|ci\/cd|jenkins|copado|gearset)\b/i],
  ['Snowflake', /\bsnowflake\b/i],
  ['Databricks', /\bdatabricks\b/i],
  ['MuleSoft', /\b(?:mulesoft|anypoint|cloudhub)\b/i],
  ['ServiceNow', /\bservicenow\b/i],
  ['SailPoint', /\b(?:sailpoint|identityiq|identitynow)\b/i],
  ['Power BI', /\bpower bi\b/i],
  ['SQL', /\bsql\b/i],
];

function textSegments(text: string) {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((value) => value.replace(/^[•*\-–—\s]+/, '').trim())
    .filter((value) => value.length > 18);
}

function extractSkillContexts(text: string) {
  const segments = textSegments(text);
  return CONTEXTUAL_SKILLS.flatMap(([skill, pattern]) => {
    const evidence = segments.filter((segment) => pattern.test(segment));
    if (!evidence.length) return [];
    const joined = evidence.join(' ');
    const yearsMatch = joined.match(
      new RegExp(
        `(\\d+(?:\\.\\d+)?)\\+?\\s*years?[^.]{0,70}${pattern.source}|${pattern.source}[^.]{0,70}(\\d+(?:\\.\\d+)?)\\+?\\s*years?`,
        'i',
      ),
    );
    const years = Number(yearsMatch?.[1] ?? yearsMatch?.[2] ?? 0) || null;
    const usageContext =
      /\b(?:test|tested|testing|qa|quality|validation)\b/i.test(joined)
        ? 'Testing and quality validation'
        : /\b(?:developed|built|coded|implemented|feature|application)\b/i.test(
              joined,
            )
          ? 'Hands-on development'
          : /\b(?:configured|administered|permission|workflow|support)\b/i.test(
                joined,
              )
            ? 'Administration and configuration'
            : /\b(?:architect|governance|reference architecture|target-state)\b/i.test(
                  joined,
                )
              ? 'Architecture and design'
              : /\b(?:deployed|deployment|ci\/cd|operations)\b/i.test(joined)
                ? 'Deployment and operations'
                : 'Professional use';
    const proficiency =
      (years ?? 0) >= 7 || evidence.length >= 7
        ? 'Expert'
        : (years ?? 0) >= 4 || evidence.length >= 4
          ? 'Advanced'
          : evidence.length >= 2
            ? 'Intermediate'
            : 'Working knowledge';
    return [
      {
        skill,
        estimatedYears: years,
        recency: /\b(?:present|current|currently|latest)\b/i.test(joined)
          ? 'Current'
          : 'Not specified',
        proficiency,
        usageContext,
        evidence: evidence[0].slice(0, 260),
      },
    ];
  }).slice(0, 16);
}

function extractEmploymentHistory(text: string) {
  const lines = text
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const datePattern =
    /\b(?:19|20)\d{2}\b\s*(?:[-–—]|to)\s*(?:present|current|(?:19|20)\d{2})\b/i;
  return lines
    .flatMap((line, index) => {
      const dates = line.match(datePattern)?.[0];
      if (!dates) return [];
      const context = lines.slice(index, index + 6);
      const heading = [lines[index - 1], line].filter(Boolean).join(' | ');
      const title =
        heading.match(
          /\b(?:senior |lead |principal |staff |junior )?(?:[A-Za-z+#.]+\s+){0,4}(?:architect|engineer|developer|analyst|consultant|administrator|manager|director|tester|specialist|scrum master|product owner)\b/i,
        )?.[0] ?? 'Role not clearly stated';
      const company =
        line
          .replace(datePattern, '')
          .split(/[|,]/)
          .map((value) => value.trim())
          .find(
            (value) =>
              value.length > 2 &&
              !new RegExp(
                title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
                'i',
              ).test(value),
          ) ?? 'Company not clearly stated';
      const responsibilities = context
        .slice(1)
        .filter((value) => value.length > 28)
        .slice(0, 4);
      const select = (pattern: RegExp) =>
        responsibilities.filter((value) => pattern.test(value)).slice(0, 3);
      return [
        {
          title,
          company,
          dates,
          responsibilities,
          technologies: CONTEXTUAL_SKILLS.filter(([, pattern]) =>
            pattern.test(context.join(' ')),
          ).map(([skill]) => skill),
          leadership: select(/\b(?:led|managed|mentored|guided|team lead)\b/i),
          architecture: select(
            /\b(?:owned|defined|established|governed|architecture|target-state|reference architecture)\b/i,
          ),
          handsOn: select(
            /\b(?:developed|built|implemented|coded|tested|configured|deployed|fixed)\b/i,
          ),
        },
      ];
    })
    .slice(0, 12);
}

function extractNamedEvidence(text: string) {
  const industries: Array<[string, RegExp]> = [
    ['Healthcare', /\b(?:healthcare|health care|hospital|clinical)\b/i],
    [
      'Government / Public Sector',
      /\b(?:government|federal|state agency|public sector)\b/i,
    ],
    [
      'Banking / Financial Services',
      /\b(?:banking|financial services|fintech|capital markets)\b/i,
    ],
    ['Insurance', /\binsurance\b/i],
    ['Retail', /\bretail\b/i],
    ['Telecommunications', /\b(?:telecommunications|telecom)\b/i],
    ['Manufacturing', /\bmanufacturing\b/i],
    ['Education', /\b(?:education|university|school district)\b/i],
  ];
  const regulations: Array<[string, RegExp]> = [
    ['HIPAA', /\bhipaa\b/i],
    ['HITECH', /\bhitech\b/i],
    ['NIST', /\bnist\b/i],
    ['FISMA', /\bfisma\b/i],
    ['FedRAMP', /\bfedramp\b/i],
    ['SOC 2', /\bsoc\s*2\b/i],
    ['PCI-DSS', /\bpci(?:-dss| dss)?\b/i],
    ['GDPR', /\bgdpr\b/i],
    ['SOX', /\bsox\b/i],
  ];
  return {
    industries: industries
      .filter(([, pattern]) => pattern.test(text))
      .map(([name]) => name),
    regulatoryKnowledge: regulations
      .filter(([, pattern]) => pattern.test(text))
      .map(([name]) => name),
  };
}

export function classifyCareer(text: string, title = ''): CareerClassification {
  const genericOwnership = analyzeArchitectureOwnership(text, title);
  const discoveredSpecializations = discoverSpecializations(
    `${title}\n${text}`,
  );
  const titleSpecializations = discoveredSpecializations.filter((value) =>
    title.toLowerCase().includes(value.split(' ')[0].toLowerCase()),
  );
  const segments = weightedSegments(text);
  const raw = DOMAINS.map((domain) => {
    const architectTitleWithoutOwnership =
      /\barchitect\b/i.test(title) && genericOwnership.level < 4;
    const titleScore = domain.title.test(title)
      ? architectTitleWithoutOwnership
        ? 10
        : 36
      : countMatches(text.slice(0, 3500), domain.title) * 10;
    const responsibilityScore = segments.reduce(
      (sum, segment) =>
        sum +
        (domain.responsibility.test(segment.text) ? 9 * segment.weight : 0),
      0,
    );
    const toolScore = Math.min(18, countMatches(text, domain.tools) * 2);
    const architectureScore = domain.architecture
      ? Math.min(18, countMatches(text, domain.architecture) * 3)
      : 0;
    const specializationBoost =
      (domain.id === 'integration' &&
        titleSpecializations.some((value) =>
          /MuleSoft|Workday Integration|Informatica/.test(value),
        )) ||
      (domain.id === 'cybersecurity' &&
        titleSpecializations.some((value) => /SailPoint IAM/.test(value))) ||
      (domain.id === 'data_engineering' &&
        titleSpecializations.some((value) =>
          /Snowflake|Databricks|Azure Data|Power BI|Microsoft Fabric/.test(
            value,
          ),
        )) ||
      (domain.id === 'salesforce' &&
        titleSpecializations.some((value) => /Salesforce/.test(value)))
        ? 42
        : 0;
    return {
      domain,
      raw:
        titleScore +
        responsibilityScore +
        toolScore +
        architectureScore +
        specializationBoost,
    };
  }).sort((a, b) => b.raw - a.raw);
  const peak = Math.max(1, raw[0]?.raw ?? 1);
  const strengths = raw.map(({ domain, raw: value }) => ({
    domainId: domain.id,
    domain: domain.label,
    score: Math.min(
      100,
      Math.round((value / peak) * Math.min(98, 58 + peak * 0.8)),
    ),
  }));
  const primary =
    (raw[0]?.raw ?? 0) > 0
      ? (raw[0]?.domain ?? DOMAINS[2])
      : (DOMAINS.find((domain) => domain.id === 'other_technology') ??
        DOMAINS[2]);
  const primaryStrength = strengths[0]?.score ?? 0;
  const experience = inferredExperience(text);
  const specializations = discoveredSpecializations;
  const salesforceAnalysis =
    primary.id === 'salesforce'
      ? analyzeSalesforceRole(text, title, experience)
      : null;
  const ownership = salesforceAnalysis?.ownership ?? genericOwnership;
  const primaryRole =
    salesforceAnalysis?.role ||
    marketRole(primary.id, text, title, experience, ownership) ||
    (primary.id === 'software_engineering'
      ? softwareRole(text, title, experience, ownership)
      : nonSoftwareRole(primary, ownership, title));
  const architectureLevel =
    ownership.level >= 4
      ? 'architect'
      : ownership.level >= 3 ||
          /\b(?:lead|manager|principal|director)\b/i.test(title)
        ? 'lead'
        : 'practitioner';
  const seniority =
    ownership.level >= 5 || /\bprincipal\b/i.test(title)
      ? 'principal'
      : ownership.level >= 3 || /\b(?:lead|manager|director)\b/i.test(title)
        ? 'lead'
        : experience >= 7 || /\bsenior\b/i.test(title)
          ? 'senior'
          : experience >= 2
            ? 'professional'
            : 'entry';
  const leadershipLevel =
    ownership.level >= 5
      ? 'enterprise'
      : ownership.level >= 4
        ? 'multi-team'
        : /\b(?:lead|manager|mentored|guided)\b/i.test(`${title} ${text}`)
          ? 'team-lead'
          : 'individual';
  const confidence = Math.max(
    0,
    Math.min(
      100,
      Math.round(primaryStrength - (strengths[1]?.score ?? 0) * 0.25),
    ),
  );
  const roleConfidence = Math.max(
    55,
    Math.min(
      99,
      Math.round(
        confidence * 0.65 +
          Math.max(ownership.developerStrength, ownership.architectStrength) *
            0.35,
      ),
    ),
  );
  const skillContexts = extractSkillContexts(text);
  const employmentHistory = extractEmploymentHistory(text);
  const namedEvidence = extractNamedEvidence(text);
  const professionalFunction = analyzeProfessionalFunction(
    text,
    title,
    experience,
  );
  const handsOnLevel =
    ownership.developerStrength >= 80
      ? 'expert'
      : ownership.developerStrength >= 50
        ? 'strong'
        : ownership.developerStrength >= 20
          ? 'working'
          : 'limited';
  const careerDirection =
    ownership.level >= 4
      ? `${primaryRole} with demonstrated cross-system architecture ownership`
      : ownership.level >= 3
        ? `${primaryRole} focused on technical leadership and solution delivery`
        : `${primaryRole} focused on hands-on ${primary.label.split('/')[0].trim()} delivery`;
  const domainExperience = strengths
    .filter((item) => item.score >= 25 && experience > 0)
    .slice(0, 6)
    .map((item) => ({
      domain: item.domain,
      estimatedYears: Math.min(
        experience,
        Math.round(experience * (item.score / 100) * 10) / 10,
      ),
    }));
  const professionalSummary = `${primaryRole} with ${experience || 'resume-supported'} years of total experience. The strongest evidence is in ${primary.label}; architecture ownership is level ${ownership.level}/5. ${
    ownership.level >= 4
      ? 'Repeated architecture ownership and enterprise scope support an architect-level classification.'
      : 'The resume supports implementation or technical delivery more strongly than enterprise architecture ownership.'
  }`;
  const roleCluster =
    primary.id === 'salesforce'
      ? /QA|Test/i.test(primaryRole)
        ? 'Salesforce Quality Engineering'
        : /Business Analyst/i.test(primaryRole)
          ? 'Salesforce Business Analysis'
          : /Administrator/i.test(primaryRole)
            ? 'Salesforce Administration'
            : /Architect/i.test(primaryRole)
              ? 'Salesforce Architecture'
              : /Lead/i.test(primaryRole)
                ? 'Salesforce Technical Leadership'
                : /Developer/i.test(primaryRole)
                  ? 'Salesforce Development'
                  : 'Salesforce Consulting'
      : `${primary.label} ${ownership.level >= 4 ? 'Architecture' : ownership.level >= 3 ? 'Technical Leadership' : 'Delivery'}`;
  return {
    version: CAREER_CLASSIFIER_VERSION,
    primaryDomainId: primary.id,
    primaryDomain: primary.label,
    primaryRole,
    roleCluster,
    relatedRoles: specialtyRoles(primary.id, text, primaryRole, ownership),
    domainStrengths: strengths.slice(0, 6),
    architectureLevel,
    confidence,
    primaryRoleConfidence: roleConfidence,
    architectureOwnershipLevel: ownership.level,
    developerStrength: ownership.developerStrength,
    architectStrength: ownership.architectStrength,
    seniority,
    leadershipLevel,
    roleType:
      ownership.level >= 4
        ? 'architect'
        : ownership.level >= 3
          ? 'technical-lead'
          : 'individual-contributor',
    classificationReasons: salesforceAnalysis?.reasons ?? ownership.reasons,
    specializations,
    roleStrengths: salesforceAnalysis?.strengths ?? {
      developer: ownership.developerStrength,
      architect: ownership.architectStrength,
    },
    handsOnLevel,
    careerDirection,
    professionalSummary,
    domainExperience,
    skillContexts,
    employmentHistory,
    industries: namedEvidence.industries,
    regulatoryKnowledge: namedEvidence.regulatoryKnowledge,
    professionalFunction: professionalFunction.primary,
    professionalFunctionLabel: professionalFunction.label,
    secondaryProfessionalFunctions: professionalFunction.secondary,
    professionalFunctionConfidence: professionalFunction.confidence,
    functionalExperienceYears: professionalFunction.functionalExperienceYears,
  };
}

export function classifyJob(jd: string, title = '') {
  return classifyCareer(`${title}\n${jd}`, title);
}

export function domainCompatibility(
  candidate: CareerClassification,
  job: CareerClassification,
) {
  const direct =
    candidate.domainStrengths.find(
      (item) => item.domainId === job.primaryDomainId,
    )?.score ?? 0;
  if (candidate.primaryDomainId === job.primaryDomainId)
    return Math.max(85, direct);
  const candidateDefinition = DOMAINS.find(
    (item) => item.id === candidate.primaryDomainId,
  );
  const adjacent = candidateDefinition?.adjacent.includes(job.primaryDomainId)
    ? Math.min(72, direct + 20)
    : direct;
  return Math.max(0, Math.min(100, adjacent));
}
