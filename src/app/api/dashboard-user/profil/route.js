import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getBuyerFromRequest } from "@/lib/buyer-api-auth";
import { normalizePhone } from "@/lib/auth-utils";

function profileDto(user) {
  return { name: user.nama, email: user.email, whatsapp: user.noHp || "", emailNotifications: user.preferensiEmail };
}

export async function GET(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  const user = await prisma.pengguna.findUnique({
    where: { id: buyer.id },
    select: { nama: true, email: true, noHp: true, preferensiEmail: true },
  });
  if (!user) return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  return NextResponse.json({ profile: profileDto(user) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request) {
  const buyer = await getBuyerFromRequest(request);
  if (!buyer) return NextResponse.json({ error: "Sesi akun tidak valid." }, { status: 401 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Periksa kembali perubahan profil." }, { status: 400 }); }
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const whatsappInput = typeof body?.whatsapp === "string" ? body.whatsapp.trim() : "";
  if (name.length < 2 || name.length > 150) return NextResponse.json({ error: "Nama harus berisi 2 sampai 150 karakter." }, { status: 400 });
  const whatsapp = whatsappInput ? normalizePhone(whatsappInput) : null;
  if (whatsappInput && !whatsapp) return NextResponse.json({ error: "Masukkan nomor WhatsApp yang valid." }, { status: 400 });
  if (typeof body?.emailNotifications !== "boolean") return NextResponse.json({ error: "Pilih preferensi notifikasi email." }, { status: 400 });
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : buyer.email;
  if (email !== buyer.email) return NextResponse.json({ error: "Perubahan email memerlukan verifikasi. Fitur ini akan tersedia setelah alur verifikasi disiapkan." }, { status: 409 });

  const user = await prisma.pengguna.update({
    where: { id: buyer.id },
    data: { nama: name, noHp: whatsapp, preferensiEmail: body.emailNotifications },
    select: { nama: true, email: true, noHp: true, preferensiEmail: true },
  });
  return NextResponse.json({ profile: profileDto(user) }, { headers: { "Cache-Control": "private, no-store" } });
}
