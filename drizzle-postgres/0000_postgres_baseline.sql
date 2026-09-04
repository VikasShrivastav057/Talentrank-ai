CREATE TABLE "app_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token_hash" text NOT NULL,
	"session_version" bigint DEFAULT 1 NOT NULL,
	"last_seen_at" bigint,
	"ip_address" text,
	"user_agent" text,
	"expires_at" bigint NOT NULL,
	"created_at" bigint NOT NULL,
	CONSTRAINT "app_sessions_token_hash_unique" UNIQUE("token_hash")
);

--> statement-breakpoint
ALTER TABLE "app_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "app_users" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"email" text NOT NULL,
	"full_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"password_salt" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"email_verified" bigint DEFAULT 0 NOT NULL,
	"job_title" text,
	"phone_number" text,
	"invitation_accepted_at" bigint,
	"last_login_at" bigint,
	"session_version" bigint DEFAULT 1 NOT NULL,
	"role" text DEFAULT 'recruiter' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "app_users_email_unique" UNIQUE("email")
);

--> statement-breakpoint
ALTER TABLE "app_users" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"job_id" text NOT NULL,
	"resume_id" text,
	"application_date" bigint NOT NULL,
	"source" text NOT NULL,
	"status" text DEFAULT 'New' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "applications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"metadata_json" text DEFAULT '{}' NOT NULL,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "auth_attempts" (
	"attempt_key" text PRIMARY KEY NOT NULL,
	"failure_count" bigint DEFAULT 0 NOT NULL,
	"locked_until" bigint,
	"updated_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "auth_attempts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidate_best_fit_titles" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"job_title" text NOT NULL,
	"confidence" double precision NOT NULL,
	"reason" text NOT NULL,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "candidate_best_fit_titles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidate_job_scores" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"job_id" text NOT NULL,
	"overall_score" bigint NOT NULL,
	"domain_match_score" bigint DEFAULT 0 NOT NULL,
	"must_have_score" bigint NOT NULL,
	"experience_score" bigint NOT NULL,
	"project_score" bigint NOT NULL,
	"preferred_score" bigint NOT NULL,
	"evidence_score" bigint NOT NULL,
	"matched_skills_json" text NOT NULL,
	"missing_skills_json" text NOT NULL,
	"strengths_json" text NOT NULL,
	"gaps_json" text NOT NULL,
	"recommendation" text NOT NULL,
	"resume_evidence_json" text NOT NULL,
	"model_used" text NOT NULL,
	"detailed_breakdown_json" text DEFAULT '{}' NOT NULL,
	"requirement_results_json" text DEFAULT '[]' NOT NULL,
	"match_level" text DEFAULT 'Weak Match' NOT NULL,
	"scoring_version" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"professional_function_match" bigint DEFAULT 0 NOT NULL,
	"role_match" bigint DEFAULT 0 NOT NULL,
	"critical_requirement_match" bigint DEFAULT 0 NOT NULL,
	"responsibility_match" bigint DEFAULT 0 NOT NULL,
	"functional_experience_match" bigint DEFAULT 0 NOT NULL,
	"technical_match" bigint DEFAULT 0 NOT NULL,
	"platform_match" bigint DEFAULT 0 NOT NULL,
	"candidate_category" text DEFAULT 'NOT_RECOMMENDED' NOT NULL,
	"explanation" text,
	"potential_gap" text,
	"ai_recruiter_notes_json" text DEFAULT '{}' NOT NULL,
	"notes_version" text,
	"notes_status" text DEFAULT 'pending' NOT NULL,
	"notes_updated_at" bigint,
	"scored_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "candidate_job_scores" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidate_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"author_user_id" text NOT NULL,
	"note" text NOT NULL,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "candidate_notes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidate_resumes" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"original_filename" text NOT NULL,
	"storage_path" text NOT NULL,
	"content_type" text,
	"resume_text" text,
	"resume_hash" text NOT NULL,
	"file_size" bigint DEFAULT 0 NOT NULL,
	"extracted_char_count" bigint DEFAULT 0 NOT NULL,
	"page_count" bigint,
	"parser_version" text,
	"completeness_status" text DEFAULT 'INCOMPLETE' NOT NULL,
	"completeness_score" bigint DEFAULT 0 NOT NULL,
	"parse_attempts" bigint DEFAULT 1 NOT NULL,
	"last_parse_error" text,
	"last_processed_at" bigint,
	"structured_resume_json" text DEFAULT '{}' NOT NULL,
	"uploaded_at" bigint NOT NULL,
	"is_current" boolean DEFAULT true NOT NULL
);

