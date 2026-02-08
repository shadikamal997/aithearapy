/*
  Warnings:

  - You are about to drop the column `agent_type` on the `ai_activity_logs` table. All the data in the column will be lost.
  - You are about to drop the column `country` on the `ai_activity_logs` table. All the data in the column will be lost.
  - You are about to drop the column `input_summary` on the `ai_activity_logs` table. All the data in the column will be lost.
  - You are about to drop the column `output_summary` on the `ai_activity_logs` table. All the data in the column will be lost.
  - You are about to drop the column `triggered_by` on the `ai_activity_logs` table. All the data in the column will be lost.
  - Added the required column `action` to the `ai_activity_logs` table without a default value. This is not possible if the table is not empty.
  - Added the required column `region` to the `ai_activity_logs` table without a default value. This is not possible if the table is not empty.
  - Added the required column `user_id` to the `ai_activity_logs` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ai_activity_logs" DROP CONSTRAINT "ai_activity_logs_triggered_by_fkey";

-- DropIndex
DROP INDEX "ai_activity_logs_agent_type_idx";

-- DropIndex
DROP INDEX "ai_activity_logs_country_idx";

-- DropIndex
DROP INDEX "ai_activity_logs_triggered_by_idx";

-- AlterTable
ALTER TABLE "ai_activity_logs" DROP COLUMN "agent_type",
DROP COLUMN "country",
DROP COLUMN "input_summary",
DROP COLUMN "output_summary",
DROP COLUMN "triggered_by",
ADD COLUMN     "action" VARCHAR(100) NOT NULL,
ADD COLUMN     "agent" VARCHAR(100) NOT NULL DEFAULT 'human',
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "region" VARCHAR(2) NOT NULL,
ADD COLUMN     "user_id" UUID NOT NULL;

-- CreateIndex
CREATE INDEX "ai_activity_logs_user_id_idx" ON "ai_activity_logs"("user_id");

-- CreateIndex
CREATE INDEX "ai_activity_logs_agent_idx" ON "ai_activity_logs"("agent");

-- CreateIndex
CREATE INDEX "ai_activity_logs_action_idx" ON "ai_activity_logs"("action");

-- CreateIndex
CREATE INDEX "ai_activity_logs_region_idx" ON "ai_activity_logs"("region");

-- AddForeignKey
ALTER TABLE "ai_activity_logs" ADD CONSTRAINT "ai_activity_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
