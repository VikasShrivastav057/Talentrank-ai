ALTER TABLE `candidates` ADD COLUMN `education_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `projects_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `previous_companies_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `stage` text DEFAULT 'queued' NOT NULL;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `progress` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `file_size` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `resume_hash` text;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `storage_path` text;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `attempt_count` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE `resume_processing_jobs` ADD COLUMN `completed_at` integer;
--> statement-breakpoint
CREATE INDEX `idx_processing_org_created` ON `resume_processing_jobs` (`organization_id`,`created_at`);
--> statement-breakpoint
ALTER TABLE `organization_settings` ADD COLUMN `intake_settings_json` text DEFAULT '{}' NOT NULL;
--> statement-breakpoint
PRAGMA optimize;
