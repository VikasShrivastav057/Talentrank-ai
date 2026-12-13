import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCareer,
  classifyJob,
  domainCompatibility,
} from '../lib/career-classifier.ts';
import { assessResumeCompleteness } from '../lib/resume-quality.ts';

const securityResume = `
Senior Security Architect
2020-Present: Architected enterprise security designs for sensitive healthcare data. Defined IAM, RBAC and authorization models across organizational boundaries. Established data-security governance, NIST standards, HIPAA controls, cloud-security architecture and regulatory compliance. Led architecture reviews and created access-control frameworks.
2015-2020: Security Engineer responsible for cyber risk, identity governance, data protection and enterprise security controls. Performed security testing and validated regulatory controls.
`;

const qaResume = `
Quality Engineering Lead
2018-Present: Led QA engineering teams and owned test strategy, test planning, regression testing, API testing and defect management. Architected Selenium, Playwright and Cypress automation frameworks with Cucumber and CI/CD. Managed functional, integration and performance testing across releases.
2014-2018: QA Automation Engineer developing TestNG automation suites and executing software test cases.
`;

const developerResume = `
Senior Full-Stack Software Engineer
2019-Present: Designed and developed React and TypeScript applications, Node.js APIs and distributed microservices. Owned system design, production deployments, data integrations and feature delivery. Wrote unit and integration tests as part of the development lifecycle.
2015-2019: Software Developer building Java services and web application modules. Participated in code review, defect fixes and release validation.
`;

void test('security architect has a security identity and credible related roles', () => {
  const result = classifyCareer(securityResume, 'Senior Security Architect');
  assert.equal(result.primaryDomainId, 'cybersecurity');
  assert.match(result.primaryRole, /Security Architect/i);
  assert.ok(result.relatedRoles.includes('Data Security Architect'));
  assert.ok(result.relatedRoles.includes('IAM Architect'));
  assert.ok(!result.relatedRoles.some((role) => /quality|qa|test/i.test(role)));
});

void test('security architect is compatible with data security and gated from QA', () => {
  const candidate = classifyCareer(securityResume, 'Senior Security Architect');
  const securityJob = classifyJob(
    'Architect enterprise data security, IAM, RBAC, security governance, Microsoft security, regulatory controls and access architecture.',
    'Data Security Architect',
  );
  const qaJob = classifyJob(
    'Lead software QA strategy using Selenium, Playwright, Cypress, API testing, regression testing and automation framework development.',
    'Quality Engineering Lead',
  );
  assert.ok(domainCompatibility(candidate, securityJob) >= 85);
  assert.ok(domainCompatibility(candidate, qaJob) < 55);
});

void test('genuine quality engineering leader remains a strong QA profile', () => {
  const candidate = classifyCareer(qaResume, 'Quality Engineering Lead');
  const qaJob = classifyJob(
    'Lead software QA strategy using Selenium, Playwright, Cypress, API testing, regression testing and automation framework development.',
    'Quality Engineering Lead',
  );
  assert.equal(candidate.primaryDomainId, 'quality_engineering');
  assert.match(candidate.primaryRole, /Quality Engineering/i);
  assert.ok(domainCompatibility(candidate, qaJob) >= 85);
});

void test('developer with supporting test work is not routed as a QA specialist', () => {
  const candidate = classifyCareer(
    developerResume,
    'Senior Full-Stack Software Engineer',
  );
  const qaJob = classifyJob(
    'Own QA strategy, Selenium automation frameworks, regression testing, test planning and defect management.',
    'QA Automation Lead',
  );
  assert.equal(candidate.primaryDomainId, 'software_engineering');
  assert.ok(domainCompatibility(candidate, qaJob) < 55);
});

void test('senior Java developer with component design remains a developer', () => {
  const resume = `Senior Java Developer with 11 years of experience. Designed and implemented Spring Boot microservices, REST APIs, database schemas and application modules. Developed production code, reviewed pull requests, fixed defects and deployed services. Contributed to technical design and worked with solution architects.`;
  const result = classifyCareer(resume, 'Senior Java Developer');
  assert.equal(result.primaryDomainId, 'software_engineering');
  assert.match(
    result.primaryRole,
    /Senior Java Developer|Senior Software Engineer/,
  );
  assert.ok(!/Architect/.test(result.primaryRole));
  assert.ok(result.architectureOwnershipLevel <= 2);
  assert.ok(result.developerStrength > result.architectStrength);
});

