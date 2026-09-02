import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const organizations = sqliteTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: integer('created_at').notNull(),
});

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    email: text('email').notNull(),
    fullName: text('full_name'),
    role: text('role').notNull().default('recruiter'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_users_org_email').on(table.organizationId, table.email),
  ],
);

export const candidates = sqliteTable(
  'candidates',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    fullName: text('full_name').notNull(),
    email: text('email'),
    phone: text('phone'),
    location: text('location'),
    linkedinUrl: text('linkedin_url'),
    currentTitle: text('current_title'),
    currentCompany: text('current_company'),
    totalExperience: real('total_experience'),
    relevantExperience: real('relevant_experience'),
    skillsJson: text('skills_json').notNull().default('[]'),
    toolsJson: text('tools_json').notNull().default('[]'),
    certificationsJson: text('certifications_json').notNull().default('[]'),
    domainsJson: text('domains_json').notNull().default('[]'),
    educationJson: text('education_json').notNull().default('[]'),
    projectsJson: text('projects_json').notNull().default('[]'),
    previousCompaniesJson: text('previous_companies_json')
      .notNull()
      .default('[]'),
    aiSummary: text('ai_summary'),
    primaryRole: text('primary_role'),
    primaryDomain: text('primary_domain'),
    relatedRolesJson: text('related_roles_json').notNull().default('[]'),
    domainStrengthsJson: text('domain_strengths_json').notNull().default('[]'),
    architectureLevel: text('architecture_level'),
    architectureOwnershipLevel: integer('architecture_ownership_level')
      .notNull()
      .default(0),
    primaryRoleConfidence: integer('primary_role_confidence')
      .notNull()
      .default(0),
    developerStrength: integer('developer_strength').notNull().default(0),
    architectStrength: integer('architect_strength').notNull().default(0),
    seniority: text('seniority'),
    leadershipLevel: text('leadership_level'),
    classificationReasonJson: text('classification_reason_json')
      .notNull()
      .default('[]'),
    specializationJson: text('specialization_json').notNull().default('[]'),
    classificationVersion: text('classification_version'),
    classificationDataJson: text('classification_data_json')
      .notNull()
      .default('{}'),
    professionalFunction: text('professional_function'),
    secondaryProfessionalFunctionsJson: text(
      'secondary_professional_functions_json',
    )
      .notNull()
      .default('[]'),
    functionConfidence: integer('function_confidence').notNull().default(0),
    functionalExperienceYears: real('functional_experience_years')
      .notNull()
      .default(0),
    status: text('status').notNull().default('New'),
    source: text('source').notNull().default('Manual upload'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_candidates_org_status').on(table.organizationId, table.status),
    index('idx_candidates_org_role').on(
      table.organizationId,
      table.primaryRole,
    ),
    index('idx_candidates_org_domain_updated').on(
      table.organizationId,
      table.primaryDomain,
      table.updatedAt,
    ),
    index('idx_candidates_org_title').on(
      table.organizationId,
      table.currentTitle,
    ),
    uniqueIndex('idx_candidates_org_email').on(
      table.organizationId,
      table.email,
    ),
  ],
);

export const candidateResumes = sqliteTable(
  'candidate_resumes',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    originalFilename: text('original_filename').notNull(),
    storagePath: text('storage_path').notNull(),
    contentType: text('content_type'),
    resumeText: text('resume_text'),
    resumeHash: text('resume_hash').notNull(),
    fileSize: integer('file_size').notNull().default(0),
    extractedCharCount: integer('extracted_char_count').notNull().default(0),
    pageCount: integer('page_count'),
    parserVersion: text('parser_version'),
    completenessStatus: text('completeness_status')
      .notNull()
      .default('INCOMPLETE'),
    completenessScore: integer('completeness_score').notNull().default(0),
    parseAttempts: integer('parse_attempts').notNull().default(1),
    lastParseError: text('last_parse_error'),
    lastProcessedAt: integer('last_processed_at'),
    structuredResumeJson: text('structured_resume_json')
      .notNull()
      .default('{}'),
    uploadedAt: integer('uploaded_at').notNull(),
    isCurrent: integer('is_current', { mode: 'boolean' })
      .notNull()
      .default(true),
  },
  (table) => [
    index('idx_resumes_candidate').on(table.candidateId),
    uniqueIndex('idx_resumes_hash').on(table.resumeHash),
  ],
);

