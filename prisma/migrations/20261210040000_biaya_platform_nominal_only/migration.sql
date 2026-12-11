-- Biaya platform disederhanakan menjadi nominal tetap.
-- DropColumn
ALTER TABLE "biaya_platform" DROP COLUMN "jenis_biaya";

-- DropEnum
DROP TYPE "jenis_biaya";
