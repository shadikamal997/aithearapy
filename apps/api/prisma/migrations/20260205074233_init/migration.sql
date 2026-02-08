-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('admin', 'therapist', 'client', 'support', 'supervisor');

-- CreateEnum
CREATE TYPE "AiMode" AS ENUM ('off', 'assist', 'suggest');

-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('private', 'group');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');

-- CreateEnum
CREATE TYPE "AgentType" AS ENUM ('session_intelligence', 'client_support', 'note_taker', 'analyzer', 'recommendation_engine', 'safety_monitor', 'admin_assistant');

-- CreateEnum
CREATE TYPE "DraftType" AS ENUM ('summary', 'action_items', 'treatment_plan', 'session_notes', 'progress_report');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('pending', 'approved', 'rejected', 'edited');

-- CreateEnum
CREATE TYPE "FlagSource" AS ENUM ('ai', 'therapist', 'system');

-- CreateEnum
CREATE TYPE "FlagLevel" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "ConsentType" AS ENUM ('ai_use', 'recording', 'data_processing', 'treatment', 'parental');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "region" VARCHAR(2) NOT NULL DEFAULT 'US',
    "country" VARCHAR(2) NOT NULL,
    "language" VARCHAR(10) NOT NULL,
    "timezone" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapists" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "license_number" VARCHAR(100) NOT NULL,
    "license_country" VARCHAR(2) NOT NULL,
    "specialization" TEXT[],
    "ai_mode" "AiMode" NOT NULL DEFAULT 'assist',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "therapists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "ai_allowed" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "session_type" "SessionType" NOT NULL,
    "scheduled_at" TIMESTAMP(6) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "status" "SessionStatus" NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_notes" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "session_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_drafts" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "agent_type" "AgentType" NOT NULL,
    "draft_type" "DraftType" NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_approvals" (
    "id" UUID NOT NULL,
    "ai_draft_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "status" "ApprovalStatus" NOT NULL,
    "edited_content" TEXT,
    "approved_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mood_logs" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "mood_score" SMALLINT NOT NULL,
    "energy_score" SMALLINT NOT NULL,
    "anxiety_score" SMALLINT NOT NULL,
    "note" TEXT,
    "logged_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "mood_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "journals" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_activity_logs" (
    "id" UUID NOT NULL,
    "agent_type" "AgentType" NOT NULL,
    "triggered_by" UUID NOT NULL,
    "input_summary" TEXT NOT NULL,
    "output_summary" TEXT NOT NULL,
    "country" VARCHAR(2) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "safety_flags" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "source" "FlagSource" NOT NULL,
    "level" "FlagLevel" NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "safety_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_records" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "consent_type" "ConsentType" NOT NULL,
    "version" VARCHAR(20) NOT NULL,
    "accepted_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "region_settings" (
    "country" VARCHAR(2) NOT NULL,
    "regulation" VARCHAR(50) NOT NULL,
    "ai_allowed" BOOLEAN NOT NULL DEFAULT true,
    "recording_allowed" BOOLEAN NOT NULL DEFAULT true,
    "crisis_flow" VARCHAR(50) NOT NULL,

    CONSTRAINT "region_settings_pkey" PRIMARY KEY ("country")
);

