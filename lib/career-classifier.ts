export const CAREER_CLASSIFIER_VERSION = 'career-domain-v2';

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
  { id: 'cybersecurity', label: 'Cybersecurity / Security Architecture', role: 'Security Architect', title: /\b(?:cyber|information|data|cloud|enterprise|solution)?\s*security\s+(?:architect|engineer|consultant|lead|analyst)|\biam\s+architect\b/i, responsibility: /\b(?:architect(?:ed|ure)|designed|defined|established|governed|owned|led|implemented|reviewed)\b.{0,90}\b(?:security|iam|identity|rbac|access control|authorization|cyber|threat|risk|nist|hipaa|security governance|security controls|data protection|zero trust|compliance)\b|\b(?:security architecture|security design|identity governance|access-control framework|security strategy|threat model|regulatory compliance)\b/i, tools: /\b(?:iam|rbac|nist|hipaa|soc 2|iso 27001|purview|entra|okta|cyberark|zero trust|cloud security|data security|security governance)\b/i, architecture: /\b(?:architected|security architecture|designed|defined|established|framework|standards|strategy|architecture review|governed)\b/i, adjacent: ['cloud_devops', 'enterprise_architecture'] },
  { id: 'quality_engineering', label: 'Quality Engineering / Software QA', role: 'Quality Engineering Lead', title: /\b(?:qa|quality assurance|quality engineer|test automation|sdet|software test|automation test)(?:\s+(?:engineer|analyst|lead|manager|architect|tester))?\b/i, responsibility: /\b(?:designed|built|developed|owned|led|executed|automated|planned|created)\b.{0,80}\b(?:test strategy|test plan|test cases|test automation|automation framework|regression testing|functional testing|integration testing|performance testing|api testing|defect management|quality engineering|uat|sit)\b|\b(?:selenium|playwright|cypress|testng|cucumber)\b.{0,70}\b(?:framework|automation|test|suite)\b/i, tools: /\b(?:selenium|playwright|cypress|testng|cucumber|webdriverio|tosca|appium|jmeter|postman|api testing|regression testing)\b/i, architecture: /\b(?:automation framework architecture|test architecture|quality strategy|qa strategy|led qa|managed qa)\b/i, adjacent: ['software_engineering'] },
  { id: 'software_engineering', label: 'Software Engineering', role: 'Software Engineer', title: /\b(?:software|full[- ]?stack|front[- ]?end|back[- ]?end|application|web|mobile)\s+(?:engineer|developer|architect)|\bdeveloper\b/i, responsibility: /\b(?:designed|developed|built|implemented|coded|programmed|deployed|refactored)\b.{0,80}\b(?:application|service|microservice|api|frontend|backend|feature|component|module|platform|system)\b/i, tools: /\b(?:java|javascript|typescript|python|c#|\.net|react|angular|vue|node\.js|spring|django|microservices)\b/i, architecture: /\b(?:software architect|solution design|system design|architecture|technical design)\b/i, adjacent: ['cloud_devops', 'quality_engineering', 'data_engineering'] },
  { id: 'data_engineering', label: 'Data Engineering / Data Architecture', role: 'Data Architect', title: /\b(?:data|analytics|database)\s+(?:architect|engineer|analyst|scientist)|\bbi\s+(?:architect|developer|analyst)\b/i, responsibility: /\b(?:designed|architected|built|developed|modeled|implemented|optimized)\b.{0,80}\b(?:data platform|data pipeline|data model|warehouse|lakehouse|etl|analytics|database|reporting|business intelligence)\b/i, tools: /\b(?:sql|snowflake|databricks|spark|kafka|etl|power bi|tableau|postgresql|oracle|data warehouse|data lake)\b/i, architecture: /\b(?:data architect|data architecture|data model|platform design|lakehouse architecture)\b/i, adjacent: ['ai_ml', 'software_engineering', 'enterprise_architecture'] },
  { id: 'ai_ml', label: 'Artificial Intelligence / Machine Learning', role: 'Machine Learning Engineer', title: /\b(?:machine learning|ml|ai|artificial intelligence|data science)\s+(?:engineer|architect|scientist|lead)|\bdata scientist\b/i, responsibility: /\b(?:trained|developed|deployed|evaluated|fine-tuned|built|designed)\b.{0,80}\b(?:model|machine learning|llm|neural|prediction|recommendation|computer vision|nlp|ai system)\b/i, tools: /\b(?:pytorch|tensorflow|scikit|mlflow|langchain|openai|machine learning|llm|nlp)\b/i, architecture: /\b(?:ai architect|ml architecture|model architecture|ai platform design)\b/i, adjacent: ['data_engineering', 'software_engineering'] },
  { id: 'cloud_devops', label: 'Cloud / DevOps / Platform Engineering', role: 'Cloud Architect', title: /\b(?:cloud|devops|platform|site reliability|sre)\s+(?:architect|engineer|consultant|lead)|\bsolutions architect\b/i, responsibility: /\b(?:designed|architected|built|implemented|automated|operated|migrated)\b.{0,80}\b(?:cloud|infrastructure|platform|deployment|ci\/cd|container|kubernetes|reliability|observability)\b/i, tools: /\b(?:aws|azure|google cloud|kubernetes|docker|terraform|jenkins|devops|ci\/cd|ansible)\b/i, architecture: /\b(?:cloud architect|cloud architecture|platform architecture|infrastructure design|landing zone)\b/i, adjacent: ['cybersecurity', 'software_engineering', 'enterprise_architecture'] },
  { id: 'enterprise_architecture', label: 'Enterprise / Solution Architecture', role: 'Enterprise Architect', title: /\b(?:enterprise|solution|solutions|technology)\s+architect\b/i, responsibility: /\b(?:defined|designed|architected|governed|established|led)\b.{0,90}\b(?:enterprise architecture|solution architecture|target architecture|roadmap|standards|capability model|architecture governance|technology strategy)\b/i, tools: /\b(?:togaf|archimate|enterprise architecture|solution design|reference architecture)\b/i, architecture: /\b(?:enterprise architect|solution architect|architecture governance|reference architecture|target architecture)\b/i, adjacent: ['cybersecurity', 'cloud_devops', 'data_engineering', 'software_engineering'] },
  { id: 'salesforce', label: 'Salesforce / CRM', role: 'Salesforce Architect', title: /\bsalesforce\s+(?:architect|developer|consultant|administrator|engineer|lead)\b/i, responsibility: /\b(?:designed|architected|configured|developed|implemented|integrated)\b.{0,80}\b(?:salesforce|sales cloud|service cloud|experience cloud|apex|lightning|lwc|crm)\b/i, tools: /\b(?:salesforce|sales cloud|service cloud|experience cloud|apex|lwc|soql|crm)\b/i, architecture: /\b(?:salesforce architect|solution architecture|technical architecture|platform design)\b/i, adjacent: ['software_engineering', 'enterprise_architecture'] },
  { id: 'business_analysis', label: 'Business Analysis', role: 'Business Analyst', title: /\b(?:business|systems|functional)\s+analyst\b/i, responsibility: /\b(?:elicited|gathered|documented|analyzed|translated|facilitated|modeled)\b.{0,80}\b(?:requirements|business process|user stories|acceptance criteria|stakeholder needs|process improvement)\b/i, tools: /\b(?:requirements|user stories|business process|bpmn|visio|jira|confluence)\b/i, adjacent: ['project_management', 'product_management'] },
  { id: 'project_management', label: 'Project / Program Management', role: 'Program Manager', title: /\b(?:project|program|delivery)\s+manager|\bpmo\b/i, responsibility: /\b(?:managed|led|planned|coordinated|delivered|tracked|governed)\b.{0,80}\b(?:project|program|portfolio|timeline|budget|milestone|delivery|risk|stakeholder)\b/i, tools: /\b(?:pmp|project management|program management|pmo|ms project|smartsheet)\b/i, adjacent: ['business_analysis', 'product_management'] },
  { id: 'product_management', label: 'Product Management', role: 'Product Manager', title: /\b(?:product owner|product manager|product lead|product director)\b/i, responsibility: /\b(?:owned|defined|prioritized|launched|managed|developed)\b.{0,80}\b(?:product strategy|roadmap|backlog|product requirements|customer discovery|go-to-market|product vision)\b/i, tools: /\b(?:product roadmap|backlog|product strategy|a\/b testing|product analytics)\b/i, adjacent: ['business_analysis', 'project_management', 'software_engineering'] },
  { id: 'power_platform', label: 'Microsoft Power Platform', role: 'Power Platform Engineer', title: /\b(?:power platform|power apps|power automate)\s+(?:architect|developer|consultant|engineer)\b/i, responsibility: /\b(?:designed|developed|built|implemented|configured)\b.{0,80}\b(?:power apps|power automate|power platform|dataverse|canvas app|model-driven app)\b/i, tools: /\b(?:power apps|power automate|power platform|dataverse|power pages)\b/i, architecture: /\b(?:power platform architect|solution architecture|platform governance)\b/i, adjacent: ['software_engineering', 'business_analysis'] },
  { id: 'dynamics_365', label: 'Microsoft Dynamics 365 / CRM', role: 'Dynamics 365 Consultant', title: /\b(?:dynamics 365|d365)\s+(?:architect|developer|consultant|engineer|analyst)\b/i, responsibility: /\b(?:designed|developed|configured|implemented|integrated)\b.{0,80}\b(?:dynamics 365|d365|finance and operations|customer engagement|dataverse)\b/i, tools: /\b(?:dynamics 365|d365|x\+\+|finance and operations|customer engagement)\b/i, architecture: /\b(?:dynamics 365 architect|solution architecture|technical architecture)\b/i, adjacent: ['power_platform', 'enterprise_architecture'] },
  { id: 'database', label: 'Database Engineering / Administration', role: 'Database Engineer', title: /\b(?:database|oracle|sql server|postgresql)\s+(?:architect|administrator|engineer|developer)|\bdba\b/i, responsibility: /\b(?:designed|administered|optimized|tuned|migrated|secured)\b.{0,80}\b(?:database|schema|sql server|oracle|postgresql|replication|backup)\b/i, tools: /\b(?:oracle|sql server|postgresql|mysql|pl\/sql|t-sql|database administration)\b/i, architecture: /\b(?:database architect|database architecture|schema design)\b/i, adjacent: ['data_engineering'] },
  { id: 'networking', label: 'Network Engineering', role: 'Network Engineer', title: /\b(?:network|networking)\s+(?:architect|engineer|administrator|consultant)\b/i, responsibility: /\b(?:designed|implemented|configured|operated|secured)\b.{0,80}\b(?:network|routing|switching|firewall|wan|lan|sd-wan)\b/i, tools: /\b(?:cisco|routing|switching|firewall|wan|lan|sd-wan|vpn)\b/i, architecture: /\b(?:network architect|network architecture|network design)\b/i, adjacent: ['cloud_devops', 'cybersecurity'] },
  { id: 'integration', label: 'Integration / Middleware', role: 'Integration Engineer', title: /\b(?:integration|middleware|api)\s+(?:architect|engineer|developer|consultant)\b/i, responsibility: /\b(?:designed|developed|implemented|integrated)\b.{0,80}\b(?:integration|middleware|api gateway|message broker|esb|event-driven)\b/i, tools: /\b(?:mulesoft|boomi|kafka|api gateway|middleware|esb)\b/i, architecture: /\b(?:integration architect|integration architecture|api architecture)\b/i, adjacent: ['software_engineering', 'cloud_devops'] },
  { id: 'it_support', label: 'IT Support / End User Computing', role: 'IT Support Specialist', title: /\b(?:it support|help desk|service desk|desktop support|systems support)\s*(?:engineer|analyst|specialist|technician)?\b/i, responsibility: /\b(?:supported|resolved|troubleshot|administered|maintained)\b.{0,80}\b(?:end users|incidents|tickets|desktop|laptop|workstation|service desk)\b/i, tools: /\b(?:service desk|active directory|intune|ticketing|desktop support)\b/i, adjacent: ['cloud_devops'] },
  { id: 'other_technology', label: 'Other Technology', role: 'Technology Professional', title: /$a/, responsibility: /$a/, tools: /$a/, adjacent: [] },
];

export type CareerClassification = {
  version: string;
  primaryDomainId: string;
  primaryDomain: string;
  primaryRole: string;
  relatedRoles: string[];
  domainStrengths: Array<{ domainId: string; domain: string; score: number }>;
  architectureLevel: 'architect' | 'lead' | 'practitioner';
  confidence: number;
};

function countMatches(text: string, pattern: RegExp) {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  return [...text.matchAll(new RegExp(pattern.source, flags))].length;
}

function weightedSegments(text: string) {
  const parts = text.split(/\n|(?<=[.!?])\s+/).map((part) => part.trim()).filter((part) => part.length > 18);
  return parts.map((part, index) => ({ text: part, weight: index < parts.length * 0.35 ? 1.35 : index < parts.length * 0.7 ? 1 : 0.72 }));
}

function specialtyRoles(domainId: string, text: string, primaryRole: string) {
  const roles: string[] = [];
  const add = (condition: boolean, role: string) => { if (condition && role !== primaryRole) roles.push(role); };
  if (domainId === 'cybersecurity') {
    add(/\bdata security|data protection|purview|row-level security\b/i.test(text), 'Data Security Architect');
    add(/\biam|identity|rbac|access control|authorization\b/i.test(text), 'IAM Architect');
    add(/\bcloud security|azure security|aws security\b/i.test(text), 'Cloud Security Architect');
    add(true, 'Cybersecurity Architect');
  } else if (domainId === 'quality_engineering') {
    add(/\bautomation framework|selenium|playwright|cypress\b/i.test(text), 'QA Automation Architect');
    add(/\bapi testing|postman\b/i.test(text), 'API Test Engineer');
  } else if (domainId === 'data_engineering') {
    add(/\bwarehouse|lakehouse|data model\b/i.test(text), 'Data Architect');
    add(/\bpower bi|tableau|analytics\b/i.test(text), 'Analytics Architect');
  } else if (domainId === 'cloud_devops') {
    add(/\bkubernetes|platform|sre\b/i.test(text), 'Platform Architect');
    add(/\bdevops|ci\/cd|terraform\b/i.test(text), 'DevOps Architect');
  } else if (domainId === 'software_engineering') {
    add(/\bsolution|system design|architecture\b/i.test(text), 'Software Architect');
    add(/\bfull[- ]?stack\b/i.test(text), 'Full-Stack Engineer');
  } else if (domainId === 'salesforce') {
    add(/\bapex|lwc|technical\b/i.test(text), 'Salesforce Technical Architect');
    add(/\bsales cloud|service cloud|experience cloud\b/i.test(text), 'Salesforce Solution Architect');
  }
  return [...new Set(roles)].slice(0, 3);
}

export function classifyCareer(text: string, title = ''): CareerClassification {
  const segments = weightedSegments(text);
  const raw = DOMAINS.map((domain) => {
    const titleScore = domain.title.test(title) ? 36 : countMatches(text.slice(0, 3500), domain.title) * 10;
    const responsibilityScore = segments.reduce((sum, segment) => sum + (domain.responsibility.test(segment.text) ? 9 * segment.weight : 0), 0);
    const toolScore = Math.min(18, countMatches(text, domain.tools) * 2);
    const architectureScore = domain.architecture ? Math.min(18, countMatches(text, domain.architecture) * 3) : 0;
    return { domain, raw: titleScore + responsibilityScore + toolScore + architectureScore };
  }).sort((a, b) => b.raw - a.raw);
  const peak = Math.max(1, raw[0]?.raw ?? 1);
  const strengths = raw.map(({ domain, raw: value }) => ({ domainId: domain.id, domain: domain.label, score: Math.min(100, Math.round((value / peak) * Math.min(98, 58 + peak * 0.8))) }));
  const primary = (raw[0]?.raw ?? 0) > 0
    ? (raw[0]?.domain ?? DOMAINS[2])
    : (DOMAINS.find((domain) => domain.id === 'other_technology') ?? DOMAINS[2]);
  const primaryStrength = strengths[0]?.score ?? 0;
  const architectEvidence = primary.architecture ? countMatches(text, primary.architecture) : 0;
  const architectureLevel = architectEvidence >= 3 || /\barchitect\b/i.test(title) ? 'architect' : /\b(?:lead|manager|principal|director)\b/i.test(title) ? 'lead' : 'practitioner';
  const primaryRole = architectureLevel === 'architect' && !/Architect$/i.test(primary.role)
    ? primary.role.replace(/(?:Engineer|Analyst|Manager|Lead)$/, 'Architect')
    : primary.role;
  return { version: CAREER_CLASSIFIER_VERSION, primaryDomainId: primary.id, primaryDomain: primary.label, primaryRole, relatedRoles: specialtyRoles(primary.id, text, primaryRole), domainStrengths: strengths.slice(0, 6), architectureLevel, confidence: Math.max(0, Math.min(100, Math.round(primaryStrength - (strengths[1]?.score ?? 0) * 0.25))) };
}

export function classifyJob(jd: string, title = '') {
  return classifyCareer(`${title}\n${jd}`, title);
}

export function domainCompatibility(candidate: CareerClassification, job: CareerClassification) {
  const direct = candidate.domainStrengths.find((item) => item.domainId === job.primaryDomainId)?.score ?? 0;
  if (candidate.primaryDomainId === job.primaryDomainId) return Math.max(85, direct);
  const candidateDefinition = DOMAINS.find((item) => item.id === candidate.primaryDomainId);
  const adjacent = candidateDefinition?.adjacent.includes(job.primaryDomainId) ? Math.min(72, direct + 20) : direct;
  return Math.max(0, Math.min(100, adjacent));
}
