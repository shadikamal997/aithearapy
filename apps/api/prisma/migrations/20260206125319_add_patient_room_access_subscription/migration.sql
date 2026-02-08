-- CreateEnum
CREATE TYPE "AccessType" AS ENUM ('SUBSCRIPTION', 'DAY_PASS');

-- CreateTable
CREATE TABLE "patient_room_access" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "access_type" "AccessType" NOT NULL,
    "starts_at" TIMESTAMP(6) NOT NULL,
    "ends_at" TIMESTAMP(6) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "payment_id" VARCHAR(255),
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_room_access_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "patient_room_access_user_id_idx" ON "patient_room_access"("user_id");

-- CreateIndex
CREATE INDEX "patient_room_access_access_type_idx" ON "patient_room_access"("access_type");

-- CreateIndex
CREATE INDEX "patient_room_access_is_active_idx" ON "patient_room_access"("is_active");

-- CreateIndex
CREATE INDEX "patient_room_access_ends_at_idx" ON "patient_room_access"("ends_at");

-- AddForeignKey
ALTER TABLE "patient_room_access" ADD CONSTRAINT "patient_room_access_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
