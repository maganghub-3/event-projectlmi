import { NextResponse } from "next/server";
import { buildTicketsPdf } from "@/lib/tiket/ticket-document.js";

// export const runtime = "nodejs";

const SAMPLE_PESANAN = {
  nomorPesanan: "INV-PREVIEW-001",
  namaPembeli: "Budi Santoso",
  emailPembeli: "budi.santoso@example.com",
  total: 450000,
  event: {
    nama: "Konser Musik Spektakuler Bersama Artis Nasional",
    mulaiPada: new Date("2026-05-20T19:00:00+07:00"),
    lokasi: "Jakarta Convention Center, Hall A",
    alamat: "Jl. Gatot Subroto, Senayan, Jakarta Pusat",
  },
  item: [
    {
      kategoriTiket: { nama: "VIP" },
      paketBundling: { nama: "Bundle 2", jumlah: 2 },
      tiket: [
        { kodeQr: "INV-PREVIEW-001-10-1-ABCD1234", status: "VALID" },
        { kodeQr: "INV-PREVIEW-001-10-2-EFGH5678", status: "VALID" },
      ],
    },
    {
      kategoriTiket: { nama: "Reguler Early Bird" },
      paketBundling: null,
      tiket: [{ kodeQr: "INV-PREVIEW-001-11-1-IJKL9012", status: "VALID" }],
    },
  ],
};

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pdfBuffer = await buildTicketsPdf({ pesanan: SAMPLE_PESANAN });

  return new NextResponse(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="ticket-preview.pdf"',
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
