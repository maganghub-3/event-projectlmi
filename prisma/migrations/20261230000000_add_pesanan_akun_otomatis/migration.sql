-- AlterTable
ALTER TABLE "pesanan" ADD COLUMN     "akun_dibuat_otomatis" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kredensial_terkirim_pada" TIMESTAMP(3);
