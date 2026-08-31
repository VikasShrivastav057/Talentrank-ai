CREATE TABLE `organizations` (`id` text PRIMARY KEY NOT NULL, `name` text NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE TABLE `users` (`id` text PRIMARY KEY NOT NULL, `organization_id` text NOT NULL, `email` text NOT NULL, `full_name` text, `role` text DEFAULT 'recruiter' NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_users_org_email` ON `users` (`organization_id`,`email`);
--> statement-breakpoint
CREATE TABLE `candidates` (`id` text PRIMARY KEY NOT NULL, `organization_id` text NOT NULL, `full_name` text NOT NULL, `email` text, `phone` text, `location` text, `linkedin_url` text, `current_title` text, `current_company` text, `total_experience` real, `relevant_experience` real, `skills_json` text DEFAULT '[]' NOT NULL, `tools_json` text DEFAULT '[]' NOT NULL, `certifications_json` text DEFAULT '[]' NOT NULL, `domains_json` text DEFAULT '[]' NOT NULL, `ai_summary` text, `status` text DEFAULT 'New' NOT NULL, `source` text DEFAULT 'Manual upload' NOT NULL, `created_at` integer NOT NULL, `updated_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_candidates_org_status` ON `candidates` (`organization_id`,`status`);
--> statement-breakpoint
CREATE INDEX `idx_candidates_org_title` ON `candidates` (`organization_id`,`current_title`);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_candidates_org_email` ON `candidates` (`organization_id`,`email`);
--> statement-breakpoint
CREATE TABLE `candidate_resumes` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `original_filename` text NOT NULL, `storage_path` text NOT NULL, `content_type` text, `resume_text` text, `resume_hash` text NOT NULL, `uploaded_at` integer NOT NULL, `is_current` integer DEFAULT true NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_resumes_candidate` ON `candidate_resumes` (`candidate_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_resumes_hash` ON `candidate_resumes` (`resume_hash`);
--> statement-breakpoint
CREATE TABLE `candidate_skills` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `skill` text NOT NULL, `evidence_level` text NOT NULL, `evidence` text);
--> statement-breakpoint
CREATE INDEX `idx_candidate_skills_candidate` ON `candidate_skills` (`candidate_id`);
--> statement-breakpoint
CREATE INDEX `idx_candidate_skills_skill` ON `candidate_skills` (`skill`);
--> statement-breakpoint
CREATE TABLE `jobs` (`id` text PRIMARY KEY NOT NULL, `organization_id` text NOT NULL, `title` text NOT NULL, `client` text, `location` text, `employment_type` text, `minimum_experience` real, `jd_text` text NOT NULL, `required_skills_json` text DEFAULT '[]' NOT NULL, `preferred_skills_json` text DEFAULT '[]' NOT NULL, `certifications_json` text DEFAULT '[]' NOT NULL, `domain_experience` text, `notes` text, `structured_jd_json` text DEFAULT '{}' NOT NULL, `status` text DEFAULT 'Open' NOT NULL, `created_at` integer NOT NULL, `updated_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_jobs_org_status` ON `jobs` (`organization_id`,`status`);
--> statement-breakpoint
CREATE TABLE `job_requirements` (`id` text PRIMARY KEY NOT NULL, `job_id` text NOT NULL, `requirement` text NOT NULL, `category` text NOT NULL, `weight` real NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_job_requirements_job` ON `job_requirements` (`job_id`);
--> statement-breakpoint
CREATE TABLE `applications` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `job_id` text NOT NULL, `resume_id` text, `application_date` integer NOT NULL, `source` text NOT NULL, `status` text DEFAULT 'New' NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_applications_job` ON `applications` (`job_id`);
--> statement-breakpoint
CREATE INDEX `idx_applications_candidate` ON `applications` (`candidate_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_applications_candidate_job` ON `applications` (`candidate_id`,`job_id`);
--> statement-breakpoint
CREATE TABLE `candidate_job_scores` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `job_id` text NOT NULL, `overall_score` integer NOT NULL, `must_have_score` integer NOT NULL, `experience_score` integer NOT NULL, `project_score` integer NOT NULL, `preferred_score` integer NOT NULL, `evidence_score` integer NOT NULL, `matched_skills_json` text NOT NULL, `missing_skills_json` text NOT NULL, `strengths_json` text NOT NULL, `gaps_json` text NOT NULL, `recommendation` text NOT NULL, `resume_evidence_json` text NOT NULL, `model_used` text NOT NULL, `scored_at` integer NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_scores_candidate_job` ON `candidate_job_scores` (`candidate_id`,`job_id`);
--> statement-breakpoint
CREATE INDEX `idx_scores_job_score` ON `candidate_job_scores` (`job_id`,`overall_score`);
--> statement-breakpoint
CREATE TABLE `candidate_best_fit_titles` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `job_title` text NOT NULL, `confidence` real NOT NULL, `reason` text NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_best_fit_candidate` ON `candidate_best_fit_titles` (`candidate_id`);
--> statement-breakpoint
CREATE INDEX `idx_best_fit_title` ON `candidate_best_fit_titles` (`job_title`);
--> statement-breakpoint
CREATE TABLE `candidate_notes` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `author_user_id` text NOT NULL, `note` text NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_notes_candidate_created` ON `candidate_notes` (`candidate_id`,`created_at`);
--> statement-breakpoint
CREATE TABLE `candidate_status_history` (`id` text PRIMARY KEY NOT NULL, `candidate_id` text NOT NULL, `from_status` text, `to_status` text NOT NULL, `changed_by_user_id` text NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_status_history_candidate` ON `candidate_status_history` (`candidate_id`);
--> statement-breakpoint
CREATE TABLE `resume_processing_jobs` (`id` text PRIMARY KEY NOT NULL, `organization_id` text NOT NULL, `job_id` text, `filename` text NOT NULL, `status` text NOT NULL, `error_code` text, `error_message` text, `candidate_id` text, `created_at` integer NOT NULL, `updated_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_processing_org_status` ON `resume_processing_jobs` (`organization_id`,`status`);
--> statement-breakpoint
CREATE TABLE `audit_logs` (`id` text PRIMARY KEY NOT NULL, `organization_id` text NOT NULL, `user_id` text NOT NULL, `action` text NOT NULL, `entity_type` text NOT NULL, `entity_id` text, `metadata_json` text DEFAULT '{}' NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_audit_org_created` ON `audit_logs` (`organization_id`,`created_at`);
--> statement-breakpoint
PRAGMA optimize;
