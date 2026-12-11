-- CreateEnum
CREATE TYPE "jenis_penyelenggara" AS ENUM ('PT', 'PERORANGAN', 'KOMUNITAS');

-- RenameColumn
ALTER TABLE "verifikasi_penyelenggara" RENAME COLUMN "email" TO "email_pic";
ALTER TABLE "verifikasi_penyelenggara" RENAME COLUMN "catatan" TO "deskripsi";

-- RenameIndex
ALTER INDEX "verifikasi_penyelenggara_email_idx" RENAME TO "verifikasi_penyelenggara_email_pic_idx";

-- AddColumn
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "jenis_penyelenggara" "jenis_penyelenggara" NOT NULL DEFAULT 'PERORANGAN';
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "kategori_acara_utama" VARCHAR(100);
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "kota" VARCHAR(100);
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "website" VARCHAR(255);
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "catatan_admin" TEXT;
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "nama_pic" VARCHAR(150);
ALTER TABLE "verifikasi_penyelenggara" ADD COLUMN "no_wa_pic" VARCHAR(30);
