-- AlterTable
ALTER TABLE "event" ADD COLUMN     "kategori_event_id" VARCHAR(50),
ADD COLUMN     "sub_kategori_event_id" INTEGER;

-- CreateTable
CREATE TABLE "kategori_event" (
    "id" VARCHAR(50) NOT NULL,
    "label" VARCHAR(100) NOT NULL,

    CONSTRAINT "kategori_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sub_kategori_event" (
    "id" SERIAL NOT NULL,
    "kategori_event_id" VARCHAR(50) NOT NULL,
    "label" VARCHAR(100) NOT NULL,

    CONSTRAINT "sub_kategori_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sub_kategori_event_kategori_event_id_idx" ON "sub_kategori_event"("kategori_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "sub_kategori_event_kategori_event_id_label_key" ON "sub_kategori_event"("kategori_event_id", "label");

-- CreateIndex
CREATE INDEX "event_kategori_event_id_idx" ON "event"("kategori_event_id");

-- CreateIndex
CREATE INDEX "event_sub_kategori_event_id_idx" ON "event"("sub_kategori_event_id");

-- AddForeignKey
ALTER TABLE "sub_kategori_event" ADD CONSTRAINT "sub_kategori_event_kategori_event_id_fkey" FOREIGN KEY ("kategori_event_id") REFERENCES "kategori_event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_kategori_event_id_fkey" FOREIGN KEY ("kategori_event_id") REFERENCES "kategori_event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event" ADD CONSTRAINT "event_sub_kategori_event_id_fkey" FOREIGN KEY ("sub_kategori_event_id") REFERENCES "sub_kategori_event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