void test('genuine software architect requires repeated cross-system ownership', () => {
  const resume = `Principal Software Architect with 15 years of experience. Defined enterprise-wide target-state architecture and reference architecture across multiple systems. Owned platform architecture decisions, non-functional requirements, technology selection and architecture governance. Established architecture standards and led architecture reviews across multiple application teams. Directed solution architecture roadmaps for scalability, reliability and availability.`;
  const result = classifyCareer(resume, 'Principal Software Architect');
  assert.equal(result.primaryDomainId, 'software_engineering');
  assert.match(result.primaryRole, /Software Architect/);
  assert.ok(result.architectureOwnershipLevel >= 4);
  assert.ok(result.architectStrength >= 75);
});

void test('Salesforce developer work cannot be promoted to architect by seniority or integrations', () => {
  const resume = `Salesforce Developer with 10 years of experience.
Developed Apex classes, LWC and Aura components, triggers, Batch Apex, SOQL and Flows for Sales Cloud and Service Cloud.
Built REST APIs and implemented integrations with external applications. Fixed bugs, wrote unit tests and deployed with Git and Copado CI/CD.`;
  const result = classifyCareer(resume, 'Senior Salesforce Developer');
  assert.equal(result.primaryDomainId, 'salesforce');
  assert.equal(result.primaryRole, 'Senior Salesforce Developer');
  assert.equal(result.roleCluster, 'Salesforce Development');
  assert.ok(result.architectureOwnershipLevel <= 2);
  assert.ok(result.developerStrength > result.architectStrength);
  assert.ok(!result.relatedRoles.some((role) => /Architect/.test(role)));
});

void test('Salesforce technical leadership remains lead-level without architecture ownership', () => {
  const resume = `11 years of Salesforce development using Apex, LWC, SOQL, Flows and integrations.
Led the Salesforce development team and performed code reviews. Mentored developers and owned technical design for Apex modules.
Developed features, fixed production defects and managed CI/CD deployments.`;
  const result = classifyCareer(resume, 'Senior Salesforce Developer');
  assert.equal(result.primaryRole, 'Salesforce Technical Lead');
  assert.equal(result.roleCluster, 'Salesforce Technical Leadership');
  assert.equal(result.architectureOwnershipLevel, 3);
  assert.ok(!/Architect/.test(result.primaryRole));
});

void test('Salesforce architect requires repeated enterprise architecture ownership', () => {
  const resume = `Salesforce Technical Architect with 12 years of experience.
Owned enterprise multi-cloud Salesforce architecture across Sales Cloud, Service Cloud and Experience Cloud.
Defined enterprise integration architecture and reference architecture across multiple systems.
Established Salesforce security architecture, sharing model and platform governance.
Created the target-state architecture roadmap and led multiple development teams as architecture authority.`;
  const result = classifyCareer(resume, 'Salesforce Technical Architect');
  assert.equal(result.primaryDomainId, 'salesforce');
  assert.equal(result.primaryRole, 'Salesforce Architect');
  assert.equal(result.roleCluster, 'Salesforce Architecture');
  assert.ok(result.architectureOwnershipLevel >= 4);
  assert.ok(result.architectStrength >= 75);
});

void test('Salesforce QA, business analyst, admin and functional work remain distinct', () => {
  const cases = [
    [
      'Salesforce QA Engineer',
      `Salesforce testing for Sales Cloud and Service Cloud. Built Selenium test automation, executed regression testing and API testing, wrote test cases and managed defects.`,
      /Salesforce QA Engineer/,
    ],
    [
      'Salesforce Business Analyst',
      `Gathered Salesforce requirements, wrote user stories and acceptance criteria, facilitated stakeholder workshops and performed process mapping for Sales Cloud.`,
      /Salesforce Business Analyst/,
    ],
    [
      'Salesforce Administrator',
      `Salesforce administrator responsible for user administration, profiles and permission sets, reports and dashboards, validation rules and Data Loader.`,
      /Salesforce Administrator/,
    ],
    [
      'Salesforce Functional Consultant',
      `Salesforce functional consultant who facilitated requirements workshops, configured Sales Cloud business processes and produced functional designs with stakeholders.`,
      /Salesforce Functional Consultant/,
    ],
  ] as const;
  for (const [title, resume, expected] of cases) {
    const result = classifyCareer(resume, title);
    assert.equal(result.primaryDomainId, 'salesforce');
    assert.match(result.primaryRole, expected);
    assert.ok(!/Architect/.test(result.primaryRole));
  }
});

