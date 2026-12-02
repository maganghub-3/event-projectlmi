-- Perluasan wizard acara: kolom publikasi, harga bertahap, dan paket bundling.
-- Catatan: field lama dipertahankan untuk kompatibilitas API yang sudah ada.

-- Enum baru
DO $$ BEGIN
  CREATE TYPE "format_acara" AS ENUM ('OFFLINE', 'ONLINE', 'HYBRID');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "kebijakan_refund" AS ENUM ('TANPA_REFUND', 'REFUND_PENGAJUAN', 'REFUND_SEBELUM_HARI_H', 'REFUND_FULL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TYPE "status_event" ADD VALUE IF NOT EXISTS 'PENDING_REVIEW';
ALTER TYPE "status_event" ADD VALUE IF NOT EXISTS 'PUBLISHED';
ALTER TYPE "status_event" ADD VALUE IF NOT EXISTS 'ENDED';
ALTER TYPE "status_event" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- Event
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "slug" VARCHAR(220);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "category_id" VARCHAR(64);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "sub_category_id" VARCHAR(64);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "format" "format_acara" NOT NULL DEFAULT 'OFFLINE';
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "poster_url" VARCHAR(255);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "address" VARCHAR(255);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "map_url" VARCHAR(255);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "online_url" VARCHAR(255);
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "capacity" INTEGER;
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "refund_policy" "kebijakan_refund";
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta';
ALTER TABLE "event" ADD COLUMN IF NOT EXISTS "diterbitkan_pada" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "event_slug_key" ON "event"("slug");

-- Kategori tiket (termasuk admits & stage_group untuk paket/tahap harga)
ALTER TABLE "kategori_tiket" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "kategori_tiket" ADD COLUMN IF NOT EXISTS "sold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "kategori_tiket" ADD COLUMN IF NOT EXISTS "admits" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "kategori_tiket" ADD COLUMN IF NOT EXISTS "stage_group" VARCHAR(64);
ALTER TABLE "kategori_tiket" ADD COLUMN IF NOT EXISTS "max_per_order" INTEGER NOT NULL DEFAULT 4;
ALTER TABLE "kategori_tiket" ADD COLUMN IF NOT EXISTS "sort_order" INTEGER NOT NULL DEFAULT 0;
