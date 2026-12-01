import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { findPromo } from "@/lib/pesanan/repository";
import { hitungPotonganPromo } from "@/lib/pesanan/pricing";
import {
  parseId,
  validatePromoAvailability,
} from "@/lib/kodePromo/validation";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const eventId = parseId(body.eventId);
  if (!eventId) return badRequest("eventId tidak valid");

  if (typeof body.kode !== "string" || !body.kode.trim()) {
    return badRequest("kode wajib diisi");
  }

  try {
    const kodePromo = await findPromo(eventId, body.kode.trim());
    const error = validatePromoAvailability(kodePromo);
    if (error) return badRequest(error);

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { status: true, visibilitas: true },
    });
    if (!event || event.status !== "PUBLISH" || event.visibilitas !== "PUBLIK") {
      return badRequest("Kode promo tidak valid");
    }

    const hasil = {
      valid: true,
      kodePromo: {
        id: kodePromo.id,
        eventId: kodePromo.eventId,
        kode: kodePromo.kode,
        jenisPotongan: kodePromo.jenisPotongan,
        nilaiPotongan: kodePromo.nilaiPotongan,
        berlakuDari: kodePromo.berlakuDari,
        berlakuSampai: kodePromo.berlakuSampai,
        aktif: kodePromo.aktif,
      },
    };

    if (body.subtotal !== undefined) {
      const subtotal = Number(body.subtotal);
      if (!Number.isFinite(subtotal) || subtotal < 0) {
        return badRequest("subtotal tidak valid");
      }
      hasil.potongan = hitungPotonganPromo(subtotal, kodePromo);
    }

    return NextResponse.json(hasil);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memvalidasi kode promo" },
      { status: 500 },
    );
  }
}
