import { authorizeExport, checkRead, ExportFailure, sha256, type D1Reader, type ExportConfig } from './d1-export-auth.ts';

// Audited live D1 column contract. No database initialization or ORM imports.
export const EXPECTED = {
  "app_sessions": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "user_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "token_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "session_version",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "last_seen_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "ip_address",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "user_agent",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "expires_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "app_users": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "email",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "full_name",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "password_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "password_salt",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "email_verified",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "job_title",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "phone_number",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "invitation_accepted_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "last_login_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "session_version",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "role",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "applications": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "job_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "resume_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "application_date",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "source",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    }
  ],
  "audit_logs": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "user_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "action",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "entity_type",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "entity_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "metadata_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "auth_attempts": [
    {
      "name": "attempt_key",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "failure_count",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "locked_until",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "candidate_best_fit_titles": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "job_title",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "confidence",
      "type": "REAL",
      "pk": 0
    },
    {
      "name": "reason",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "candidate_job_scores": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "job_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "overall_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "domain_match_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "must_have_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "experience_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "project_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "preferred_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "evidence_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "matched_skills_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "missing_skills_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "strengths_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "gaps_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "recommendation",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "resume_evidence_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "model_used",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "detailed_breakdown_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "requirement_results_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "match_level",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "scoring_version",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "error_message",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "professional_function_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "role_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "critical_requirement_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "responsibility_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "functional_experience_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "technical_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "platform_match",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "candidate_category",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "explanation",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "potential_gap",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "ai_recruiter_notes_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "notes_version",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "notes_status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "notes_updated_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "scored_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "candidate_notes": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "author_user_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "note",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "candidate_resumes": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "original_filename",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "storage_path",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "content_type",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "resume_text",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "resume_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "file_size",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "extracted_char_count",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "page_count",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "parser_version",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "completeness_status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "completeness_score",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "parse_attempts",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "last_parse_error",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "last_processed_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "structured_resume_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "uploaded_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "is_current",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "candidate_skills": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "skill",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "evidence_level",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "evidence",
      "type": "TEXT",
      "pk": 0
    }
  ],
  "candidate_status_history": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "from_status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "to_status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "changed_by_user_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "candidates": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "full_name",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "email",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "phone",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "location",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "linkedin_url",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "current_title",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "current_company",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "total_experience",
      "type": "REAL",
      "pk": 0
    },
    {
      "name": "relevant_experience",
      "type": "REAL",
      "pk": 0
    },
    {
      "name": "skills_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "tools_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "certifications_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "domains_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "education_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "projects_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "previous_companies_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "ai_summary",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "primary_role",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "primary_domain",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "related_roles_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "domain_strengths_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "architecture_level",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "architecture_ownership_level",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "primary_role_confidence",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "developer_strength",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "architect_strength",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "seniority",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "leadership_level",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "classification_reason_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "specialization_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "classification_version",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "classification_data_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "professional_function",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "secondary_professional_functions_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "function_confidence",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "functional_experience_years",
      "type": "REAL",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "source",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "job_requirements": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "job_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "requirement",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "category",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "weight",
      "type": "REAL",
      "pk": 0
    }
  ],
  "jobs": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "title",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "client",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "location",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "employment_type",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "minimum_experience",
      "type": "REAL",
      "pk": 0
    },
    {
      "name": "jd_text",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "required_skills_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "preferred_skills_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "certifications_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "domain_experience",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "notes",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "structured_jd_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "job_family",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "primary_role",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "role_type",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "required_architecture_level",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "job_description_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "critical_requirements_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "important_requirements_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "optional_requirements_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "analysis_version",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "matching_status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "matching_error",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "last_matched_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "professional_function",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "platform",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "login_events": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "user_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "email",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "login_method",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "logged_in_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "ip_address",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "user_agent",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "device_summary",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "device_fingerprint_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "is_new_device",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "notification_sent",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "notification_error",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "organization_settings": [
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_name",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "scoring_weights_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "intake_settings_json",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "organizations": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "name",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "resume_processing_jobs": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "job_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "filename",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "stage",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "progress",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "file_size",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "resume_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "storage_path",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "attempt_count",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "completed_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "error_code",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "error_message",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "candidate_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "user_invitations": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "email",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "full_name",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "invited_by",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "job_title",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "phone_number",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "token_hash",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "status",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "expires_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "accepted_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    },
    {
      "name": "updated_at",
      "type": "INTEGER",
      "pk": 0
    }
  ],
  "users": [
    {
      "name": "id",
      "type": "TEXT",
      "pk": 1
    },
    {
      "name": "organization_id",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "email",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "full_name",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "role",
      "type": "TEXT",
      "pk": 0
    },
    {
      "name": "created_at",
      "type": "INTEGER",
      "pk": 0
    }
  ]
} as const;

