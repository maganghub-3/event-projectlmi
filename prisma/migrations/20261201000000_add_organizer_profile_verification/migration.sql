-- Profil penyelenggara: slug publik, kota, kategori, jenis, kontak publik, verifikasi, pengajuan nama.
CREATE TYPE "status_verifikasi_penyelenggara" AS ENUM ('BELUM', 'MENUNGGU', 'TERVERIFIKASI', 'DITANGGUHKAN');
CREATE TYPE "jenis_penyelenggara" AS ENUM ('PERORANGAN', 'KOMUNITAS', 'PERUSAHAAN');
CREATE TYPE "status_dokumen_penyelenggara" AS ENUM ('BELUM_DIUNGGAH', 'MENUNGGU_VERIFIKASI', 'TERVERIFIKASI', 'DITOLAK', 'KEDALUWARSA');
CREATE TYPE "status_rekening_penyelenggara" AS ENUM ('BELUM_DIVERIFIKASI', 'TERVERIFIKASI', 'MENUNGGU_VERIFIKASI');

ALTER TABLE "penyelenggara"
  ADD COLUMN "slug" VARCHAR(40),
  ADD COLUMN "banner" VARCHAR(255),
  ADD COLUMN "kota" VARCHAR(100),
  ADD COLUMN "kategori" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "jenis" "jenis_penyelenggara" NOT NULL DEFAULT 'KOMUNITAS',
  ADD COLUMN "email_publik" VARCHAR(191),
  ADD COLUMN "whatsapp" VARCHAR(30),
  ADD COLUMN "status_verifikasi" "status_verifikasi_penyelenggara" NOT NULL DEFAULT 'BELUM',
  ADD COLUMN "nama_pengajuan" VARCHAR(150),
  ADD COLUMN "nama_pengajuan_diajukan_pada" TIMESTAMP(3);

CREATE UNIQUE INDEX "penyelenggara_slug_key" ON "penyelenggara"("slug");

CREATE TABLE "dokumen_penyelenggara" (
  "id" SERIAL NOT NULL,
  "penyelenggara_id" INTEGER NOT NULL,
  "jenis" VARCHAR(64) NOT NULL,
  "label" VARCHAR(150) NOT NULL,
  "status" "status_dokumen_penyelenggara" NOT NULL DEFAULT 'BELUM_DIUNGGAH',
  "alasan" TEXT,
  "path_privat" VARCHAR(255),
  "diunggah_pada" TIMESTAMP(3),
  "diunggah_oleh" VARCHAR(150),

  CONSTRAINT "dokumen_penyelenggara_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "dokumen_penyelenggara_penyelenggara_id_idx" ON "dokumen_penyelenggara"("penyelenggara_id");
ALTER TABLE "dokumen_penyelenggara" ADD CONSTRAINT "dokumen_penyelenggara_penyelenggara_id_fkey"
  FOREIGN KEY ("penyelenggara_id") REFERENCES "penyelenggara"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "rekening_penyelenggara" (
  "id" SERIAL NOT NULL,
  "penyelenggara_id" INTEGER NOT NULL,
  "nama_bank" VARCHAR(100) NOT NULL,
  "nomor_rekening" VARCHAR(50) NOT NULL,
  "nama_pemilik" VARCHAR(150) NOT NULL,
  "status" "status_rekening_penyelenggara" NOT NULL DEFAULT 'BELUM_DIVERIFIKASI',
  "penarikan_terkunci" BOOLEAN NOT NULL DEFAULT true,
  "diperbarui_pada" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "rekening_penyelenggara_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "rekening_penyelenggara_penyelenggara_id_key" ON "rekening_penyelenggara"("penyelenggara_id");
ALTER TABLE "rekening_penyelenggara" ADD CONSTRAINT "rekening_penyelenggara_penyelenggara_id_fkey"
  FOREIGN KEY ("penyelenggara_id") REFERENCES "penyelenggara"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "riwayat_rekening" (
  "id" SERIAL NOT NULL,
  "penyelenggara_id" INTEGER NOT NULL,
  "aktor" VARCHAR(150) NOT NULL,
  "nama_bank" VARCHAR(100),
  "nomor_rekening_terakhir4" VARCHAR(4),
  "catatan" TEXT,
  "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "riwayat_rekening_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "riwayat_rekening_penyelenggara_id_idx" ON "riwayat_rekening"("penyelenggara_id");
ALTER TABLE "riwayat_rekening" ADD CONSTRAINT "riwayat_rekening_penyelenggara_id_fkey"
  FOREIGN KEY ("penyelenggara_id") REFERENCES "penyelenggara"("id") ON DELETE CASCADE ON UPDATE CASCADE;
