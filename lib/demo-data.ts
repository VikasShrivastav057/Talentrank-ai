export type Candidate = {
  id: string;
  name: string;
  initials: string;
  title: string;
  company: string;
  location: string;
  email: string;
  phone: string;
  experience: number;
  relevantExperience: number;
  score: number;
  matched: string[];
  missing: string[];
  skills: string[];
  bestFit: string[];
  status: string;
  summary: string;
  evidence: string[];
  applications: { date: string; job: string; score: number }[];
};

export const candidates: Candidate[] = [
  {
    id: 'rahul-sharma', name: 'Rahul Sharma', initials: 'RS', title: 'Senior Salesforce QA Engineer', company: 'CivicBridge Solutions', location: 'Austin, TX', email: 'rahul.sharma@example.com', phone: '+1 (512) 555-0184', experience: 8, relevantExperience: 6.2, score: 97,
    matched: ['Salesforce', 'Sales Cloud', 'Service Cloud', 'Selenium', 'Postman', 'SOQL', 'API Testing', 'Migration Testing'], missing: ['Provar', 'Salesforce certification'], skills: ['Salesforce', 'Selenium', 'Postman', 'SOQL', 'JIRA', 'Regression Testing', 'Data Migration'], bestFit: ['Salesforce QA Engineer', 'Salesforce Migration Tester', 'QA Automation Engineer', 'API Test Engineer'], status: 'Shortlisted',
    summary: 'Salesforce QA professional with six years of hands-on platform testing experience across Sales Cloud, Service Cloud, migration validation, Selenium automation and API testing.',
    evidence: ['Validated migration of 1.4 million Account, Contact and Opportunity records using SOQL queries and SQL reconciliation.', 'Developed Selenium automation for Salesforce Sales Cloud workflows, reducing regression time by 38%.', 'Executed REST API validation with Postman across 120 integration scenarios.'],
    applications: [{ date: 'Jan 2026', job: 'Salesforce Tester', score: 82 }, { date: 'Apr 2026', job: 'Salesforce QA Lead', score: 87 }, { date: 'Aug 2026', job: 'Salesforce Technical Architect', score: 48 }, { date: 'Aug 2026', job: 'Salesforce QA Engineer', score: 97 }],
  },
  { id: 'priya-patel', name: 'Priya Patel', initials: 'PP', title: 'Salesforce Test Lead', company: 'Meridian Consulting', location: 'Chicago, IL', email: 'priya.patel@example.com', phone: '+1 (312) 555-0127', experience: 9, relevantExperience: 7.5, score: 94, matched: ['Sales Cloud', 'API Testing', 'JIRA', 'Selenium'], missing: ['CPQ'], skills: ['Salesforce', 'Sales Cloud', 'Selenium', 'Postman', 'JIRA'], bestFit: ['Salesforce Test Lead', 'Salesforce QA Lead', 'QA Program Lead'], status: 'AI Reviewed', summary: 'Experienced Salesforce test lead with strong delivery ownership and hands-on automation experience.', evidence: ['Led a nine-person QA team through three Salesforce releases with zero severity-one production defects.', 'Built reusable Selenium suites for Sales Cloud lead-to-opportunity workflows.'], applications: [{ date: 'Aug 2026', job: 'Salesforce QA Engineer', score: 94 }] },
  { id: 'jennifer-wilson', name: 'Jennifer Wilson', initials: 'JW', title: 'QA Automation Engineer', company: 'Foundry Systems', location: 'Denver, CO', email: 'jennifer.wilson@example.com', phone: '+1 (720) 555-0142', experience: 6.5, relevantExperience: 5.8, score: 91, matched: ['Selenium', 'Postman', 'Migration Testing'], missing: ['Service Cloud'], skills: ['Selenium', 'Postman', 'Java', 'REST APIs', 'Migration'], bestFit: ['QA Automation Engineer', 'API Test Engineer', 'Salesforce Automation Tester'], status: 'New', summary: 'Automation engineer with strong browser, API and migration testing evidence.', evidence: ['Automated 240 regression cases and integrated them into the release pipeline.', 'Reconciled migrated customer records across source and target systems.'], applications: [{ date: 'Aug 2026', job: 'Salesforce QA Engineer', score: 91 }] },
  { id: 'amit-reddy', name: 'Amit Reddy', initials: 'AR', title: 'Salesforce QA Analyst', company: 'BluePeak Federal', location: 'Arlington, VA', email: 'amit.reddy@example.com', phone: '+1 (703) 555-0196', experience: 6, relevantExperience: 5.1, score: 88, matched: ['Salesforce', 'Regression Testing', 'SOQL'], missing: ['Salesforce certification'], skills: ['Salesforce', 'SOQL', 'JIRA', 'Regression Testing', 'Government'], bestFit: ['Salesforce QA Analyst', 'Salesforce Tester', 'UAT Lead'], status: 'Contacted', summary: 'Salesforce QA analyst with government delivery experience and strong manual validation depth.', evidence: ['Designed regression coverage for a statewide Salesforce case-management rollout.', 'Used SOQL queries to validate access and data-quality rules.'], applications: [{ date: 'Jul 2026', job: 'Salesforce Tester', score: 85 }, { date: 'Aug 2026', job: 'Salesforce QA Engineer', score: 88 }] },
  { id: 'kevin-brown', name: 'Kevin Brown', initials: 'KB', title: 'API Test Engineer', company: 'Signal Ridge', location: 'Remote, US', email: 'kevin.brown@example.com', phone: '+1 (206) 555-0131', experience: 5.5, relevantExperience: 4.9, score: 84, matched: ['Postman', 'REST APIs', 'JIRA'], missing: ['Sales Cloud', 'Service Cloud'], skills: ['Postman', 'REST APIs', 'JIRA', 'JavaScript', 'SQL'], bestFit: ['API Test Engineer', 'Integration QA Engineer', 'QA Automation Engineer'], status: 'New', summary: 'API-focused test engineer with strong integration validation evidence and transferable automation skills.', evidence: ['Created a Postman collection covering 180 REST endpoints and contract assertions.', 'Implemented CI quality gates for integration test failures.'], applications: [{ date: 'Aug 2026', job: 'Salesforce QA Engineer', score: 84 }] },
];

export const jobs = [
  { id: 'sf-qa', title: 'Salesforce QA Engineer', client: 'Northstar Digital', location: 'Remote, US', applicants: 426, strongMatches: 78, status: 'Open', updated: '12 min ago' },
  { id: 'sf-migration', title: 'Salesforce Migration Tester', client: 'CivicBridge', location: 'Austin, TX', applicants: 184, strongMatches: 31, status: 'Open', updated: '2 hr ago' },
  { id: 'api-test', title: 'Senior API Test Engineer', client: 'Signal Ridge', location: 'Chicago, IL', applicants: 96, strongMatches: 19, status: 'Open', updated: 'Yesterday' },
  { id: 'qa-lead', title: 'Salesforce QA Lead', client: 'Meridian Consulting', location: 'Denver, CO', applicants: 142, strongMatches: 24, status: 'Draft', updated: 'Yesterday' },
];
