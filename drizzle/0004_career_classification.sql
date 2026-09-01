ALTER TABLE `candidates` ADD COLUMN `primary_role` text;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `primary_domain` text;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `related_roles_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `domain_strengths_json` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `architecture_level` text;
--> statement-breakpoint
ALTER TABLE `candidates` ADD COLUMN `classification_version` text;
--> statement-breakpoint
ALTER TABLE `candidate_job_scores` ADD COLUMN `domain_match_score` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE INDEX `idx_candidates_org_primary_domain` ON `candidates` (`organization_id`,`primary_domain`);
--> statement-breakpoint
UPDATE `candidate_job_scores` SET `model_used` = 'stale:career-domain-v2';
--> statement-breakpoint
PRAGMA optimize;
