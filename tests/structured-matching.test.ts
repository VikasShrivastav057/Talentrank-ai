import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeJobStructure,
  scoreStructuredCandidate,
} from '../lib/job-intelligence.ts';
import type { CandidateProfile } from '../lib/recruiting.ts';
import { buildRecruiterNotes } from '../lib/recruiter-notes.ts';
import { buildCandidateInsights } from '../lib/candidate-insights.ts';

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

const architectResume = `
Principal Software Architect with 15 years of experience. Defined enterprise-wide target-state architecture and reference architecture across multiple systems. Owned platform architecture decisions, non-functional requirements, technology selection and architecture governance. Established architecture standards and led architecture reviews across multiple application teams. Directed solution architecture roadmaps for scalability, reliability and availability. Java, Spring Boot and microservices.
`;

const architectJd = `
Principal Software Architect. 12+ years required. Own enterprise-wide target-state software architecture across multiple systems. Define reference architecture, non-functional requirements, technology selection, architecture standards and governance. Lead architecture reviews and solution roadmaps for Java and Spring Boot platforms.
`;

void test('real Security Architect JD extracts profession-first critical requirements', () => {
  const analysis = analyzeJobStructure(securityJd, 'Data Security Architect');
  assert.equal(analysis.career_classification.primaryDomainId, 'cybersecurity');
  assert.equal(analysis.professional_function.primary, 'SECURITY');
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
  assert.ok(result.professional_function_match! >= 95);
  assert.ok(result.overall_score >= 80, `received ${result.overall_score}`);
  assert.ok(result.matched_skills.includes('RBAC'));
  assert.equal(
    result.requirement_results?.find(
      (item) => item.requirement === 'Microsoft Fabric',
    )?.status,
    'not_found',
  );
});

void test('wrong-career pairs are capped and cannot become strong matches', () => {
  const security = profile(
    'Lead Information Security Architect',
    securityResume,
    18,
  );
  const qa = profile('Quality Engineering Lead', qaResume, 8);
  const developer = profile(
    'Senior Java Software Engineer',
    developerResume,
    9,
  );
  assert.ok(
    scoreStructuredCandidate(
      security,
      analyzeJobStructure(qaJd, 'QA Automation Lead'),
    ).overall_score <= 35,
  );
  assert.ok(
    scoreStructuredCandidate(
      security,
      analyzeJobStructure(developerJd, 'Java Developer'),
    ).overall_score <= 35,
  );
  assert.ok(
    scoreStructuredCandidate(
      qa,
      analyzeJobStructure(securityJd, 'Data Security Architect'),
    ).overall_score <= 35,
  );
  assert.ok(
    scoreStructuredCandidate(
      developer,
      analyzeJobStructure(securityJd, 'Data Security Architect'),
    ).overall_score <= 35,
  );
  assert.ok(
    scoreStructuredCandidate(
      developer,
      analyzeJobStructure(qaJd, 'QA Automation Lead'),
    ).overall_score <= 35,
  );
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
  assert.ok(
    developer.overall_score >= 70,
    `developer received ${developer.overall_score}`,
  );
});

void test('developer and architect role levels do not collapse into one ranking', () => {
  const developer = profile('Senior Java Developer', developerResume, 9);
  const architect = profile(
    'Principal Software Architect',
    architectResume,
    15,
  );
  const architectJob = analyzeJobStructure(
    architectJd,
    'Principal Software Architect',
  );
  const developerJob = analyzeJobStructure(
    developerJd,
    'Senior Java Backend Developer',
  );
  const developerForArchitect = scoreStructuredCandidate(
    developer,
    architectJob,
  );
  const architectForArchitect = scoreStructuredCandidate(
    architect,
    architectJob,
  );
  const developerForDeveloper = scoreStructuredCandidate(
    developer,
    developerJob,
  );
  assert.ok(developerForArchitect.overall_score <= 69);
  assert.ok(architectForArchitect.overall_score >= 80);
  assert.ok(developerForDeveloper.overall_score >= 70);
  assert.ok(
    architectForArchitect.overall_score > developerForArchitect.overall_score,
  );
});

