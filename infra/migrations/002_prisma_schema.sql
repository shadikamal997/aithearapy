-- Therapy Platform Database Schema V1
-- Generated: 2026-02-04
-- Design Principles:
--   1. AI data is separate from human data
--   2. Nothing AI-generated is final without approval
--   3. Everything is auditable
--   4. Region-aware from day one

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- ENUMS
-- ============================================

CREATE TYPE user_role AS ENUM ('admin', 'therapist', 'client', 'support', 'supervisor');
CREATE TYPE ai_mode AS ENUM ('off', 'assist', 'suggest');
CREATE TYPE session_type AS ENUM ('private', 'group');
CREATE TYPE session_status AS ENUM ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');
CREATE TYPE agent_type AS ENUM ('session_intelligence', 'client_support', 'note_taker', 'analyzer', 'recommendation_engine', 'safety_monitor', 'admin_assistant');
CREATE TYPE draft_type AS ENUM ('summary', 'action_items', 'treatment_plan', 'session_notes', 'progress_report');
CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected', 'edited');
CREATE TYPE flag_source AS ENUM ('ai', 'therapist', 'system');
CREATE TYPE flag_level AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE consent_type AS ENUM ('ai_use', 'recording', 'data_processing', 'treatment', 'parental');

-- ============================================
-- 1️⃣ USERS & ROLES
-- ============================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL,
    country VARCHAR(2) NOT NULL,
    language VARCHAR(10) NOT NULL DEFAULT 'en',
    timezone VARCHAR(50) NOT NULL DEFAULT 'UTC',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE therapists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    license_number VARCHAR(100) NOT NULL,
    license_country VARCHAR(2) NOT NULL,
    specialization TEXT[] NOT NULL DEFAULT '{}',
    ai_mode ai_mode NOT NULL DEFAULT 'assist',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    therapist_id UUID NOT NULL REFERENCES therapists(id),
    ai_allowed BOOLEAN NOT NULL DEFAULT true,
    notes TEXT,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 2️⃣ SESSIONS & NOTES
-- ============================================

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    therapist_id UUID NOT NULL REFERENCES therapists(id),
    client_id UUID NOT NULL REFERENCES clients(id),
    session_type session_type NOT NULL,
    scheduled_at TIMESTAMP(6) NOT NULL,
    duration_minutes INT NOT NULL,
    status session_status NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- FINAL approved notes ONLY
CREATE TABLE session_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id),
    author_id UUID NOT NULL REFERENCES therapists(id),
    content TEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 3️⃣ AI DRAFTS & APPROVAL (CRITICAL)
-- ============================================

-- AI-generated content - DRAFT ONLY
CREATE TABLE ai_drafts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sessions(id),
    agent_type agent_type NOT NULL,
    draft_type draft_type NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 👉 Nothing moves to session_notes without an approval record
CREATE TABLE ai_approvals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ai_draft_id UUID UNIQUE NOT NULL REFERENCES ai_drafts(id),
    therapist_id UUID NOT NULL REFERENCES therapists(id),
    status approval_status NOT NULL DEFAULT 'pending',
    edited_content TEXT,
    approved_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 4️⃣ CLIENT ENGAGEMENT
-- ============================================

CREATE TABLE mood_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES clients(id),
    mood_score SMALLINT NOT NULL CHECK (mood_score BETWEEN 1 AND 10),
    energy_score SMALLINT NOT NULL CHECK (energy_score BETWEEN 1 AND 10),
    anxiety_score SMALLINT NOT NULL CHECK (anxiety_score BETWEEN 1 AND 10),
    note TEXT,
    logged_at TIMESTAMP(6) NOT NULL
);

CREATE TABLE journals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES clients(id),
    content TEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 5️⃣ AI ACTIVITY & SAFETY (LEGAL SHIELD)
-- ============================================

-- This table is NON-NEGOTIABLE
CREATE TABLE ai_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_type agent_type NOT NULL,
    triggered_by UUID NOT NULL REFERENCES users(id),
    input_summary TEXT NOT NULL,
    output_summary TEXT NOT NULL,
    country VARCHAR(2) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE safety_flags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID NOT NULL REFERENCES clients(id),
    source flag_source NOT NULL,
    level flag_level NOT NULL,
    note TEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 6️⃣ CONSENT & REGION CONTROL
-- ============================================

CREATE TABLE consent_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id),
    consent_type consent_type NOT NULL,
    version VARCHAR(20) NOT NULL,
    accepted_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE region_settings (
    country VARCHAR(2) PRIMARY KEY,
    regulation VARCHAR(50) NOT NULL,
    ai_allowed BOOLEAN NOT NULL DEFAULT true,
    recording_allowed BOOLEAN NOT NULL DEFAULT true,
    crisis_flow VARCHAR(50) NOT NULL
);