export const candidateSkills = sqliteTable(
  'candidate_skills',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    skill: text('skill').notNull(),
    evidenceLevel: text('evidence_level').notNull(),
    evidence: text('evidence'),
  },
  (table) => [
    index('idx_candidate_skills_candidate').on(table.candidateId),
    index('idx_candidate_skills_skill').on(table.skill),
  ],
);

export const jobs = sqliteTable(
  'jobs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    title: text('title').notNull(),
    client: text('client'),
    location: text('location'),
    employmentType: text('employment_type'),
    minimumExperience: real('minimum_experience'),
    jdText: text('jd_text').notNull(),
    requiredSkillsJson: text('required_skills_json').notNull().default('[]'),
    preferredSkillsJson: text('preferred_skills_json').notNull().default('[]'),
    certificationsJson: text('certifications_json').notNull().default('[]'),
    domainExperience: text('domain_experience'),
    notes: text('notes'),
    structuredJdJson: text('structured_jd_json').notNull().default('{}'),
    jobFamily: text('job_family'),
    primaryRole: text('primary_role'),
    roleType: text('role_type'),
    requiredArchitectureLevel: integer('required_architecture_level')
      .notNull()
      .default(0),
    jobDescriptionHash: text('job_description_hash'),
    criticalRequirementsJson: text('critical_requirements_json')
      .notNull()
      .default('[]'),
    importantRequirementsJson: text('important_requirements_json')
      .notNull()
      .default('[]'),
    optionalRequirementsJson: text('optional_requirements_json')
      .notNull()
      .default('[]'),
    analysisVersion: text('analysis_version'),
    matchingStatus: text('matching_status').notNull().default('pending'),
    matchingError: text('matching_error'),
    lastMatchedAt: integer('last_matched_at'),
    professionalFunction: text('professional_function'),
    platform: text('platform'),
    status: text('status').notNull().default('Open'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_jobs_org_status').on(table.organizationId, table.status),
    index('idx_jobs_org_updated').on(table.organizationId, table.updatedAt),
  ],
);

export const jobRequirements = sqliteTable(
  'job_requirements',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id').notNull(),
    requirement: text('requirement').notNull(),
    category: text('category').notNull(),
    weight: real('weight').notNull(),
  },
  (table) => [index('idx_job_requirements_job').on(table.jobId)],
);

export const applications = sqliteTable(
  'applications',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    jobId: text('job_id').notNull(),
    resumeId: text('resume_id'),
    applicationDate: integer('application_date').notNull(),
    source: text('source').notNull(),
    status: text('status').notNull().default('New'),
  },
  (table) => [
    index('idx_applications_job').on(table.jobId),
    index('idx_applications_candidate').on(table.candidateId),
    uniqueIndex('idx_applications_candidate_job').on(
      table.candidateId,
      table.jobId,
    ),
  ],
);

