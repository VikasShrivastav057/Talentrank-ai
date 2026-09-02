import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeJobStructure,
  scoreStructuredCandidate,
} from '../lib/job-intelligence.ts';
import type { CandidateProfile } from '../lib/recruiting.ts';

function profile(
  title: string,
  resume: string,
  experience = 10,
): CandidateProfile {
  return {
    full_name: 'Regression Candidate',
    email: null,
    phone: null,
    location: null,
    current_title: title,
    current_company: null,
    total_experience: experience,
    relevant_experience: experience,
    skills: [],
    tools: [],
    certifications: [],
    domains: [],
    summary: '',
    best_fit_titles: [],
    evidence: [],
    resume_text: resume,
  };
}

const securityResume = `
Lead Information Security Architect
18 years of technology experience with 10 years in security and 7 years leading architecture.
Architected enterprise security designs protecting sensitive healthcare data. Defined IAM, identity governance, RBAC and authorization models. Established data security governance, security standards, DLP, Microsoft Purview and cloud security architecture. Led architecture reviews and created security frameworks aligned with HIPAA, NIST and Zero Trust. Designed access controls and data protection across Azure and AWS.
`;

const securityJd = `
Data Security Architect. 10+ years required.
Design and lead the enterprise security framework for external reporting, role-based access controls, row-level security and data-sharing governance. Establish IAM, authorization, data security and access-control standards. Support HIPAA, NIST and Zero Trust principles. Microsoft Purview and Power BI security are important. Microsoft Fabric is preferred.
`;

const qaResume = `
Quality Engineering Lead
8 years leading software QA. Owned test strategy, test planning, regression testing and defect management. Built Selenium, Playwright and Cypress automation frameworks. Performed API testing with Postman and led functional and integration test delivery.
`;

const qaJd = `
QA Automation Lead. 5+ years required. Own test strategy, regression testing, defect management, Selenium automation frameworks, Playwright, Cypress and API testing with Postman.
`;

const developerResume = `
Senior Java Software Engineer
9 years designing and developing production Java applications, Spring Boot microservices and RESTful APIs. Owned backend system design, implementation, code review and cloud deployment. Built React components and integration services.
`;

const developerJd = `
Senior Java Backend Developer. 7+ years required. Design and develop Java and Spring Boot microservices, production REST APIs, backend services and cloud-deployed software applications.
`;

void test('real Security Architect JD extracts profession-first critical requirements', () => {
  const analysis = analyzeJobStructure(securityJd, 'Data Security Architect');
  assert.equal(analysis.career_classification.primaryDomainId, 'cybersecurity');
  assert.ok(analysis.critical_requirements.includes('Security Architecture'));
  assert.ok(analysis.critical_requirements.includes('RBAC'));
  assert.ok(analysis.critical_requirements.includes('IAM'));
  assert.ok(analysis.critical_requirements.includes('Data Security'));
  assert.ok(analysis.optional_requirements.includes('Microsoft Fabric'));
});

void test('Security Architect scores highly for aligned security JD without optional Fabric', () => {
  const result = scoreStructuredCandidate(
    profile('Lead Information Security Architect', securityResume, 18),
    analyzeJobStructure(securityJd, 'Data Security Architect'),
  );
  assert.ok(result.domain_match_score! >= 85);
  assert.ok(result.overall_score >= 80, `received ${result.overall_score}`);
  assert.ok(result.matched_skills.includes('RBAC'));
  assert.equal(
    result.requirement_results?.find((item) => item.requirement === 'Microsoft Fabric')?.status,
    'not_found',
  );
});

void test('wrong-career pairs are capped and cannot become strong matches', () => {
  const security = profile('Lead Information Security Architect', securityResume, 18);
  const qa = profile('Quality Engineering Lead', qaResume, 8);
  const developer = profile('Senior Java Software Engineer', developerResume, 9);
  assert.ok(scoreStructuredCandidate(security, analyzeJobStructure(qaJd, 'QA Automation Lead')).overall_score <= 35);
  assert.ok(scoreStructuredCandidate(security, analyzeJobStructure(developerJd, 'Java Developer')).overall_score <= 35);
  assert.ok(scoreStructuredCandidate(qa, analyzeJobStructure(securityJd, 'Data Security Architect')).overall_score <= 35);
  assert.ok(scoreStructuredCandidate(developer, analyzeJobStructure(securityJd, 'Data Security Architect')).overall_score <= 35);
  assert.ok(scoreStructuredCandidate(developer, analyzeJobStructure(qaJd, 'QA Automation Lead')).overall_score <= 35);
});

void test('genuine QA and developer candidates remain strong in their professions', () => {
  const qa = scoreStructuredCandidate(
    profile('Quality Engineering Lead', qaResume, 8),
    analyzeJobStructure(qaJd, 'QA Automation Lead'),
  );
  const developer = scoreStructuredCandidate(
    profile('Senior Java Software Engineer', developerResume, 9),
    analyzeJobStructure(developerJd, 'Java Backend Developer'),
  );
  assert.ok(qa.overall_score >= 80, `QA received ${qa.overall_score}`);
  assert.ok(developer.overall_score >= 70, `developer received ${developer.overall_score}`);
});