-- CreateTable
CREATE TABLE "user_settings" (
    "user_id" UUID NOT NULL,
    "ai_enabled" BOOLEAN NOT NULL DEFAULT true,
    "preferred_tone" VARCHAR(50),
    "preferred_language" VARCHAR(10),

    CONSTRAINT "user_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "beta_invites" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL,
    "token" VARCHAR(64) NOT NULL,
    "invited_by" UUID NOT NULL,
    "expires_at" TIMESTAMP(6) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "used_at" TIMESTAMP(6),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "beta_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "therapists_user_id_key" ON "therapists"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_user_id_key" ON "clients"("user_id");

-- CreateIndex
CREATE INDEX "clients_therapist_id_idx" ON "clients"("therapist_id");

-- CreateIndex
CREATE INDEX "sessions_therapist_id_idx" ON "sessions"("therapist_id");

-- CreateIndex
CREATE INDEX "sessions_client_id_idx" ON "sessions"("client_id");

-- CreateIndex
CREATE INDEX "sessions_status_idx" ON "sessions"("status");

-- CreateIndex
CREATE INDEX "sessions_scheduled_at_idx" ON "sessions"("scheduled_at");

-- CreateIndex
CREATE INDEX "session_notes_session_id_idx" ON "session_notes"("session_id");

-- CreateIndex
CREATE INDEX "ai_drafts_session_id_idx" ON "ai_drafts"("session_id");

-- CreateIndex
CREATE INDEX "ai_drafts_agent_type_idx" ON "ai_drafts"("agent_type");

-- CreateIndex
CREATE UNIQUE INDEX "ai_approvals_ai_draft_id_key" ON "ai_approvals"("ai_draft_id");

-- CreateIndex
CREATE INDEX "ai_approvals_therapist_id_idx" ON "ai_approvals"("therapist_id");

-- CreateIndex
CREATE INDEX "ai_approvals_status_idx" ON "ai_approvals"("status");

-- CreateIndex
CREATE INDEX "mood_logs_client_id_idx" ON "mood_logs"("client_id");

-- CreateIndex
CREATE INDEX "mood_logs_logged_at_idx" ON "mood_logs"("logged_at");

-- CreateIndex
CREATE INDEX "journals_client_id_idx" ON "journals"("client_id");

-- CreateIndex
CREATE INDEX "ai_activity_logs_agent_type_idx" ON "ai_activity_logs"("agent_type");

-- CreateIndex
CREATE INDEX "ai_activity_logs_triggered_by_idx" ON "ai_activity_logs"("triggered_by");

-- CreateIndex
CREATE INDEX "ai_activity_logs_country_idx" ON "ai_activity_logs"("country");

-- CreateIndex
CREATE INDEX "ai_activity_logs_created_at_idx" ON "ai_activity_logs"("created_at");

-- CreateIndex
CREATE INDEX "safety_flags_client_id_idx" ON "safety_flags"("client_id");

-- CreateIndex
CREATE INDEX "safety_flags_level_idx" ON "safety_flags"("level");

-- CreateIndex
CREATE INDEX "safety_flags_created_at_idx" ON "safety_flags"("created_at");

-- CreateIndex
CREATE INDEX "consent_records_user_id_idx" ON "consent_records"("user_id");

-- CreateIndex
CREATE INDEX "consent_records_consent_type_idx" ON "consent_records"("consent_type");

-- CreateIndex
CREATE UNIQUE INDEX "beta_invites_email_key" ON "beta_invites"("email");

-- CreateIndex
CREATE UNIQUE INDEX "beta_invites_token_key" ON "beta_invites"("token");

-- CreateIndex
CREATE INDEX "beta_invites_token_idx" ON "beta_invites"("token");

-- CreateIndex
CREATE INDEX "beta_invites_used_idx" ON "beta_invites"("used");

-- AddForeignKey
ALTER TABLE "therapists" ADD CONSTRAINT "therapists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_notes" ADD CONSTRAINT "session_notes_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_notes" ADD CONSTRAINT "session_notes_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "therapists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_drafts" ADD CONSTRAINT "ai_drafts_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_approvals" ADD CONSTRAINT "ai_approvals_ai_draft_id_fkey" FOREIGN KEY ("ai_draft_id") REFERENCES "ai_drafts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_approvals" ADD CONSTRAINT "ai_approvals_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mood_logs" ADD CONSTRAINT "mood_logs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journals" ADD CONSTRAINT "journals_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_activity_logs" ADD CONSTRAINT "ai_activity_logs_triggered_by_fkey" FOREIGN KEY ("triggered_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_flags" ADD CONSTRAINT "safety_flags_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