void test('discovers market-realistic roles beyond the controlled job families', () => {
  const cases = [
    [
      'Consultant',
      '8 years developed MuleSoft APIs using Anypoint Platform and CloudHub integrations.',
      /Senior MuleSoft Developer/,
    ],
    [
      'Consultant',
      '7 years implemented SailPoint IdentityIQ identity governance, access certifications and IAM lifecycle workflows.',
      /Senior SailPoint IAM Engineer/,
    ],
    [
      'Consultant',
      '8 years configured SAP SuccessFactors employee central, business processes and stakeholder workshops.',
      /Senior SAP SuccessFactors Consultant/,
    ],
    [
      'Consultant',
      '6 years developed ServiceNow ITSM applications, scripts, workflows and integrations.',
      /ServiceNow Developer/,
    ],
    [
      'Engineer',
      '7 years built Snowflake data pipelines, ETL models, warehouses and data engineering solutions.',
      /Senior Snowflake Data Engineer/,
    ],
    [
      'Consultant',
      '7 years built Workday Studio, EIB and core connector integrations for HCM.',
      /Senior Workday Integration Consultant/,
    ],
    [
      'Developer',
      '9 years developed COBOL, JCL and CICS applications on IBM mainframe systems.',
      /Senior Mainframe COBOL Developer/,
    ],
    [
      'Engineer',
      '8 years implemented Azure DevOps CI/CD, Terraform, Kubernetes and cloud deployment automation.',
      /Senior Azure DevOps Engineer/,
    ],
    [
      'Developer',
      '6 years developed Power BI dashboards, DAX models, reporting and analytics solutions.',
      /Power BI Developer/,
    ],
    [
      'Analyst',
      '5 years SOC analyst experience with SIEM monitoring, incident response and threat investigation.',
      /SOC Analyst/,
    ],
    [
      'Consultant',
      '8 years configured Oracle Fusion HCM business processes, requirements and stakeholder workshops.',
      /Senior Oracle Fusion HCM Consultant/,
    ],
    [
      'Consultant',
      '7 years configured Salesforce CPQ product rules, pricing, quote workflows and stakeholder requirements.',
      /Senior Salesforce CPQ Consultant/,
    ],
  ] as const;
  for (const [title, resume, expected] of cases)
    assert.match(classifyCareer(resume, title).primaryRole, expected);
});

void test('broad acceptance matrix keeps professions and architecture scope distinct', () => {
  const cases = [
    [
      'Salesforce Developer',
      '5 years developed Apex classes, LWC, triggers, SOQL, Flows and REST integrations. Fixed defects and deployed features.',
      /Salesforce Developer/,
      false,
    ],
    [
      'Senior Salesforce Developer',
      '10 years developed Apex, LWC, Batch Apex, SOQL and Platform Events. Reviewed code and delivered features.',
      /Senior Salesforce Developer/,
      false,
    ],
    [
      'Salesforce Technical Lead',
      '11 years of Apex and LWC development. Led the development team, mentored developers, owned technical design and code reviews.',
      /Salesforce Technical Lead/,
      false,
    ],
    [
      'Senior Java Developer',
      '9 years developed Java and Spring Boot microservices, REST APIs and Kafka services. Designed modules and reviewed code.',
      /Senior Java Developer/,
      false,
    ],
    [
      'Senior Backend Engineer',
      '8 years developed backend microservices, server-side APIs, SQL schemas and production features using TypeScript.',
      /Senior Backend (?:Developer|Engineer)/,
      false,
    ],
    [
      'Salesforce Architect',
      'Owned enterprise multi-cloud Salesforce architecture. Defined target-state, reference, integration, data and security architecture. Established governance and led architecture reviews across multiple teams.',
      /Salesforce Architect/,
      true,
    ],
    [
      'Principal Software Architect',
      'Defined enterprise-wide target-state and reference architecture across multiple systems. Owned technology selection, NFRs, standards, governance and architecture roadmaps for multiple teams.',
      /Software Architect/,
      true,
    ],
    [
      'QA Automation Engineer',
      '6 years built Selenium, Playwright and Java test automation frameworks. Executed regression, API and integration testing and managed defects.',
      /QA|Quality|Test/,
      false,
    ],
    [
      'Salesforce QA Engineer',
      '5 years of Salesforce QA using Selenium, API testing, regression suites, test cases and defect management for Sales Cloud.',
      /Salesforce QA Engineer/,
      false,
    ],
    [
      'Security Analyst',
      '5 years monitored SIEM alerts, investigated incidents, analyzed threats and supported security operations response.',
      /Security Analyst|SOC Analyst/,
      false,
    ],
    [
      'Azure Data Engineer',
      '7 years built Azure Data Factory pipelines, Synapse models, data lakes, ETL workflows and production data platforms.',
      /Azure Data Engineer/,
      false,
    ],
  ] as const;
  for (const [title, resume, expected, architect] of cases) {
    const result = classifyCareer(resume, title);
    assert.match(result.primaryRole, expected, title);
    assert.equal(result.architectureOwnershipLevel >= 4, architect, title);
  }
});

