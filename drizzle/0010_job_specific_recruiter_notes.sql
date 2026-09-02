ALTER TABLE candidate_job_scores ADD COLUMN ai_recruiter_notes_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE candidate_job_scores ADD COLUMN notes_version TEXT;
ALTER TABLE candidate_job_scores ADD COLUMN notes_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE candidate_job_scores ADD COLUMN notes_updated_at INTEGER;
