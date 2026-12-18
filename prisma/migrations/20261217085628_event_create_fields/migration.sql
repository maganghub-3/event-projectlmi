/*
  Warnings:

  - A unique constraint covering the columns `[slug]` on the table `event` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "format_event" AS ENUM ('OFFLINE', 'ONLINE', 'HYBRID');

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "alamat" VARCHAR(255),
ADD COLUMN     "batas_usia" VARCHAR(50),
ADD COLUMN     "capacity" INTEGER,
ADD COLUMN     "format" "format_event" NOT NULL DEFAULT 'OFFLINE',
ADD COLUMN     "slug" VARCHAR(220),
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Jakarta';

-- CreateIndex
CREATE UNIQUE INDEX "event_slug_key" ON "event"("slug");
