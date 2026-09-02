ALTER TABLE candidates ADD COLUMN professional_function TEXT;
ALTER TABLE candidates ADD COLUMN secondary_professional_functions_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE candidates ADD COLUMN function_confidence INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidates ADD COLUMN functional_experience_years REAL NOT NULL DEFAULT 0;

ALTER TABLE jobs ADD COLUMN professional_function TEXT;
ALTER TABLE jobs ADD COLUMN platform TEXT;

ALTER TABLE candidate_job_scores ADD COLUMN professional_function_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN role_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN critical_requirement_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN responsibility_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN functional_experience_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN technical_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN platform_match INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_job_scores ADD COLUMN candidate_category TEXT NOT NULL DEFAULT 'NOT_RECOMMENDED';
ALTER TABLE candidate_job_scores ADD COLUMN explanation TEXT;
ALTER TABLE candidate_job_scores ADD COLUMN potential_gap TEXT;
