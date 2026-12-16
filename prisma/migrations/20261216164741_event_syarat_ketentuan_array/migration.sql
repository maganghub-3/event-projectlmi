/*
  Warnings:

  - The `syarat_ketentuan` column on the `event` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "event" DROP COLUMN "syarat_ketentuan",
ADD COLUMN     "syarat_ketentuan" TEXT[] DEFAULT ARRAY[]::TEXT[];
