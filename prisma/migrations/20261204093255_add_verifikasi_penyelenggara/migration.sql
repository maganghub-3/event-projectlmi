-- CreateEnum
CREATE TYPE "status_verifikasi" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateTable
CREATE TABLE "verifikasi_penyelenggara" (
    "id" SERIAL NOT NULL,
    "nama_penyelenggara" VARCHAR(150) NOT NULL,
    "email" VARCHAR(191) NOT NULL,
    "npwp" VARCHAR(50) NOT NULL,
    "rekening_bank" VARCHAR(100) NOT NULL,
    "ktp_path" VARCHAR(255) NOT NULL,
    "dokumen_legal_path" VARCHAR(255) NOT NULL,
    "status" "status_verifikasi" NOT NULL DEFAULT 'MENUNGGU',
    "catatan" TEXT,
    "penyelenggara_id" INTEGER,
    "pengguna_id" INTEGER,
    "diverifikasi_oleh" INTEGER,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbarui_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verifikasi_penyelenggara_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "verifikasi_penyelenggara_penyelenggara_id_key" ON "verifikasi_penyelenggara"("penyelenggara_id");

-- CreateIndex
CREATE UNIQUE INDEX "verifikasi_penyelenggara_pengguna_id_key" ON "verifikasi_penyelenggara"("pengguna_id");

-- CreateIndex
CREATE INDEX "verifikasi_penyelenggara_status_idx" ON "verifikasi_penyelenggara"("status");

-- CreateIndex
CREATE INDEX "verifikasi_penyelenggara_email_idx" ON "verifikasi_penyelenggara"("email");

-- CreateIndex
CREATE INDEX "verifikasi_penyelenggara_diverifikasi_oleh_idx" ON "verifikasi_penyelenggara"("diverifikasi_oleh");

-- AddForeignKey
ALTER TABLE "verifikasi_penyelenggara" ADD CONSTRAINT "verifikasi_penyelenggara_penyelenggara_id_fkey" FOREIGN KEY ("penyelenggara_id") REFERENCES "penyelenggara"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verifikasi_penyelenggara" ADD CONSTRAINT "verifikasi_penyelenggara_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verifikasi_penyelenggara" ADD CONSTRAINT "verifikasi_penyelenggara_diverifikasi_oleh_fkey" FOREIGN KEY ("diverifikasi_oleh") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;
