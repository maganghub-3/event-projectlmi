import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import {
  UploadError,
  deleteUpload,
  saveDokumenLegal,
  saveKtp,
  saveNpwp,
} from "@/lib/upload";
import {
  STATUS_VERIFIKASI,
  VERIFIKASI_INCLUDE,
  badRequest,
  normalizeDigits,
  serializeVerifikasi,
} from "@/lib/verifikasi/helpers";

function readField(formData, ...keys) {
  for (const key of keys) {
    const value = formData.get(key);
    if (value != null && typeof value === "string") return value.trim();
  }
  return "";
}

export async function POST(request) {
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest(
      "Body harus berupa multipart/form-data berisi data dan file",
    );
  }

  const namaPenyelenggara = readField(
    formData,
    "namaPenyelenggara",
    "nama_penyelenggara",
    "nama",
  );
  const email = readField(formData, "email").toLowerCase();
  const rekeningBank = normalizeDigits(
    readField(formData, "rekeningBank", "rekening_bank", "rekening"),
  );

  if (namaPenyelenggara.length < 3) {
    return badRequest("Nama penyelenggara minimal 3 karakter");
  }
  if (namaPenyelenggara.length > 150) {
    return badRequest("Nama penyelenggara maksimal 150 karakter");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return badRequest("Format email tidak valid");
  }
  if (rekeningBank.length < 5 || rekeningBank.length > 30) {
    return badRequest("Nomor rekening bank harus berisi 5-30 digit angka");
  }

  const existingUser = await prisma.pengguna.findUnique({ where: { email } });
  if (existingUser) {
    return NextResponse.json(
      { error: "Email sudah terdaftar sebagai akun" },
      { status: 409 },
    );
  }

  const existingSubmission = await prisma.verifikasiPenyelenggara.findFirst({
    where: { email, status: { in: ["MENUNGGU", "DISETUJUI"] } },
    orderBy: { dibuatPada: "desc" },
  });
  if (existingSubmission) {
    return NextResponse.json(
      {
        error:
          existingSubmission.status === "MENUNGGU"
            ? "Sudah ada pengajuan verifikasi yang menunggu tinjauan untuk email ini"
            : "Email ini sudah pernah diverifikasi",
      },
      { status: 409 },
    );
  }

  let ktpPath = null;
  let npwpPath = null;
  let dokumenLegalPath = null;

  try {
    ktpPath = await saveKtp(formData.get("ktp"));
    npwpPath = await saveNpwp(formData.get("npwp"));
    dokumenLegalPath = await saveDokumenLegal(formData.get("dokumenLegal"));
  } catch (err) {
    if (ktpPath) await deleteUpload(ktpPath);
    if (npwpPath) await deleteUpload(npwpPath);
    if (dokumenLegalPath) await deleteUpload(dokumenLegalPath);
    if (err instanceof UploadError) return badRequest(err.message);
    return NextResponse.json(
      { error: "Gagal menyimpan file verifikasi" },
      { status: 500 },
    );
  }

  try {
    const verifikasi = await prisma.verifikasiPenyelenggara.create({
      data: {
        namaPenyelenggara,
        email,
        rekeningBank,
        ktpPath,
        npwpPath,
        dokumenLegalPath,
      },
      include: VERIFIKASI_INCLUDE,
    });

    return NextResponse.json(
      {
        message: "Pengajuan verifikasi berhasil dikirim",
        data: serializeVerifikasi(verifikasi),
      },
      { status: 201 },
    );
  } catch (err) {
    await deleteUpload(ktpPath);
    await deleteUpload(npwpPath);
    await deleteUpload(dokumenLegalPath);
    return NextResponse.json(
      { error: "Gagal menyimpan pengajuan verifikasi" },
      { status: 500 },
    );
  }
}

export async function GET(request) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const { searchParams } = request.nextUrl;
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim();
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 20),
  );

  if (status && !STATUS_VERIFIKASI.includes(status)) {
    return badRequest("status tidak valid");
  }

  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { namaPenyelenggara: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  try {
    const [data, total] = await prisma.$transaction([
      prisma.verifikasiPenyelenggara.findMany({
        where,
        include: VERIFIKASI_INCLUDE,
        orderBy: { dibuatPada: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.verifikasiPenyelenggara.count({ where }),
    ]);

    return NextResponse.json({
      data: data.map(serializeVerifikasi),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil data verifikasi penyelenggara" },
      { status: 500 },
    );
  }
}