-- ============================================
-- 7️⃣ SETTINGS & FEATURE FLAGS
-- ============================================

CREATE TABLE user_settings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    ai_enabled BOOLEAN NOT NULL DEFAULT true,
    preferred_tone VARCHAR(50),
    preferred_language VARCHAR(10)
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

-- Users
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_country ON users(country);

-- Therapists
CREATE INDEX idx_therapists_user_id ON therapists(user_id);
CREATE INDEX idx_therapists_license_country ON therapists(license_country);

-- Clients
CREATE INDEX idx_clients_therapist_id ON clients(therapist_id);
CREATE INDEX idx_clients_user_id ON clients(user_id);

-- Sessions
CREATE INDEX idx_sessions_therapist_id ON sessions(therapist_id);
CREATE INDEX idx_sessions_client_id ON sessions(client_id);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_scheduled_at ON sessions(scheduled_at);

-- Session Notes
CREATE INDEX idx_session_notes_session_id ON session_notes(session_id);
CREATE INDEX idx_session_notes_author_id ON session_notes(author_id);

-- AI Drafts
CREATE INDEX idx_ai_drafts_session_id ON ai_drafts(session_id);
CREATE INDEX idx_ai_drafts_agent_type ON ai_drafts(agent_type);
CREATE INDEX idx_ai_drafts_created_at ON ai_drafts(created_at);

-- AI Approvals
CREATE INDEX idx_ai_approvals_therapist_id ON ai_approvals(therapist_id);
CREATE INDEX idx_ai_approvals_status ON ai_approvals(status);

-- Mood Logs
CREATE INDEX idx_mood_logs_client_id ON mood_logs(client_id);
CREATE INDEX idx_mood_logs_logged_at ON mood_logs(logged_at);

-- Journals
CREATE INDEX idx_journals_client_id ON journals(client_id);
CREATE INDEX idx_journals_created_at ON journals(created_at);

-- AI Activity Logs (Critical for auditing)
CREATE INDEX idx_ai_activity_logs_agent_type ON ai_activity_logs(agent_type);
CREATE INDEX idx_ai_activity_logs_triggered_by ON ai_activity_logs(triggered_by);
CREATE INDEX idx_ai_activity_logs_country ON ai_activity_logs(country);
CREATE INDEX idx_ai_activity_logs_created_at ON ai_activity_logs(created_at);

-- Safety Flags
CREATE INDEX idx_safety_flags_client_id ON safety_flags(client_id);
CREATE INDEX idx_safety_flags_level ON safety_flags(level);
CREATE INDEX idx_safety_flags_created_at ON safety_flags(created_at);

-- Consent Records
CREATE INDEX idx_consent_records_user_id ON consent_records(user_id);
CREATE INDEX idx_consent_records_consent_type ON consent_records(consent_type);

-- ============================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_session_notes_updated_at BEFORE UPDATE ON session_notes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================

COMMENT ON TABLE ai_drafts IS 'AI-generated content - DRAFT ONLY. Must be approved before becoming session_notes';
COMMENT ON TABLE ai_approvals IS 'CRITICAL: Nothing moves to session_notes without an approval record';
COMMENT ON TABLE ai_activity_logs IS 'NON-NEGOTIABLE: Complete audit trail of all AI interactions for legal protection';
COMMENT ON TABLE session_notes IS 'FINAL approved notes ONLY. All AI content must go through approval process first';
COMMENT ON TABLE safety_flags IS 'Critical safety concerns requiring immediate attention';
COMMENT ON TABLE region_settings IS 'Regional compliance settings - GDPR, HIPAA, etc.';

-- ============================================
-- CONSTRAINTS & VALIDATIONS
-- ============================================

-- Ensure mood scores are valid
ALTER TABLE mood_logs ADD CONSTRAINT mood_scores_valid 
    CHECK (mood_score >= 1 AND mood_score <= 10 
           AND energy_score >= 1 AND energy_score <= 10 
           AND anxiety_score >= 1 AND anxiety_score <= 10);

-- Ensure session duration is reasonable
ALTER TABLE sessions ADD CONSTRAINT duration_reasonable 
    CHECK (duration_minutes > 0 AND duration_minutes <= 480);

-- Ensure country codes are ISO 3166-1 alpha-2
ALTER TABLE users ADD CONSTRAINT country_code_valid 
    CHECK (length(country) = 2);

ALTER TABLE region_settings ADD CONSTRAINT region_country_code_valid 
    CHECK (length(country) = 2);

-- ============================================
-- SCHEMA VERSION
-- ============================================

CREATE TABLE schema_version (
    version VARCHAR(10) PRIMARY KEY,
    applied_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    description TEXT
);

INSERT INTO schema_version (version, description) 
VALUES ('1.0.0', 'Initial schema with AI approval workflow, safety monitoring, and regional compliance');
