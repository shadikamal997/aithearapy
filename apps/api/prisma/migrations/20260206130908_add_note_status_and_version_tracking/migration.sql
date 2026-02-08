/*
  Warnings:

  - You are about to drop the column `author_id` on the `session_notes` table. All the data in the column will be lost.
  - Added the required column `therapist_id` to the `session_notes` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "NoteStatus" AS ENUM ('DRAFT', 'APPROVED');

-- DropForeignKey
ALTER TABLE "session_notes" DROP CONSTRAINT "session_notes_author_id_fkey";

-- AlterTable
ALTER TABLE "session_notes" DROP COLUMN "author_id",
ADD COLUMN     "approved_at" TIMESTAMP(6),
ADD COLUMN     "generated_by" VARCHAR(50),
ADD COLUMN     "status" "NoteStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "therapist_id" UUID NOT NULL,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "note_versions" (
    "id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "edited_by" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "edit_type" VARCHAR(50) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "note_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "note_versions_note_id_idx" ON "note_versions"("note_id");

-- CreateIndex
CREATE INDEX "note_versions_edited_by_idx" ON "note_versions"("edited_by");

-- CreateIndex
CREATE INDEX "session_notes_therapist_id_idx" ON "session_notes"("therapist_id");

-- CreateIndex
CREATE INDEX "session_notes_status_idx" ON "session_notes"("status");

-- AddForeignKey
ALTER TABLE "session_notes" ADD CONSTRAINT "session_notes_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "therapists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "note_versions" ADD CONSTRAINT "note_versions_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "session_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "note_versions" ADD CONSTRAINT "note_versions_edited_by_fkey" FOREIGN KEY ("edited_by") REFERENCES "therapists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
