import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCareer,
  classifyJob,
  domainCompatibility,
} from '../lib/career-classifier.ts';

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
  assert.equal(result.primaryRole, 'Software Architect');
  assert.ok(result.architectureOwnershipLevel >= 4);
  assert.ok(result.architectStrength >= 75);
});
