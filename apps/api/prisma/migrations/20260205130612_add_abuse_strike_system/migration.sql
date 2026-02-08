-- CreateEnum
CREATE TYPE "AbuseReason" AS ENUM ('HATE_SPEECH', 'HARASSMENT', 'THREATS', 'SEXUAL_CONTENT', 'VIOLENCE', 'SPAM', 'IMPERSONATION', 'OTHER');

-- CreateEnum
CREATE TYPE "AbuseStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'DISMISSED', 'CONFIRMED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "accepted_no_refund_policy" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "no_refund_policy_accepted_at" TIMESTAMP(6);

-- CreateTable
CREATE TABLE "abuse_reports" (
    "id" UUID NOT NULL,
    "reported_user_id" UUID NOT NULL,
    "reporter_user_id" UUID,
    "reason" "AbuseReason" NOT NULL,
    "description" TEXT,
    "status" "AbuseStatus" NOT NULL DEFAULT 'PENDING',
    "context_type" VARCHAR(50),
    "context_id" UUID,
    "evidence_urls" TEXT[],
    "reviewed_at" TIMESTAMP(6),
    "reviewed_by" UUID,
    "review_notes" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "abuse_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_strikes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "abuse_report_id" UUID,
    "issued_by" UUID NOT NULL,
    "strike_number" INTEGER NOT NULL,
    "action_taken" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_strikes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "abuse_reports_reported_user_id_idx" ON "abuse_reports"("reported_user_id");

-- CreateIndex
CREATE INDEX "abuse_reports_reporter_user_id_idx" ON "abuse_reports"("reporter_user_id");

-- CreateIndex
CREATE INDEX "abuse_reports_status_idx" ON "abuse_reports"("status");

-- CreateIndex
CREATE INDEX "abuse_reports_created_at_idx" ON "abuse_reports"("created_at");

-- CreateIndex
CREATE INDEX "user_strikes_user_id_idx" ON "user_strikes"("user_id");

-- CreateIndex
CREATE INDEX "user_strikes_created_at_idx" ON "user_strikes"("created_at");

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_reported_user_id_fkey" FOREIGN KEY ("reported_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_reports" ADD CONSTRAINT "abuse_reports_reporter_user_id_fkey" FOREIGN KEY ("reporter_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_strikes" ADD CONSTRAINT "user_strikes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
