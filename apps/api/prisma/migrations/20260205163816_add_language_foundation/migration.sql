/*
  Warnings:

  - Added the required column `language_code` to the `rooms` table without a default value. This is not possible if the table is not empty.
  - Added the required column `language_code` to the `sessions` table without a default value. This is not possible if the table is not empty.

*/

-- CreateTable
CREATE TABLE "languages" (
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "native_name" VARCHAR(100) NOT NULL,
    "direction" VARCHAR(3) NOT NULL DEFAULT 'LTR',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("code")
);

-- Insert initial languages
INSERT INTO "languages" ("code", "name", "native_name", "direction", "is_active") VALUES
('en', 'English', 'English', 'LTR', true),
('de', 'German', 'Deutsch', 'LTR', true),
('ar', 'Arabic', 'العربية', 'RTL', true),
('fr', 'French', 'Français', 'LTR', true),
('es', 'Spanish', 'Español', 'LTR', true);

-- AlterTable - Add columns with default value temporarily
ALTER TABLE "rooms" ADD COLUMN "language_code" VARCHAR(10) NOT NULL DEFAULT 'en';
ALTER TABLE "sessions" ADD COLUMN "language_code" VARCHAR(10) NOT NULL DEFAULT 'en';

-- Remove default constraint (Prisma schema doesn't have default)
ALTER TABLE "rooms" ALTER COLUMN "language_code" DROP DEFAULT;
ALTER TABLE "sessions" ALTER COLUMN "language_code" DROP DEFAULT;

-- CreateTable
CREATE TABLE "therapist_languages" (
    "therapist_id" UUID NOT NULL,
    "language_code" VARCHAR(10) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "therapist_languages_pkey" PRIMARY KEY ("therapist_id","language_code")
);

-- CreateIndex
CREATE INDEX "languages_is_active_idx" ON "languages"("is_active");

-- CreateIndex
CREATE INDEX "therapist_languages_therapist_id_idx" ON "therapist_languages"("therapist_id");

-- CreateIndex
CREATE INDEX "therapist_languages_language_code_idx" ON "therapist_languages"("language_code");

-- CreateIndex
CREATE INDEX "rooms_language_code_idx" ON "rooms"("language_code");

-- CreateIndex
CREATE INDEX "sessions_language_code_idx" ON "sessions"("language_code");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_languages" ADD CONSTRAINT "therapist_languages_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapist_languages" ADD CONSTRAINT "therapist_languages_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE CASCADE ON UPDATE CASCADE;
