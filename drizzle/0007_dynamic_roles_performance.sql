ALTER TABLE candidates ADD COLUMN specialization_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE jobs ADD COLUMN job_description_hash TEXT;

CREATE INDEX idx_candidates_org_role ON candidates(organization_id, primary_role);
CREATE INDEX idx_candidates_org_domain_updated ON candidates(organization_id, primary_domain, updated_at DESC);
CREATE INDEX idx_jobs_org_updated ON jobs(organization_id, updated_at DESC);
CREATE INDEX idx_scores_job_level_score ON candidate_job_scores(job_id, match_level, overall_score DESC);
CREATE INDEX idx_candidates_org_architecture ON candidates(organization_id, architecture_ownership_level);
CREATE INDEX idx_candidates_classification_version ON candidates(classification_version);

UPDATE candidates SET classification_version = NULL;
UPDATE jobs SET analysis_version = NULL, matching_status = 'pending';
UPDATE candidate_job_scores SET scoring_version = NULL, status = 'pending';
