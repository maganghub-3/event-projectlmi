import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

export async function GET(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  const sessions = await prisma.sesiPengguna.findMany({
    where: { penggunaId: buyer.id, dicabutPada: null, kedaluwarsaPada: { gt: new Date() } },
    orderBy: { terakhirAktifPada: "desc" },
    select: { tokenId: true, namaPerangkat: true, dibuatPada: true, terakhirAktifPada: true, kedaluwarsaPada: true },
  });
  return NextResponse.json({ sessions: sessions.map((session) => ({ ...session, isCurrent: session.tokenId === buyer.sessionId })) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  const now = new Date();
  await prisma.$transaction([
    prisma.sesiPengguna.updateMany({ where: { penggunaId: buyer.id, dicabutPada: null }, data: { dicabutPada: now } }),
    prisma.pengguna.update({ where: { id: buyer.id }, data: { versiSesi: { increment: 1 } } }),
  ]);
  return NextResponse.json({ message: "Semua sesi telah dikeluarkan. Masuk kembali untuk menggunakan akun." });
}
