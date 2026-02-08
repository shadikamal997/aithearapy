-- AlterTable
ALTER TABLE "therapist_profiles" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "cover_photo_url" TEXT,
ADD COLUMN     "group_session_price" DECIMAL(10,2),
ADD COLUMN     "headline" VARCHAR(500),
ADD COLUMN     "is_visible" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "private_session_price" DECIMAL(10,2),
ADD COLUMN     "profile_photo_url" TEXT,
ADD COLUMN     "session_duration_min" INTEGER DEFAULT 60,
ADD COLUMN     "timezone" VARCHAR(50),
ADD COLUMN     "years_of_experience" INTEGER;

-- CreateIndex
CREATE INDEX "therapist_profiles_is_visible_idx" ON "therapist_profiles"("is_visible");
