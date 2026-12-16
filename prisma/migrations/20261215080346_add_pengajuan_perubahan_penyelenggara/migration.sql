-- CreateEnum
CREATE TYPE "status_pengajuan" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateTable
CREATE TABLE "pengajuan_perubahan_penyelenggara" (
    "id" SERIAL NOT NULL,
    "penyelenggara_id" INTEGER NOT NULL,
    "diajukan_oleh" INTEGER NOT NULL,
    "data_lama" JSONB NOT NULL,
    "data_diajukan" JSONB NOT NULL,
    "status" "status_pengajuan" NOT NULL DEFAULT 'MENUNGGU',
    "catatan_admin" TEXT,
    "diverifikasi_oleh" INTEGER,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbarui_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pengajuan_perubahan_penyelenggara_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pengajuan_perubahan_penyelenggara_penyelenggara_id_idx" ON "pengajuan_perubahan_penyelenggara"("penyelenggara_id");

-- CreateIndex
CREATE INDEX "pengajuan_perubahan_penyelenggara_status_idx" ON "pengajuan_perubahan_penyelenggara"("status");

-- CreateIndex
CREATE INDEX "pengajuan_perubahan_penyelenggara_diajukan_oleh_idx" ON "pengajuan_perubahan_penyelenggara"("diajukan_oleh");

-- AddForeignKey
ALTER TABLE "pengajuan_perubahan_penyelenggara" ADD CONSTRAINT "pengajuan_perubahan_penyelenggara_penyelenggara_id_fkey" FOREIGN KEY ("penyelenggara_id") REFERENCES "penyelenggara"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajuan_perubahan_penyelenggara" ADD CONSTRAINT "pengajuan_perubahan_penyelenggara_diajukan_oleh_fkey" FOREIGN KEY ("diajukan_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajuan_perubahan_penyelenggara" ADD CONSTRAINT "pengajuan_perubahan_penyelenggara_diverifikasi_oleh_fkey" FOREIGN KEY ("diverifikasi_oleh") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;
