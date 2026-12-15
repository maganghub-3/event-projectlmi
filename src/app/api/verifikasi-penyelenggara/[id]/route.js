import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { hashPassword } from "@/lib/auth";
import { sendAccountCreatedEmail } from "@/lib/email";
import {
  VERIFIKASI_INCLUDE,
  badRequest,
  generatePassword,
  parseId,
  serializeVerifikasi,
} from "@/lib/verifikasi/helpers";

export async function GET(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID verifikasi tidak valid");

  try {
    const verifikasi = await prisma.verifikasiPenyelenggara.findUnique({
      where: { id },
      include: VERIFIKASI_INCLUDE,
    });
    if (!verifikasi) {
      return NextResponse.json(
        { error: "Data verifikasi tidak ditemukan" },
        { status: 404 },
      );
    }

    return NextResponse.json({ data: serializeVerifikasi(verifikasi) });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil data verifikasi" },
      { status: 500 },
    );
  }
}

export async function PATCH(request, context) {
  const { user, response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID verifikasi tidak valid");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const { status, catatanAdmin } = body;
  if (!["DISETUJUI", "DISETUJUI_DENGAN_CATATAN", "DITOLAK"].includes(status)) {
    return badRequest(
      "status harus DISETUJUI, DISETUJUI_DENGAN_CATATAN, atau DITOLAK",
    );
  }
  const catatanNilai = catatanAdmin;
  if (catatanNilai != null && typeof catatanNilai !== "string") {
    return badRequest("catatan harus berupa teks");
  }
  const catatanBersih = catatanNilai?.trim() || null;

  const existing = await prisma.verifikasiPenyelenggara.findUnique({
    where: { id },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Data verifikasi tidak ditemukan" },
      { status: 404 },
    );
  }
  if (existing.status !== "MENUNGGU") {
    return NextResponse.json(
      { error: "Pengajuan verifikasi ini sudah diproses" },
      { status: 409 },
    );
  }

  if (status === "DITOLAK") {
    try {
      const verifikasi = await prisma.verifikasiPenyelenggara.update({
        where: { id },
        data: {
          status: "DITOLAK",
          catatanAdmin: catatanBersih,
          diverifikasiOleh: user.id,
        },
        include: VERIFIKASI_INCLUDE,
      });
      return NextResponse.json({
        message: "Pengajuan verifikasi ditolak",
        data: serializeVerifikasi(verifikasi),
      });
    } catch (err) {
      return NextResponse.json(
        { error: "Gagal menolak pengajuan verifikasi" },
        { status: 500 },
      );
    }
  }

  if (status === "DISETUJUI_DENGAN_CATATAN" && !catatanBersih) {
    return badRequest(
      "catatan wajib diisi untuk status DISETUJUI_DENGAN_CATATAN",
    );
  }

  const emailTaken = await prisma.pengguna.findUnique({
    where: { email: existing.emailPic },
  });
  if (emailTaken) {
    return NextResponse.json(
      { error: "Email pengaju sudah terdaftar sebagai akun" },
      { status: 409 },
    );
  }

  const password = generatePassword(5);
  let akun;

  try {
    akun = await prisma.$transaction(async (tx) => {
      const guard = await tx.verifikasiPenyelenggara.updateMany({
        where: { id, status: "MENUNGGU" },
        data: {
          status,
          catatanAdmin: catatanBersih,
          diverifikasiOleh: user.id,
        },
      });
      if (guard.count === 0) {
        throw new Error("ALREADY_PROCESSED");
      }

      const penyelenggara = await tx.penyelenggara.create({
        data: {
          nama: existing.namaPenyelenggara,
          emailKontak: existing.emailPic,
          teleponKontak: existing.noWaPic,
          website: existing.website,
          jenisPenyelenggara: existing.jenisPenyelenggara,
          kategoriAcaraUtama: existing.kategoriAcaraUtama,
          kota: existing.kota,
          deskripsi: existing.deskripsi,
          nomorRekening: existing.rekeningBank,
          status: "AKTIF",
        },
      });

      const pengguna = await tx.pengguna.create({
        data: {
          nama: existing.namaPenyelenggara,
          email: existing.emailPic,
          kataSandiHash: hashPassword(password),
          peran: "ADMIN_EVENT",
          penyelenggaraId: penyelenggara.id,
        },
      });

      await tx.verifikasiPenyelenggara.update({
        where: { id },
        data: {
          penyelenggaraId: penyelenggara.id,
          penggunaId: pengguna.id,
        },
      });

      return { penyelenggara, pengguna };
    });
  } catch (err) {
    if (err?.message === "ALREADY_PROCESSED") {
      return NextResponse.json(
        { error: "Pengajuan verifikasi ini sudah diproses" },
        { status: 409 },
      );
    }
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "Email atau penyelenggara sudah terhubung ke akun lain" },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Gagal menyetujui dan membuat akun admin event" },
      { status: 500 },
    );
  }

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const loginUrl = `${appUrl.replace(/\/$/, "")}/authentication/login`;
  let emailSent = false;
  let emailError = null;

  try {
    // Kirim detail akun ke email pengaju agar dapat langsung login.
    await sendAccountCreatedEmail({
      nama: akun.pengguna.nama,
      email: akun.pengguna.email,
      password,
      loginUrl,
    });
    emailSent = true;
  } catch (err) {
    emailError = err?.message || "Gagal mengirim email";
  }

  const verifikasi = await prisma.verifikasiPenyelenggara.findUnique({
    where: { id },
    include: VERIFIKASI_INCLUDE,
  });

  return NextResponse.json({
    message: "Verifikasi disetujui dan akun admin event berhasil dibuat",
    data: serializeVerifikasi(verifikasi),
    akun: {
      id: akun.pengguna.id,
      nama: akun.pengguna.nama,
      email: akun.pengguna.email,
      peran: akun.pengguna.peran,
      penyelenggaraId: akun.penyelenggara.id,
    },
    email: {
      terkirim: emailSent,
      ...(emailError ? { error: emailError } : {}),
    },
    ...(emailSent ? {} : { kataSandiSementara: password }),
  });
}