export const candidateJobScores = sqliteTable(
  'candidate_job_scores',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    jobId: text('job_id').notNull(),
    overallScore: integer('overall_score').notNull(),
    domainMatchScore: integer('domain_match_score').notNull().default(0),
    mustHaveScore: integer('must_have_score').notNull(),
    experienceScore: integer('experience_score').notNull(),
    projectScore: integer('project_score').notNull(),
    preferredScore: integer('preferred_score').notNull(),
    evidenceScore: integer('evidence_score').notNull(),
    matchedSkillsJson: text('matched_skills_json').notNull(),
    missingSkillsJson: text('missing_skills_json').notNull(),
    strengthsJson: text('strengths_json').notNull(),
    gapsJson: text('gaps_json').notNull(),
    recommendation: text('recommendation').notNull(),
    resumeEvidenceJson: text('resume_evidence_json').notNull(),
    modelUsed: text('model_used').notNull(),
    detailedBreakdownJson: text('detailed_breakdown_json')
      .notNull()
      .default('{}'),
    requirementResultsJson: text('requirement_results_json')
      .notNull()
      .default('[]'),
    matchLevel: text('match_level').notNull().default('Weak Match'),
    scoringVersion: text('scoring_version'),
    status: text('status').notNull().default('pending'),
    errorMessage: text('error_message'),
    professionalFunctionMatch: integer('professional_function_match')
      .notNull()
      .default(0),
    roleMatch: integer('role_match').notNull().default(0),
    criticalRequirementMatch: integer('critical_requirement_match')
      .notNull()
      .default(0),
    responsibilityMatch: integer('responsibility_match').notNull().default(0),
    functionalExperienceMatch: integer('functional_experience_match')
      .notNull()
      .default(0),
    technicalMatch: integer('technical_match').notNull().default(0),
    platformMatch: integer('platform_match').notNull().default(0),
    candidateCategory: text('candidate_category')
      .notNull()
      .default('NOT_RECOMMENDED'),
    explanation: text('explanation'),
    potentialGap: text('potential_gap'),
    aiRecruiterNotesJson: text('ai_recruiter_notes_json')
      .notNull()
      .default('{}'),
    notesVersion: text('notes_version'),
    notesStatus: text('notes_status').notNull().default('pending'),
    notesUpdatedAt: integer('notes_updated_at'),
    scoredAt: integer('scored_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_scores_candidate_job').on(table.candidateId, table.jobId),
    index('idx_scores_job_score').on(table.jobId, table.overallScore),
    index('idx_scores_job_level_score').on(
      table.jobId,
      table.matchLevel,
      table.overallScore,
    ),
  ],
);

export const candidateBestFitTitles = sqliteTable(
  'candidate_best_fit_titles',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    jobTitle: text('job_title').notNull(),
    confidence: real('confidence').notNull(),
    reason: text('reason').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_best_fit_candidate').on(table.candidateId),
    index('idx_best_fit_title').on(table.jobTitle),
  ],
);

export const candidateNotes = sqliteTable(
  'candidate_notes',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    authorUserId: text('author_user_id').notNull(),
    note: text('note').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_notes_candidate_created').on(table.candidateId, table.createdAt),
  ],
);

export const candidateStatusHistory = sqliteTable(
  'candidate_status_history',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    changedByUserId: text('changed_by_user_id').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('idx_status_history_candidate').on(table.candidateId)],
);

export const resumeProcessingJobs = sqliteTable(
  'resume_processing_jobs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    jobId: text('job_id'),
    filename: text('filename').notNull(),
    status: text('status').notNull(),
    stage: text('stage').notNull().default('queued'),
    progress: integer('progress').notNull().default(0),
    fileSize: integer('file_size').notNull().default(0),
    resumeHash: text('resume_hash'),
    storagePath: text('storage_path'),
    attemptCount: integer('attempt_count').notNull().default(1),
    completedAt: integer('completed_at'),
    errorCode: text('error_code'),
    errorMessage: text('error_message'),
    candidateId: text('candidate_id'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('idx_processing_org_status').on(table.organizationId, table.status),
    index('idx_processing_org_created').on(
      table.organizationId,
      table.createdAt,
    ),
  ],
);

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    userId: text('user_id').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    index('idx_audit_org_created').on(table.organizationId, table.createdAt),
  ],
);

export const appUsers = sqliteTable('app_users', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  passwordSalt: text('password_salt').notNull(),
  role: text('role').notNull().default('recruiter'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const appSessions = sqliteTable(
  'app_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('idx_app_sessions_token').on(table.tokenHash)],
);

export const organizationSettings = sqliteTable('organization_settings', {
  organizationId: text('organization_id').primaryKey(),
  organizationName: text('organization_name').notNull(),
  scoringWeightsJson: text('scoring_weights_json').notNull(),
  intakeSettingsJson: text('intake_settings_json').notNull().default('{}'),
  updatedAt: integer('updated_at').notNull(),
});
