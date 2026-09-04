import { sql } from 'drizzle-orm';
import {
  index,
  bigint,
  boolean,
  doublePrecision,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  status: text('status').notNull().default('active'),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull().default(0),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
}).enableRLS();

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    email: text('email').notNull(),
    fullName: text('full_name'),
    role: text('role').notNull().default('recruiter'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    uniqueIndex('idx_users_org_email').on(table.organizationId, table.email),
  ],
).enableRLS();

export const candidates = pgTable(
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
    totalExperience: doublePrecision('total_experience'),
    relevantExperience: doublePrecision('relevant_experience'),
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
    architectureOwnershipLevel: bigint('architecture_ownership_level', { mode: 'number' })
      .notNull()
      .default(0),
    primaryRoleConfidence: bigint('primary_role_confidence', { mode: 'number' })
      .notNull()
      .default(0),
    developerStrength: bigint('developer_strength', { mode: 'number' }).notNull().default(0),
    architectStrength: bigint('architect_strength', { mode: 'number' }).notNull().default(0),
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
    functionConfidence: bigint('function_confidence', { mode: 'number' }).notNull().default(0),
    functionalExperienceYears: doublePrecision('functional_experience_years')
      .notNull()
      .default(0),
    status: text('status').notNull().default('New'),
    source: text('source').notNull().default('Manual upload'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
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
).enableRLS();

export const candidateResumes = pgTable(
  'candidate_resumes',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    originalFilename: text('original_filename').notNull(),
    storagePath: text('storage_path').notNull(),
    contentType: text('content_type'),
    resumeText: text('resume_text'),
    resumeHash: text('resume_hash').notNull(),
    fileSize: bigint('file_size', { mode: 'number' }).notNull().default(0),
    extractedCharCount: bigint('extracted_char_count', { mode: 'number' }).notNull().default(0),
    pageCount: bigint('page_count', { mode: 'number' }),
    parserVersion: text('parser_version'),
    completenessStatus: text('completeness_status')
      .notNull()
      .default('INCOMPLETE'),
    completenessScore: bigint('completeness_score', { mode: 'number' }).notNull().default(0),
    parseAttempts: bigint('parse_attempts', { mode: 'number' }).notNull().default(1),
    lastParseError: text('last_parse_error'),
    lastProcessedAt: bigint('last_processed_at', { mode: 'number' }),
    structuredResumeJson: text('structured_resume_json')
      .notNull()
      .default('{}'),
    uploadedAt: bigint('uploaded_at', { mode: 'number' }).notNull(),
    isCurrent: boolean('is_current')
      .notNull()
      .default(true),
  },
  (table) => [
    index('idx_resumes_candidate').on(table.candidateId),
    uniqueIndex('idx_resumes_hash').on(table.resumeHash),
  ],
).enableRLS();

export const candidateSkills = pgTable(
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
).enableRLS();

export const jobs = pgTable(
  'jobs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    title: text('title').notNull(),
    client: text('client'),
    location: text('location'),
    employmentType: text('employment_type'),
    minimumExperience: doublePrecision('minimum_experience'),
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
    requiredArchitectureLevel: bigint('required_architecture_level', { mode: 'number' })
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
    lastMatchedAt: bigint('last_matched_at', { mode: 'number' }),
    professionalFunction: text('professional_function'),
    platform: text('platform'),
    status: text('status').notNull().default('Open'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_jobs_org_status').on(table.organizationId, table.status),
    index('idx_jobs_org_updated').on(table.organizationId, table.updatedAt),
  ],
).enableRLS();

export const jobRequirements = pgTable(
  'job_requirements',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id').notNull(),
    requirement: text('requirement').notNull(),
    category: text('category').notNull(),
    weight: doublePrecision('weight').notNull(),
  },
  (table) => [index('idx_job_requirements_job').on(table.jobId)],
).enableRLS();

export const applications = pgTable(
  'applications',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    jobId: text('job_id').notNull(),
    resumeId: text('resume_id'),
    applicationDate: bigint('application_date', { mode: 'number' }).notNull(),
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
).enableRLS();

export const candidateJobScores = pgTable(
  'candidate_job_scores',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    jobId: text('job_id').notNull(),
    overallScore: bigint('overall_score', { mode: 'number' }).notNull(),
    domainMatchScore: bigint('domain_match_score', { mode: 'number' }).notNull().default(0),
    mustHaveScore: bigint('must_have_score', { mode: 'number' }).notNull(),
    experienceScore: bigint('experience_score', { mode: 'number' }).notNull(),
    projectScore: bigint('project_score', { mode: 'number' }).notNull(),
    preferredScore: bigint('preferred_score', { mode: 'number' }).notNull(),
    evidenceScore: bigint('evidence_score', { mode: 'number' }).notNull(),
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
    professionalFunctionMatch: bigint('professional_function_match', { mode: 'number' })
      .notNull()
      .default(0),
    roleMatch: bigint('role_match', { mode: 'number' }).notNull().default(0),
    criticalRequirementMatch: bigint('critical_requirement_match', { mode: 'number' })
      .notNull()
      .default(0),
    responsibilityMatch: bigint('responsibility_match', { mode: 'number' }).notNull().default(0),
    functionalExperienceMatch: bigint('functional_experience_match', { mode: 'number' })
      .notNull()
      .default(0),
    technicalMatch: bigint('technical_match', { mode: 'number' }).notNull().default(0),
    platformMatch: bigint('platform_match', { mode: 'number' }).notNull().default(0),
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
    notesUpdatedAt: bigint('notes_updated_at', { mode: 'number' }),
    scoredAt: bigint('scored_at', { mode: 'number' }).notNull(),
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
).enableRLS();