export const TABLES = Object.keys(EXPECTED).sort() as (keyof typeof EXPECTED)[];
export const MAX_EXPORT_BYTES = 8 * 1024 * 1024;
const q = (name: string) => '"' + name.replaceAll('"', '""') + '"';
export const SCHEMA_SQL = "SELECT m.name AS table_name, p.cid, p.name, p.type, p.pk, p.hidden, p.[notnull] AS required, p.dflt_value FROM sqlite_schema m JOIN pragma_table_xinfo(m.name) p WHERE m.type = 'table' AND substr(m.name, 1, 7) != 'sqlite_' AND m.name NOT IN ('_cf_KV','d1_migrations','__drizzle_migrations') ORDER BY m.name, p.cid";
export type Cell = [string, string | null];

export function validateSchema(rows: Record<string, unknown>[]) {
  const names = [...new Set(rows.map(r => String(r.table_name)))].sort();
  if (JSON.stringify(names) !== JSON.stringify(TABLES)) throw new ExportFailure();
  for (const table of TABLES) {
    const actual = rows.filter(r => r.table_name === table);
    const expected = EXPECTED[table];
    if (actual.length !== expected.length || actual.some(r => r.hidden !== 0)) throw new ExportFailure();
    for (const column of expected) {
      const found = actual.find(r => r.name === column.name);
      if (!found || String(found.type).toUpperCase() !== column.type || found.pk !== column.pk) throw new ExportFailure();
    }
  }
}
export function rowSql(table: keyof typeof EXPECTED) {
  // Encode inside SQLite before D1 can coerce integers to JavaScript numbers.
  const columns = EXPECTED[table].map(c => {
    const col = q(c.name);
    return "json_array(typeof(" + col + "), CASE typeof(" + col + ") WHEN 'null' THEN NULL WHEN 'integer' THEN CAST(" + col + " AS TEXT) WHEN 'real' THEN printf('%!.26g'," + col + ") WHEN 'text' THEN hex(CAST(" + col + " AS BLOB)) WHEN 'blob' THEN hex(" + col + ") END) AS " + col;
  });
  const pk = EXPECTED[table].find(c => c.pk === 1)!;
  return 'SELECT ' + columns.join(',') + ' FROM ' + q(table) + ' ORDER BY ' + q(pk.name) + ' COLLATE BINARY LIMIT 10001';
}
function countSql(table: keyof typeof EXPECTED) {
  const size = EXPECTED[table].map(c => 'COALESCE(length(CAST(' + q(c.name) + ' AS BLOB)),0)').join('+');
  return 'SELECT CAST(count(*) AS TEXT) AS count, CAST(COALESCE(sum(' + size + '),0) AS TEXT) AS bytes FROM ' + q(table);
}

