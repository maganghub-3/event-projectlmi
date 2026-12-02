CREATE TYPE "status_pengajuan_refund" AS ENUM ('DIAJUKAN', 'DIPROSES', 'DISETUJUI', 'DITOLAK');

ALTER TABLE "pengguna"
  ADD COLUMN "preferensi_email" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "versi_sesi" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "sesi_pengguna" (
  "id" SERIAL NOT NULL,
  "pengguna_id" INTEGER NOT NULL,
  "token_id" VARCHAR(64) NOT NULL,
  "nama_perangkat" VARCHAR(200) NOT NULL,
  "user_agent" VARCHAR(500),
  "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "terakhir_aktif_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "kedaluwarsa_pada" TIMESTAMP(3) NOT NULL,
  "dicabut_pada" TIMESTAMP(3),
  CONSTRAINT "sesi_pengguna_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "pengajuan_refund" (
  "id" SERIAL NOT NULL,
  "pesanan_id" INTEGER NOT NULL,
  "pengguna_id" INTEGER NOT NULL,
  "alasan" TEXT NOT NULL,
  "status" "status_pengajuan_refund" NOT NULL DEFAULT 'DIAJUKAN',
  "diajukan_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "diperbarui_pada" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "pengajuan_refund_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "sesi_pengguna_token_id_key" ON "sesi_pengguna"("token_id");
CREATE INDEX "sesi_pengguna_pengguna_id_dicabut_pada_idx" ON "sesi_pengguna"("pengguna_id", "dicabut_pada");
CREATE INDEX "pengajuan_refund_pesanan_id_diajukan_pada_idx" ON "pengajuan_refund"("pesanan_id", "diajukan_pada");
CREATE INDEX "pengajuan_refund_pengguna_id_status_idx" ON "pengajuan_refund"("pengguna_id", "status");

ALTER TABLE "sesi_pengguna" ADD CONSTRAINT "sesi_pengguna_pengguna_id_fkey"
  FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pengajuan_refund" ADD CONSTRAINT "pengajuan_refund_pesanan_id_fkey"
  FOREIGN KEY ("pesanan_id") REFERENCES "pesanan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pengajuan_refund" ADD CONSTRAINT "pengajuan_refund_pengguna_id_fkey"
  FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
