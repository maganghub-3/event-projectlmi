-- AlterTable
ALTER TABLE "event" ADD COLUMN     "benefit" TEXT[] DEFAULT ARRAY[]::TEXT[];
