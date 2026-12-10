/*
  Warnings:

  - You are about to drop the column `npwp` on the `verifikasi_penyelenggara` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "verifikasi_penyelenggara" DROP COLUMN "npwp",
ADD COLUMN     "npwp_path" VARCHAR(255);
