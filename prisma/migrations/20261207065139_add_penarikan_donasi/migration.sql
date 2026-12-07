-- CreateTable
CREATE TABLE "penarikan_donasi" (
    "id" SERIAL NOT NULL,
    "jumlah" DECIMAL(14,2) NOT NULL,
    "nama_bank" VARCHAR(100) NOT NULL,
    "nomor_rekening" VARCHAR(50) NOT NULL,
    "nama_pemilik_rekening" VARCHAR(150) NOT NULL,
    "status" "status_penarikan" NOT NULL DEFAULT 'MENUNGGU',
    "diajukan_oleh" INTEGER NOT NULL,
    "diajukan_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penarikan_donasi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "penarikan_donasi_diajukan_oleh_idx" ON "penarikan_donasi"("diajukan_oleh");

-- CreateIndex
CREATE INDEX "penarikan_donasi_status_idx" ON "penarikan_donasi"("status");

-- AddForeignKey
ALTER TABLE "penarikan_donasi" ADD CONSTRAINT "penarikan_donasi_diajukan_oleh_fkey" FOREIGN KEY ("diajukan_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