void test('four-by-four career matrix only promotes aligned professions', () => {
  const candidates = [
    profile('Lead Information Security Architect', securityResume, 18),
    profile('Quality Engineering Lead', qaResume, 8),
    profile('Senior Java Developer', developerResume, 9),
    profile('Principal Software Architect', architectResume, 15),
  ];
  const jobs = [
    analyzeJobStructure(securityJd, 'Data Security Architect'),
    analyzeJobStructure(qaJd, 'QA Automation Lead'),
    analyzeJobStructure(developerJd, 'Senior Java Backend Developer'),
    analyzeJobStructure(architectJd, 'Principal Software Architect'),
  ];
  const matrix = candidates.map((candidate) =>
    jobs.map((job) => scoreStructuredCandidate(candidate, job).overall_score),
  );
  assert.ok(matrix[0][0] >= 80);
  assert.ok(matrix[1][1] >= 80);
  assert.ok(matrix[2][2] >= 70);
  assert.ok(matrix[3][3] >= 80);
  assert.ok(matrix[0][1] <= 35 && matrix[0][2] <= 35);
  assert.ok(matrix[1][0] <= 35 && matrix[1][2] <= 35);
  assert.ok(matrix[2][0] <= 35 && matrix[2][1] <= 35 && matrix[2][3] <= 69);
});

void test('dynamic platform specialization gates otherwise adjacent developers', () => {
  const muleSoftJd = analyzeJobStructure(
    'Senior MuleSoft Developer. 6+ years developing Anypoint Platform APIs, CloudHub integrations, API-led connectivity and enterprise middleware services.',
    'Senior MuleSoft Developer',
  );
  const muleSoft = profile(
    'Integration Consultant',
    '8 years developed MuleSoft APIs using Anypoint Platform, CloudHub, API-led connectivity and enterprise integration patterns.',
    8,
  );
  const javaOnly = profile('Senior Java Developer', developerResume, 9);
  const aligned = scoreStructuredCandidate(muleSoft, muleSoftJd);
  const unrelated = scoreStructuredCandidate(javaOnly, muleSoftJd);
  assert.ok(
    aligned.overall_score >= 70,
    `MuleSoft candidate received ${aligned.overall_score}`,
  );
  assert.ok(
    unrelated.overall_score <= 59,
    `generic Java candidate received ${unrelated.overall_score}`,
  );
});

void test('job responsibilities override an inflated architect title', () => {
  const analysis = analyzeJobStructure(
    `Salesforce Architect. Responsibilities: develop Apex classes, LWC components, triggers, SOQL queries and Flows. Build REST APIs, fix defects, write unit tests and deploy features through CI/CD. Five years of Salesforce development required.`,
    'Salesforce Architect',
  );
  assert.match(analysis.primary_role, /Salesforce Developer/);
  assert.equal(analysis.role_type, 'individual-contributor');
  assert.ok(analysis.required_architecture_level <= 2);
});

void test('Salesforce platform overlap cannot promote non-QA professions for a QA job', () => {
  const job = analyzeJobStructure(
    `${qaJd} Salesforce Sales Cloud and Service Cloud testing experience required.`,
    'Salesforce QA Automation Lead',
  );
  const cases = [
    profile(
      'Senior Salesforce Developer',
      '12 years developing Salesforce Apex, LWC, triggers, SOQL, integrations and Flows. Wrote Apex unit tests for classes developed and fixed defects during UAT.',
      12,
    ),
    profile(
      'Senior Salesforce CPQ Consultant',
      '15 years configuring Salesforce CPQ, product rules, pricing rules, approvals, quote templates and business processes. Supported users during UAT.',
      15,
    ),
    profile(
      'Salesforce Business Analyst',
      '10 years gathering Salesforce requirements, facilitating workshops, writing user stories and acceptance criteria, and mapping business processes.',
      10,
    ),
    profile(
      'Salesforce Solution Architect',
      '14 years defining Salesforce solution architecture, integration patterns, data models, governance and platform roadmaps.',
      14,
    ),
  ];
  for (const candidate of cases) {
    const score = scoreStructuredCandidate(candidate, job);
    assert.ok(score.overall_score <= 49, `${candidate.current_title} received ${score.overall_score}`);
    assert.ok(
      ['ADJACENT', 'NOT_RECOMMENDED'].includes(score.candidate_category ?? ''),
      `${candidate.current_title} was categorized ${score.candidate_category}`,
    );
  }
});