--> statement-breakpoint
ALTER TABLE "candidate_resumes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidate_skills" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"skill" text NOT NULL,
	"evidence_level" text NOT NULL,
	"evidence" text
);

--> statement-breakpoint
ALTER TABLE "candidate_skills" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidate_status_history" (
	"id" text PRIMARY KEY NOT NULL,
	"candidate_id" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"changed_by_user_id" text NOT NULL,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "candidate_status_history" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "candidates" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text,
	"phone" text,
	"location" text,
	"linkedin_url" text,
	"current_title" text,
	"current_company" text,
	"total_experience" double precision,
	"relevant_experience" double precision,
	"skills_json" text DEFAULT '[]' NOT NULL,
	"tools_json" text DEFAULT '[]' NOT NULL,
	"certifications_json" text DEFAULT '[]' NOT NULL,
	"domains_json" text DEFAULT '[]' NOT NULL,
	"education_json" text DEFAULT '[]' NOT NULL,
	"projects_json" text DEFAULT '[]' NOT NULL,
	"previous_companies_json" text DEFAULT '[]' NOT NULL,
	"ai_summary" text,
	"primary_role" text,
	"primary_domain" text,
	"related_roles_json" text DEFAULT '[]' NOT NULL,
	"domain_strengths_json" text DEFAULT '[]' NOT NULL,
	"architecture_level" text,
	"architecture_ownership_level" bigint DEFAULT 0 NOT NULL,
	"primary_role_confidence" bigint DEFAULT 0 NOT NULL,
	"developer_strength" bigint DEFAULT 0 NOT NULL,
	"architect_strength" bigint DEFAULT 0 NOT NULL,
	"seniority" text,
	"leadership_level" text,
	"classification_reason_json" text DEFAULT '[]' NOT NULL,
	"specialization_json" text DEFAULT '[]' NOT NULL,
	"classification_version" text,
	"classification_data_json" text DEFAULT '{}' NOT NULL,
	"professional_function" text,
	"secondary_professional_functions_json" text DEFAULT '[]' NOT NULL,
	"function_confidence" bigint DEFAULT 0 NOT NULL,
	"functional_experience_years" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'New' NOT NULL,
	"source" text DEFAULT 'Manual upload' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "candidates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "job_requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"requirement" text NOT NULL,
	"category" text NOT NULL,
	"weight" double precision NOT NULL
);

--> statement-breakpoint
ALTER TABLE "job_requirements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"title" text NOT NULL,
	"client" text,
	"location" text,
	"employment_type" text,
	"minimum_experience" double precision,
	"jd_text" text NOT NULL,
	"required_skills_json" text DEFAULT '[]' NOT NULL,
	"preferred_skills_json" text DEFAULT '[]' NOT NULL,
	"certifications_json" text DEFAULT '[]' NOT NULL,
	"domain_experience" text,
	"notes" text,
	"structured_jd_json" text DEFAULT '{}' NOT NULL,
	"job_family" text,
	"primary_role" text,
	"role_type" text,
	"required_architecture_level" bigint DEFAULT 0 NOT NULL,
	"job_description_hash" text,
	"critical_requirements_json" text DEFAULT '[]' NOT NULL,
	"important_requirements_json" text DEFAULT '[]' NOT NULL,
	"optional_requirements_json" text DEFAULT '[]' NOT NULL,
	"analysis_version" text,
	"matching_status" text DEFAULT 'pending' NOT NULL,
	"matching_error" text,
	"last_matched_at" bigint,
	"professional_function" text,
	"platform" text,
	"status" text DEFAULT 'Open' NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "jobs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "login_events" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"organization_id" text,
	"email" text NOT NULL,
	"login_method" text NOT NULL,
	"logged_in_at" bigint NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"device_summary" text,
	"device_fingerprint_hash" text,
	"is_new_device" bigint DEFAULT 0 NOT NULL,
	"notification_sent" bigint DEFAULT 0 NOT NULL,
	"notification_error" text,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "login_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "organization_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"organization_name" text NOT NULL,
	"scoring_weights_json" text NOT NULL,
	"intake_settings_json" text DEFAULT '{}' NOT NULL,
	"updated_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "organization_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"updated_at" bigint DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "resume_processing_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"job_id" text,
	"filename" text NOT NULL,
	"status" text NOT NULL,
	"stage" text DEFAULT 'queued' NOT NULL,
	"progress" bigint DEFAULT 0 NOT NULL,
	"file_size" bigint DEFAULT 0 NOT NULL,
	"resume_hash" text,
	"storage_path" text,
	"attempt_count" bigint DEFAULT 1 NOT NULL,
	"completed_at" bigint,
	"error_code" text,
	"error_message" text,
	"candidate_id" text,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "resume_processing_jobs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "user_invitations" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"full_name" text NOT NULL,
	"organization_id" text NOT NULL,
	"invited_by" text NOT NULL,
	"job_title" text,
	"phone_number" text,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" bigint NOT NULL,
	"accepted_at" bigint,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	CONSTRAINT "user_invitations_token_hash_unique" UNIQUE("token_hash")
);

