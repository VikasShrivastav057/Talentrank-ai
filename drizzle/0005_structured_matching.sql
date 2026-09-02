ALTER TABLE candidates ADD COLUMN classification_data_json TEXT NOT NULL DEFAULT '{}';

ALTER TABLE jobs ADD COLUMN job_family TEXT;
ALTER TABLE jobs ADD COLUMN primary_role TEXT;
ALTER TABLE jobs ADD COLUMN critical_requirements_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE jobs ADD COLUMN important_requirements_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE jobs ADD COLUMN optional_requirements_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE jobs ADD COLUMN analysis_version TEXT;
ALTER TABLE jobs ADD COLUMN matching_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE jobs ADD COLUMN matching_error TEXT;
ALTER TABLE jobs ADD COLUMN last_matched_at INTEGER;

ALTER TABLE candidate_job_scores ADD COLUMN detailed_breakdown_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE candidate_job_scores ADD COLUMN requirement_results_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE candidate_job_scores ADD COLUMN match_level TEXT NOT NULL DEFAULT 'Weak Match';
ALTER TABLE candidate_job_scores ADD COLUMN scoring_version TEXT;
ALTER TABLE candidate_job_scores ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE candidate_job_scores ADD COLUMN error_message TEXT;

UPDATE candidate_job_scores
SET scoring_version = 'stale:structured-career-evidence-v3',
    status = 'stale';

UPDATE jobs
SET analysis_version = 'stale:structured-jd-v3',
    matching_status = 'pending';

CREATE INDEX idx_scores_job_domain_score
ON candidate_job_scores(job_id, domain_match_score, overall_score);