void test('unknown identity platform title remains dynamic and is not forced into architect', () => {
  const result = classifyCareer(
    '6 years implemented and configured PingFederate, PingAccess and PingOne authentication integrations, SSO and identity lifecycle services.',
    'Ping Identity Engineer',
  );
  assert.equal(result.primaryRole, 'Ping Identity Engineer');
  assert.equal(result.primaryDomainId, 'cybersecurity');
  assert.ok(result.architectureOwnershipLevel < 4);
});

void test('Salesforce Developer with supporting CPQ work remains a developer', () => {
  const result = classifyCareer(
    `Salesforce Developer with 12 years of experience. Developed Apex classes, LWC, triggers, Batch Apex, SOQL, Flows and REST integrations. Implemented Sales Cloud and Service Cloud features, fixed defects, wrote unit tests and managed CI/CD releases. Supported CPQ customizations and advanced approvals as one part of broader development delivery.`,
    'Salesforce Developer',
  );
  assert.equal(result.primaryRole, 'Senior Salesforce Developer');
  assert.ok(result.architectureOwnershipLevel < 4);
});

void test('resume completeness rejects title-only records and accepts full career evidence', () => {
  const incomplete = assessResumeCompleteness('Senior Salesforce Developer');
  assert.equal(incomplete.status, 'FAILED');
  const complete = assessResumeCompleteness(`
    Jane Candidate | jane@example.com
    Professional Summary
    Senior Salesforce Developer with 9 years of experience.
    Technical Skills
    Apex, LWC, SOQL, Flows, REST APIs, Git and CI/CD.
    Professional Experience
    Acme Corp | Senior Salesforce Developer | 2021 - Present
    Responsibilities: Developed Apex classes, LWC components and integrations. Reviewed code and deployed releases.
    Example Inc | Salesforce Developer | 2017 - 2021
    Responsibilities: Built triggers, Batch Apex, Visualforce pages and Sales Cloud features.
    Earlier Systems | Java Developer | 2014 - 2017
    Responsibilities: Developed Java services and SQL integrations.
    Education
    Bachelor of Science in Computer Science
    Certifications
    Salesforce Platform Developer I
    Projects
    Customer onboarding automation and Service Cloud modernization.
    ${'Delivered production features and documented resume-supported responsibilities. '.repeat(45)}
  `);
  assert.ok(['COMPLETE', 'LIKELY_COMPLETE'].includes(complete.status));
  assert.ok(complete.employmentSignals >= 2);
});

void test('compact dated resumes are usable while sparse multi-page extracts need review', () => {
  const resume = [
    'Taylor Example',
    'Data Engineer',
    'Technical Skills',
    'Python, SQL, Snowflake, dbt, and Azure Data Factory.',
    'Work Experience',
    'Example Labs | Data Engineer | Jan 2021 – Nov 2024',
    'Built ETL pipelines for analytics and wrote data-quality checks for operational reports.',
    'Maintained dbt transformations, investigated failed jobs, and documented ingestion processes.',
    'Education',
    'BSc in Computer Science.',
  ].join('\n');
  assert.equal(assessResumeCompleteness(resume, 1).status, 'LIKELY_COMPLETE');
  assert.equal(assessResumeCompleteness(resume, 3).status, 'INCOMPLETE');
  assert.equal(assessResumeCompleteness('Senior Data Engineer', 1).status, 'FAILED');
});