void test('substantial recent QA transition is eligible despite earlier development work', () => {
  const candidate = profile(
    'Salesforce QA Automation Engineer',
    `2012-2018 Salesforce Developer. Developed Apex, LWC and integrations.
2018-Present Salesforce QA Automation Engineer. Owned Salesforce test strategy, regression testing, test planning and defect management. Built Selenium and Playwright automation frameworks. Led API testing with Postman and release validation across Sales Cloud and Service Cloud.`,
    14,
  );
  const score = scoreStructuredCandidate(
    candidate,
    analyzeJobStructure(
      `${qaJd} Salesforce Sales Cloud testing required.`,
      'Salesforce QA Automation Lead',
    ),
  );
  assert.ok(score.professional_function_match! >= 90);
  assert.ok(score.overall_score >= 80, `transition candidate received ${score.overall_score}`);
  assert.ok(['EXCELLENT', 'STRONG'].includes(score.candidate_category ?? ''));
});

void test('incomplete resumes remain pending and never receive a confident score', () => {
  const candidate = profile('Senior Salesforce QA Engineer', qaResume, 8);
  candidate.resume_parse = {
    status: 'INCOMPLETE',
    score: 30,
    extractedCharacters: 500,
    pageCount: 3,
    employmentSignals: 0,
    sectionSignals: [],
    concerns: ['Incomplete extraction'],
    parserVersion: 'test',
  };
  const score = scoreStructuredCandidate(
    candidate,
    analyzeJobStructure(qaJd, 'QA Automation Lead'),
  );
  assert.equal(score.overall_score, 0);
  assert.equal(score.candidate_category, 'PENDING_REPROCESSING');
  assert.equal(score.match_level, 'Pending Reprocessing');
});

void test('Security Architect notes explain exact JD evidence and the optional technology gap', () => {
  const candidate = profile(
    'Lead Information Security Architect',
    securityResume,
    18,
  );
  const job = analyzeJobStructure(securityJd, 'Data Security Architect');
  const score = scoreStructuredCandidate(candidate, job);
  const notes = buildRecruiterNotes(candidate, job, score);
  assert.match(notes.whyFit.join(' '), /Data Security Architect/);
  assert.ok(notes.strongestMatches.includes('Security Architecture'));
  assert.ok(notes.strongestMatches.includes('RBAC'));
  assert.equal(
    notes.requirementAnalysis.find(
      (item) => item.requirement === 'Microsoft Fabric',
    )?.status,
    'Not Clearly Demonstrated',
  );
  assert.equal(
    notes.gaps.find((item) => item.requirement === 'Microsoft Fabric')
      ?.severity,
    'Minor Gap',
  );
});

void test('developer notes stay specific to the developer JD', () => {
  const candidate = profile(
    'Senior Java Software Engineer',
    developerResume,
    9,
  );
  const job = analyzeJobStructure(developerJd, 'Java Backend Developer');
  const score = scoreStructuredCandidate(candidate, job);
  const notes = buildRecruiterNotes(candidate, job, score);
  assert.match(notes.preview, /Java Backend Developer/);
  assert.ok(
    notes.strongestMatches.some((item) =>
      /Software Engineering|Backend Development|Java/i.test(item),
    ),
  );
  assert.doesNotMatch(notes.whyFit.join(' '), /test automation/i);
});

void test('QA notes emphasize QA ownership and produce targeted screening questions', () => {
  const candidate = profile('Quality Engineering Lead', qaResume, 8);
  const job = analyzeJobStructure(qaJd, 'QA Automation Lead');
  const score = scoreStructuredCandidate(candidate, job);
  const notes = buildRecruiterNotes(candidate, job, score);
  assert.ok(notes.strongestMatches.includes('Test Strategy'));
  assert.ok(notes.strongestMatches.includes('Test Automation'));
  assert.ok(notes.screeningQuestions.length >= 3);
  assert.ok(notes.relevantEvidence.every((item) => item.evidence.length > 10));
});

void test('a good match keeps missing requirements as validation points instead of invented evidence', () => {
  const candidate = profile(
    'Lead Information Security Architect',
    securityResume.replace(/Microsoft Purview/gi, 'information protection'),
    18,
  );
  const job = analyzeJobStructure(securityJd, 'Data Security Architect');
  const score = scoreStructuredCandidate(candidate, job);
  const notes = buildRecruiterNotes(candidate, job, score);
  const purview = notes.requirementAnalysis.find(
    (item) => item.requirement === 'Microsoft Purview',
  );
  assert.equal(purview?.status, 'Not Clearly Demonstrated');
  assert.equal(purview?.evidence, 'Not clearly demonstrated in the resume.');
  assert.ok(
    notes.screeningQuestions.some((question) => /Microsoft Purview/.test(question)),
  );
});

