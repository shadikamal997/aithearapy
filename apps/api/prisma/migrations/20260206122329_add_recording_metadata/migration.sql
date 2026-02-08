-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "recording_consent" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "recordings" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "storage_url" TEXT NOT NULL,
    "duration_sec" INTEGER NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(6),

    CONSTRAINT "recordings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "recordings_room_id_idx" ON "recordings"("room_id");

-- CreateIndex
CREATE INDEX "recordings_session_id_idx" ON "recordings"("session_id");

-- CreateIndex
CREATE INDEX "recordings_therapist_id_idx" ON "recordings"("therapist_id");

-- CreateIndex
CREATE INDEX "recordings_created_at_idx" ON "recordings"("created_at");

-- CreateIndex
CREATE INDEX "recordings_deleted_at_idx" ON "recordings"("deleted_at");

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
