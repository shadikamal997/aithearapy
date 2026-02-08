-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'COMPLETED');

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "availability_slot_id" UUID,
ADD COLUMN     "booking_status" "BookingStatus" NOT NULL DEFAULT 'PENDING_PAYMENT';

-- CreateTable
CREATE TABLE "availability_slots" (
    "id" UUID NOT NULL,
    "therapist_id" UUID NOT NULL,
    "start_time" TIMESTAMP(6) NOT NULL,
    "end_time" TIMESTAMP(6) NOT NULL,
    "is_recurring" BOOLEAN NOT NULL DEFAULT false,
    "max_participants" INTEGER,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_slots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "availability_slots_therapist_id_idx" ON "availability_slots"("therapist_id");

-- CreateIndex
CREATE INDEX "availability_slots_start_time_idx" ON "availability_slots"("start_time");

-- CreateIndex
CREATE INDEX "availability_slots_end_time_idx" ON "availability_slots"("end_time");

-- CreateIndex
CREATE INDEX "sessions_booking_status_idx" ON "sessions"("booking_status");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_availability_slot_id_fkey" FOREIGN KEY ("availability_slot_id") REFERENCES "availability_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_slots" ADD CONSTRAINT "availability_slots_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapist_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
