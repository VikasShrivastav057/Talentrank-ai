CREATE TABLE `app_users` (`id` text PRIMARY KEY NOT NULL, `organization_id` text NOT NULL, `email` text NOT NULL UNIQUE, `full_name` text NOT NULL, `password_hash` text NOT NULL, `password_salt` text NOT NULL, `role` text DEFAULT 'recruiter' NOT NULL, `created_at` integer NOT NULL, `updated_at` integer NOT NULL);
--> statement-breakpoint
CREATE TABLE `app_sessions` (`id` text PRIMARY KEY NOT NULL, `user_id` text NOT NULL, `token_hash` text NOT NULL UNIQUE, `expires_at` integer NOT NULL, `created_at` integer NOT NULL);
--> statement-breakpoint
CREATE INDEX `idx_app_sessions_token` ON `app_sessions` (`token_hash`);
--> statement-breakpoint
CREATE TABLE `organization_settings` (`organization_id` text PRIMARY KEY NOT NULL, `organization_name` text NOT NULL, `scoring_weights_json` text NOT NULL, `updated_at` integer NOT NULL);
