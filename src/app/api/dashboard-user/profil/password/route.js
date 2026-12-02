import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, hashPassword } from "@/lib/auth";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";

export async function POST(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Periksa kembali kata sandi yang diisi." }, { status: 400 }); }
  const currentPassword = String(body?.currentPassword || "");
  const newPassword = String(body?.newPassword || "");
  if (newPassword.length < 8 || newPassword.length > 128) return NextResponse.json({ error: "Kata sandi baru harus berisi 8 sampai 128 karakter." }, { status: 400 });
  const user = await prisma.pengguna.findUnique({ where: { id: buyer.id }, select: { kataSandiHash: true } });
  if (!user || !verifyPassword(currentPassword, user.kataSandiHash)) return NextResponse.json({ error: "Kata sandi saat ini tidak sesuai." }, { status: 400 });
  await prisma.$transaction([
    prisma.pengguna.update({ where: { id: buyer.id }, data: { kataSandiHash: hashPassword(newPassword), versiSesi: { increment: 1 } } }),
    prisma.sesiPengguna.updateMany({ where: { penggunaId: buyer.id, dicabutPada: null }, data: { dicabutPada: new Date() } }),
  ]);
  return NextResponse.json({ message: "Kata sandi diperbarui. Masuk kembali untuk melanjutkan." });
}