void test('adjacent developer notes reject misleading QA fit and differ by job', () => {
  const candidate = profile(
    'Senior Java Software Engineer',
    developerResume,
    9,
  );
  const developerJob = analyzeJobStructure(
    developerJd,
    'Java Backend Developer',
  );
  const qaJob = analyzeJobStructure(qaJd, 'QA Automation Lead');
  const developerNotes = buildRecruiterNotes(
    candidate,
    developerJob,
    scoreStructuredCandidate(candidate, developerJob),
  );
  const qaNotes = buildRecruiterNotes(
    candidate,
    qaJob,
    scoreStructuredCandidate(candidate, qaJob),
  );
  assert.notEqual(developerNotes.preview, qaNotes.preview);
  assert.equal(qaNotes.recommendation, 'Not Recommended');
  assert.match(qaNotes.whyFit[0], /not a strong functional match/i);
  assert.ok(
    qaNotes.risks.some((risk) => /function|profession/i.test(risk)),
  );
});

void test('two developers matched to the same job get their own evidence and screening prompts', () => {
  const job = analyzeJobStructure(
    'Salesforce Developer. Must have Salesforce Platform and Salesforce CPQ. Build and integrate Salesforce applications.',
    'Salesforce Developer',
  );
  assert.ok(job.critical_requirements.includes('Salesforce CPQ'));
  const candidates = [
    profile('Salesforce Developer', [
      'Salesforce Developer with 8 years of experience.',
      'Developed Salesforce Platform automation for the returns department and cut refund handling time by 25%.',
      'Implemented Salesforce CPQ product configuration and tested discount rules for field sales.',
      'Owned release validation and documented error recovery for the billing team.',
    ].join('\n'), 8),
    profile('Salesforce Developer', [
      'Salesforce Developer with 8 years of experience.',
      'Built Salesforce Platform integrations to sync pharmacy inventory and reduced reconciliation time by 30%.',
      'Developed Apex services and integrated application data with a healthcare reporting service.',
      'Owned deployment and validated retry handling for failed inventory transfers.',
    ].join('\n'), 8),
  ];
  const scores = candidates.map((candidate) => scoreStructuredCandidate(candidate, job));
  assert.equal(scores[0].professional_function_match, scores[1].professional_function_match);
  assert.match(scores[0].explanation ?? '', /refund handling/);
  assert.match(scores[1].explanation ?? '', /pharmacy inventory/);
  assert.match(scores[1].potential_gap ?? '', /Verify direct experience with Salesforce CPQ/i);
  assert.notEqual(scores[0].potential_gap, scores[1].potential_gap);

  const insights = candidates.map((candidate, index) => buildCandidateInsights(
    'Salesforce Developer with Salesforce Platform and Salesforce CPQ',
    {
      title: candidate.current_title,
      resumeText: candidate.resume_text ?? '',
      skills: candidate.skills,
      matched: scores[index].matched_skills,
      missing: scores[index].missing_skills,
      strengths: scores[index].strengths,
      evidence: scores[index].resume_evidence,
      relevantExperience: candidate.relevant_experience,
      evidenceScore: scores[index].evidence_score,
    },
  ));
  assert.match(insights[0].questions[0].question, /refund handling/);
  assert.match(insights[1].questions[0].question, /pharmacy inventory/);
  assert.ok(insights[1].redFlags.some((flag) => /Salesforce CPQ/.test(flag.detail)));
});

void test('an incomplete extraction gives a repair check without inventing screening questions', () => {
  const insights = buildCandidateInsights('Salesforce Developer', {
    title: 'Salesforce Developer',
    resumeText: 'Partial header and job title',
    resumeReady: false,
    skills: ['Salesforce'],
    matched: [],
    missing: [],
    strengths: [],
    evidence: [],
    relevantExperience: 0,
    evidenceScore: 0,
  });
  assert.deepEqual(insights.questions, []);
  assert.equal(insights.redFlags[0].label, 'Résumé extraction needs review');
});
