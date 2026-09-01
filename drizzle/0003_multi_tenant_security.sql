ALTER TABLE `organizations` ADD COLUMN `status` text DEFAULT 'active' NOT NULL;
--> statement-breakpoint
ALTER TABLE `organizations` ADD COLUMN `updated_at` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `app_users` ADD COLUMN `status` text DEFAULT 'active' NOT NULL;
--> statement-breakpoint
ALTER TABLE `app_users` ADD COLUMN `email_verified` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `app_users` ADD COLUMN `job_title` text;
--> statement-breakpoint
ALTER TABLE `app_users` ADD COLUMN `phone_number` text;
--> statement-breakpoint
ALTER TABLE `app_users` ADD COLUMN `last_login_at` integer;
--> statement-breakpoint
ALTER TABLE `app_users` ADD COLUMN `session_version` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
CREATE TABLE `user_invitations` (`id` text PRIMARY KEY NOT NULL, `email` text NOT NULL, `full_name` text NOT NULL, `organization_id` text NOT NULL, `invited_by` text NOT NULL, `job_title` text, `phone_number` text, `token_hash` text NOT NULL UNIQUE, `status` text DEFAULT 'pending' NOT NULL, `expires_at` integer NOT NULL, `accepted_at` integer, `created_at` integer NOT NULL, `updated_at` integer NOT NULL);
--> statement-breakpoint
CREATE TABLE `login_events` (`id` text PRIMARY KEY NOT NULL, `user_id` text, `organization_id` text, `email` text NOT NULL, `login_method` text NOT NULL, `logged_in_at` integer NOT NULL, `ip_address` text, `user_agent` text, `device_summary` text, `device_fingerprint_hash` text, `is_new_device` integer DEFAULT 0 NOT NULL, `notification_sent` integer DEFAULT 0 NOT NULL, `notification_error` text, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE TABLE `auth_attempts` (`attempt_key` text PRIMARY KEY NOT NULL, `failure_count` integer DEFAULT 0 NOT NULL, `locked_until` integer, `updated_at` integer NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_one_global_admin` ON `app_users` (`role`) WHERE role = 'admin';
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_invitation_open_email` ON `user_invitations` (`email`) WHERE status = 'pending';
--> statement-breakpoint
CREATE INDEX `idx_login_events_created` ON `login_events` (`created_at`);
--> statement-breakpoint
PRAGMA optimize;
