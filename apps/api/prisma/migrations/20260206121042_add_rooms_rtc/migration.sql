/*
  Warnings:

  - You are about to drop the column `max_patients` on the `rooms` table. All the data in the column will be lost.
  - Added the required column `recordingEnabled` to the `rooms` table without a default value. This is not possible if the table is not empty.
  - Added the required column `type` to the `rooms` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "RoomType" AS ENUM ('PRIVATE_THERAPY', 'GROUP_THERAPY', 'PATIENT_ONLY');

-- AlterTable
ALTER TABLE "rooms" DROP COLUMN "max_patients",
ADD COLUMN     "maxParticipants" INTEGER,
ADD COLUMN     "recordingEnabled" BOOLEAN NOT NULL,
ADD COLUMN     "therapist_id" UUID,
ADD COLUMN     "type" "RoomType" NOT NULL;

-- CreateTable
CREATE TABLE "room_participants" (
    "id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "joined_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMP(6),

    CONSTRAINT "room_participants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "room_participants_room_id_idx" ON "room_participants"("room_id");

-- CreateIndex
CREATE INDEX "room_participants_user_id_idx" ON "room_participants"("user_id");

-- CreateIndex
CREATE INDEX "rooms_therapist_id_idx" ON "rooms"("therapist_id");

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_participants" ADD CONSTRAINT "room_participants_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "room_participants" ADD CONSTRAINT "room_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
