-- Per-file note from the user, and a flag on chunks the user corrected.
ALTER TABLE "documents" ADD COLUMN "note" TEXT NOT NULL DEFAULT '';
ALTER TABLE "chunks" ADD COLUMN "edited" BOOLEAN NOT NULL DEFAULT false;