export const candidateBestFitTitles = pgTable(
  'candidate_best_fit_titles',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    jobTitle: text('job_title').notNull(),
    confidence: doublePrecision('confidence').notNull(),
    reason: text('reason').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_best_fit_candidate').on(table.candidateId),
    index('idx_best_fit_title').on(table.jobTitle),
  ],
).enableRLS();

export const candidateNotes = pgTable(
  'candidate_notes',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    authorUserId: text('author_user_id').notNull(),
    note: text('note').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_notes_candidate_created').on(table.candidateId, table.createdAt),
  ],
).enableRLS();

export const candidateStatusHistory = pgTable(
  'candidate_status_history',
  {
    id: text('id').primaryKey(),
    candidateId: text('candidate_id').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    changedByUserId: text('changed_by_user_id').notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_status_history_candidate').on(table.candidateId)],
).enableRLS();

export const resumeProcessingJobs = pgTable(
  'resume_processing_jobs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    jobId: text('job_id'),
    filename: text('filename').notNull(),
    status: text('status').notNull(),
    stage: text('stage').notNull().default('queued'),
    progress: bigint('progress', { mode: 'number' }).notNull().default(0),
    fileSize: bigint('file_size', { mode: 'number' }).notNull().default(0),
    resumeHash: text('resume_hash'),
    storagePath: text('storage_path'),
    attemptCount: bigint('attempt_count', { mode: 'number' }).notNull().default(1),
    completedAt: bigint('completed_at', { mode: 'number' }),
    errorCode: text('error_code'),
    errorMessage: text('error_message'),
    candidateId: text('candidate_id'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
    updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_processing_org_status').on(table.organizationId, table.status),
    index('idx_processing_org_created').on(
      table.organizationId,
      table.createdAt,
    ),
  ],
).enableRLS();

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id').notNull(),
    userId: text('user_id').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('idx_audit_org_created').on(table.organizationId, table.createdAt),
  ],
).enableRLS();

export const appUsers = pgTable('app_users', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  passwordSalt: text('password_salt').notNull(),
  status: text('status').notNull().default('active'),
  emailVerified: bigint('email_verified', { mode: 'number' }).notNull().default(0),
  jobTitle: text('job_title'),
  phoneNumber: text('phone_number'),
  invitationAcceptedAt: bigint('invitation_accepted_at', { mode: 'number' }),
  lastLoginAt: bigint('last_login_at', { mode: 'number' }),
  sessionVersion: bigint('session_version', { mode: 'number' }).notNull().default(1),
  role: text('role').notNull().default('recruiter'),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
}, (table) => [
  index('idx_users_org_status').on(table.organizationId, table.status),
  uniqueIndex('idx_one_global_admin').on(table.role).where(sql`${table.role} = 'admin'`),
]).enableRLS();

export const appSessions = pgTable(
  'app_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    sessionVersion: bigint('session_version', { mode: 'number' }).notNull().default(1),
    lastSeenAt: bigint('last_seen_at', { mode: 'number' }),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [index('idx_app_sessions_token').on(table.tokenHash), index('idx_app_sessions_user').on(table.userId)],
).enableRLS();

export const organizationSettings = pgTable('organization_settings', {
  organizationId: text('organization_id').primaryKey(),
  organizationName: text('organization_name').notNull(),
  scoringWeightsJson: text('scoring_weights_json').notNull(),
  intakeSettingsJson: text('intake_settings_json').notNull().default('{}'),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
}).enableRLS();

export const userInvitations = pgTable('user_invitations', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  organizationId: text('organization_id').notNull(),
  invitedBy: text('invited_by').notNull(),
  jobTitle: text('job_title'),
  phoneNumber: text('phone_number'),
  tokenHash: text('token_hash').notNull().unique(),
  status: text('status').notNull().default('pending'),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  acceptedAt: bigint('accepted_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
}, (table) => [
  uniqueIndex('idx_invitation_open_email').on(table.email).where(sql`${table.status} = 'pending'`),
]).enableRLS();

export const loginEvents = pgTable('login_events', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  organizationId: text('organization_id'),
  email: text('email').notNull(),
  loginMethod: text('login_method').notNull(),
  loggedInAt: bigint('logged_in_at', { mode: 'number' }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  deviceSummary: text('device_summary'),
  deviceFingerprintHash: text('device_fingerprint_hash'),
  isNewDevice: bigint('is_new_device', { mode: 'number' }).notNull().default(0),
  notificationSent: bigint('notification_sent', { mode: 'number' }).notNull().default(0),
  notificationError: text('notification_error'),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
}, (table) => [index('idx_login_events_created').on(table.createdAt)]).enableRLS();

export const authAttempts = pgTable('auth_attempts', {
  attemptKey: text('attempt_key').primaryKey(),
  failureCount: bigint('failure_count', { mode: 'number' }).notNull().default(0),
  lockedUntil: bigint('locked_until', { mode: 'number' }),
  updatedAt: bigint('updated_at', { mode: 'number' }).notNull(),
}).enableRLS();
