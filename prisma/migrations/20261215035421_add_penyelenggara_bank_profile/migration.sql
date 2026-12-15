-- AlterTable
ALTER TABLE "penyelenggara" ADD COLUMN     "jenis_penyelenggara" "jenis_penyelenggara",
ADD COLUMN     "kategori_acara_utama" VARCHAR(100),
ADD COLUMN     "kota" VARCHAR(100),
ADD COLUMN     "nama_bank" VARCHAR(100),
ADD COLUMN     "nama_pemilik_rekening" VARCHAR(150),
ADD COLUMN     "nomor_rekening" VARCHAR(50),
ADD COLUMN     "website" VARCHAR(255);