--> statement-breakpoint
ALTER TABLE "user_invitations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"email" text NOT NULL,
	"full_name" text,
	"role" text DEFAULT 'recruiter' NOT NULL,
	"created_at" bigint NOT NULL
);

--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE INDEX "idx_app_sessions_token" ON "app_sessions" USING btree ("token_hash");
--> statement-breakpoint
CREATE INDEX "idx_app_sessions_user" ON "app_sessions" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "idx_users_org_status" ON "app_users" USING btree ("organization_id","status");
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_one_global_admin" ON "app_users" USING btree ("role") WHERE "app_users"."role" = 'admin';
--> statement-breakpoint
CREATE INDEX "idx_applications_job" ON "applications" USING btree ("job_id");
--> statement-breakpoint
CREATE INDEX "idx_applications_candidate" ON "applications" USING btree ("candidate_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_applications_candidate_job" ON "applications" USING btree ("candidate_id","job_id");
--> statement-breakpoint
CREATE INDEX "idx_audit_org_created" ON "audit_logs" USING btree ("organization_id","created_at");
--> statement-breakpoint
CREATE INDEX "idx_best_fit_candidate" ON "candidate_best_fit_titles" USING btree ("candidate_id");
--> statement-breakpoint
CREATE INDEX "idx_best_fit_title" ON "candidate_best_fit_titles" USING btree ("job_title");
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_scores_candidate_job" ON "candidate_job_scores" USING btree ("candidate_id","job_id");
--> statement-breakpoint
CREATE INDEX "idx_scores_job_score" ON "candidate_job_scores" USING btree ("job_id","overall_score");
--> statement-breakpoint
CREATE INDEX "idx_scores_job_level_score" ON "candidate_job_scores" USING btree ("job_id","match_level","overall_score");
--> statement-breakpoint
CREATE INDEX "idx_notes_candidate_created" ON "candidate_notes" USING btree ("candidate_id","created_at");
--> statement-breakpoint
CREATE INDEX "idx_resumes_candidate" ON "candidate_resumes" USING btree ("candidate_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_resumes_hash" ON "candidate_resumes" USING btree ("resume_hash");
--> statement-breakpoint
CREATE INDEX "idx_candidate_skills_candidate" ON "candidate_skills" USING btree ("candidate_id");
--> statement-breakpoint
CREATE INDEX "idx_candidate_skills_skill" ON "candidate_skills" USING btree ("skill");
--> statement-breakpoint
CREATE INDEX "idx_status_history_candidate" ON "candidate_status_history" USING btree ("candidate_id");
--> statement-breakpoint
CREATE INDEX "idx_candidates_org_status" ON "candidates" USING btree ("organization_id","status");
--> statement-breakpoint
CREATE INDEX "idx_candidates_org_role" ON "candidates" USING btree ("organization_id","primary_role");
--> statement-breakpoint
CREATE INDEX "idx_candidates_org_domain_updated" ON "candidates" USING btree ("organization_id","primary_domain","updated_at");
--> statement-breakpoint
CREATE INDEX "idx_candidates_org_title" ON "candidates" USING btree ("organization_id","current_title");
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_candidates_org_email" ON "candidates" USING btree ("organization_id","email");
--> statement-breakpoint
CREATE INDEX "idx_job_requirements_job" ON "job_requirements" USING btree ("job_id");
--> statement-breakpoint
CREATE INDEX "idx_jobs_org_status" ON "jobs" USING btree ("organization_id","status");
--> statement-breakpoint
CREATE INDEX "idx_jobs_org_updated" ON "jobs" USING btree ("organization_id","updated_at");
--> statement-breakpoint
CREATE INDEX "idx_login_events_created" ON "login_events" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX "idx_processing_org_status" ON "resume_processing_jobs" USING btree ("organization_id","status");
--> statement-breakpoint
CREATE INDEX "idx_processing_org_created" ON "resume_processing_jobs" USING btree ("organization_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_invitation_open_email" ON "user_invitations" USING btree ("email") WHERE "user_invitations"."status" = 'pending';
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_users_org_email" ON "users" USING btree ("organization_id","email");
