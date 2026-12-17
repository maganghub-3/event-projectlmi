-- AlterEnum
ALTER TYPE "status_event" ADD VALUE 'DIHAPUS';

-- AlterTable
ALTER TABLE "event" ADD COLUMN     "dihapus_pada" TIMESTAMP(3);
