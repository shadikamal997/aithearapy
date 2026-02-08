-- CreateEnum
CREATE TYPE "TherapistVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateTable
CREATE TABLE "therapist_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "full_name" VARCHAR(255) NOT NULL,
    "country" VARCHAR(2) NOT NULL,
    "license_number" VARCHAR(100) NOT NULL,
    "license_authority" VARCHAR(255) NOT NULL,
    "license_document_url" TEXT NOT NULL,
    "identity_document_url" TEXT NOT NULL,
    "license_expiry_date" TIMESTAMP(6) NOT NULL,
    "verification_status" "TherapistVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verified_at" TIMESTAMP(6),
    "verified_by_admin_id" UUID,
    "rejection_reason" TEXT,
    "suspension_reason" TEXT,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "therapist_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "therapist_profiles_user_id_key" ON "therapist_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "therapist_profiles_therapist_id_key" ON "therapist_profiles"("therapist_id");

-- CreateIndex
CREATE INDEX "therapist_profiles_verification_status_idx" ON "therapist_profiles"("verification_status");

-- CreateIndex
CREATE INDEX "therapist_profiles_license_expiry_date_idx" ON "therapist_profiles"("license_expiry_date");

-- CreateIndex
CREATE INDEX "therapist_profiles_verified_by_admin_id_idx" ON "therapist_profiles"("verified_by_admin_id");

-- AddForeignKey
ALTER TABLE "therapist_profiles" ADD CONSTRAINT "therapist_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_profiles" ADD CONSTRAINT "therapist_profiles_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_profiles" ADD CONSTRAINT "therapist_profiles_verified_by_admin_id_fkey" FOREIGN KEY ("verified_by_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
