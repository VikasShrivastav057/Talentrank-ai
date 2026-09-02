ALTER TABLE candidate_resumes ADD COLUMN file_size INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_resumes ADD COLUMN extracted_char_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_resumes ADD COLUMN page_count INTEGER;
ALTER TABLE candidate_resumes ADD COLUMN parser_version TEXT;
ALTER TABLE candidate_resumes ADD COLUMN completeness_status TEXT NOT NULL DEFAULT 'INCOMPLETE';
ALTER TABLE candidate_resumes ADD COLUMN completeness_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE candidate_resumes ADD COLUMN parse_attempts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE candidate_resumes ADD COLUMN last_parse_error TEXT;
ALTER TABLE candidate_resumes ADD COLUMN last_processed_at INTEGER;
ALTER TABLE candidate_resumes ADD COLUMN structured_resume_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX idx_candidate_resumes_completeness
  ON candidate_resumes(completeness_status, last_processed_at);