export const EXPORT_HEADERS = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Cloudflare-CDN-Cache-Control': 'no-store',
  'Content-Disposition': 'attachment; filename="talentrank-d1.ndjson"',
  'Content-Type': 'application/x-ndjson; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Vary': 'Cookie, Origin',
};
export async function buildExport(db: D1Reader, authorization: ReturnType<D1Reader['prepare']>) {
  const initial = await db.prepare(SCHEMA_SQL).all();
  checkRead(initial);
  validateSchema(initial.results);
  // Conservative memory guard. This is advisory; same-snapshot counts and the
  // final byte bound are checked again. Never fall back to a partial export.
  const sizes = await db.prepare(TABLES.map(countSql).join(' UNION ALL ')).all();
  checkRead(sizes);
  if (sizes.results.length !== 20 || sizes.results.some(r => BigInt(String(r.count)) > BigInt(10000)) ||
      sizes.results.reduce((n, r) => n + BigInt(String(r.bytes)), BigInt(0)) > BigInt(2 * 1024 * 1024)) throw new ExportFailure(413);
  // One transaction: authorization, schema, and all counts/rows. No OFFSET
  // pagination and no writer, bootstrap, session refresh or scoring helpers.
  const snapshot = await db.batch([
    authorization, db.prepare(SCHEMA_SQL),
    ...TABLES.flatMap(t => [db.prepare(countSql(t)), db.prepare(rowSql(t))]),
  ]);
  snapshot.forEach(checkRead);
  if (snapshot.length !== 42 || snapshot[0].results.length !== 1) throw new ExportFailure();
  validateSchema(snapshot[1].results);
  if (JSON.stringify(initial.results) !== JSON.stringify(snapshot[1].results)) throw new ExportFailure();
  const chunks: string[] = [];
  let byteLength = 0;
  const append = (record: unknown) => {
    const line = JSON.stringify(record) + '\n';
    byteLength += new TextEncoder().encode(line).length;
    if (byteLength > MAX_EXPORT_BYTES) throw new ExportFailure(413);
    chunks.push(line);
    return line;
  };
  append({ kind: 'manifest', format: 'talentrank-d1', version: 1, source: { project: 'appgprj_6a95c61148908191964608f34a84e4be', binding: 'DB' }, tables: TABLES, encoding: 'sqlite-tagged-hex-v1', consistency: 'single-d1-batch' });
  let total = BigInt(0);
  for (const [index, table] of TABLES.entries()) {
    const sourceCount = String(snapshot[2 + index * 2].results[0]?.count);
    const rows = snapshot[3 + index * 2].results;
    if (!/^\d+$/.test(sourceCount) || BigInt(sourceCount) !== BigInt(rows.length) || rows.length > 10000) throw new ExportFailure();
    const columns = [...EXPECTED[table]].sort((a, b) => a.name.localeCompare(b.name, 'en'));
    const schema = snapshot[1].results.filter(r => r.table_name === table);
    const tableLines = [append({ kind: 'table', table, columns, schema, sourceCount })];
    const seen = new Set<string>();
    for (const row of rows) {
      if (Object.keys(row).length !== columns.length) throw new ExportFailure();
      const cells: Cell[] = columns.map(c => {
        const value: unknown = JSON.parse(String(row[c.name]));
        if (!Array.isArray(value) || value.length !== 2 || !['null','integer','real','text','blob'].includes(value[0]) ||
            (value[0] === 'null' ? value[1] !== null : typeof value[1] !== 'string')) throw new ExportFailure();
        return value as Cell;
      });
      const pk = cells[columns.findIndex(c => c.pk === 1)];
      if (pk[0] !== 'text' || seen.has(String(pk[1]))) throw new ExportFailure();
      seen.add(String(pk[1]));
      tableLines.push(append({ kind: 'row', table, cells }));
    }
    append({ kind: 'table-end', table, count: sourceCount, sha256: await sha256(tableLines.join('')) });
    total += BigInt(sourceCount);
  }
  const checksum = await sha256(chunks.join(''));
  append({ kind: 'complete', version: 1, tables: 20, rows: total.toString(), sha256: checksum });
  return chunks.join('');
}
export async function handleExport(request: Request, db: D1Reader, config: ExportConfig) {
  try {
    const authorization = await authorizeExport(request, db, config);
    const data = await buildExport(db, authorization);
    // Also reject requests that outlive the short authorization window.
    const expires = Number(config.secret?.split('.')[2]);
    if (Date.now() >= expires) throw new ExportFailure(403);
    return new Response(data, { headers: EXPORT_HEADERS });
  } catch (error) {
    return new Response('D1 export unavailable.', {
      status: error instanceof ExportFailure ? error.status : 503,
      headers: { ...EXPORT_HEADERS, 'Content-Type': 'text/plain', 'Allow': 'POST' },
    });
  }
}
