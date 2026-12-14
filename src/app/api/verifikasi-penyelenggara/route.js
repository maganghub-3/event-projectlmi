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

const JENIS_PENYELENGGARA = ["PT", "PERORANGAN", "KOMUNITAS"];

// Normalisasi jenis penyelenggara, termasuk alias dari form lama.
function normalizeJenis(value) {
  const upper = String(value ?? "")
    .trim()
    .toUpperCase();
  if (upper === "PERUSAHAAN" || upper === "CV" || upper === "BADAN USAHA") {
    return "PT";
  }
  return upper;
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
  const jenisPenyelenggara = normalizeJenis(
    readField(formData, "jenisPenyelenggara", "jenis_penyelenggara", "jenis"),
  );
  const kategoriAcaraUtama = readField(
    formData,
    "kategoriAcaraUtama",
    "kategori_acara_utama",
    "kategori",
  );
  const kota = readField(formData, "kota", "Kota");
  const website = readField(
    formData,
    "website",
    "portfolio",
    "portofolio",
    "tautan",
  );
  const deskripsi = readField(formData, "deskripsi", "description");
  const namaPic = readField(formData, "namaPic", "nama_pic", "picName");
  const emailPic = readField(
    formData,
    "emailPic",
    "email_pic",
    "email",
  ).toLowerCase();
  const noWaPic = normalizeDigits(
    readField(
      formData,
      "noWaPic",
      "no_wa_pic",
      "noWa",
      "whatsapp",
      "telepon",
      "phone",
    ),
  );
  const rekeningBank = normalizeDigits(
    readField(formData, "rekeningBank", "rekening_bank", "rekening"),
  );

  if (namaPenyelenggara.length < 3) {
    return badRequest("Nama penyelenggara minimal 3 karakter");
  }
  if (namaPenyelenggara.length > 150) {
    return badRequest("Nama penyelenggara maksimal 150 karakter");
  }
  if (!JENIS_PENYELENGGARA.includes(jenisPenyelenggara)) {
    return badRequest(
      `jenisPenyelenggara harus salah satu dari ${JENIS_PENYELENGGARA.join(", ")}`,
    );
  }
  if (!kategoriAcaraUtama) {
    return badRequest("Kategori acara utama wajib diisi");
  }
  if (kategoriAcaraUtama.length > 100) {
    return badRequest("Kategori acara utama maksimal 100 karakter");
  }
  if (!kota) {
    return badRequest("Kota wajib diisi");
  }
  if (kota.length > 100) {
    return badRequest("Kota maksimal 100 karakter");
  }
  if (website) {
    if (website.length > 255) {
      return badRequest("Website maksimal 255 karakter");
    }
    if (!/^https?:\/\/.+/i.test(website)) {
      return badRequest("Website harus diawali http:// atau https://");
    }
  }
  if (!namaPic) {
    return badRequest("Nama PIC wajib diisi");
  }
  if (namaPic.length > 150) {
    return badRequest("Nama PIC maksimal 150 karakter");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPic)) {
    return badRequest("Format email PIC tidak valid");
  }
  if (noWaPic.length < 9 || noWaPic.length > 15) {
    return badRequest("Nomor WhatsApp PIC harus berisi 9-15 digit angka");
  }
  if (rekeningBank.length < 5 || rekeningBank.length > 30) {
    return badRequest("Nomor rekening bank harus berisi 5-30 digit angka");
  }

  const existingUser = await prisma.pengguna.findUnique({
    where: { email: emailPic },
  });
  if (existingUser) {
    return NextResponse.json(
      { error: "Email sudah terdaftar sebagai akun" },
      { status: 409 },
    );
  }

  const existingSubmission = await prisma.verifikasiPenyelenggara.findFirst({
    where: {
      emailPic,
      status: { in: ["MENUNGGU", "DISETUJUI", "DISETUJUI_DENGAN_CATATAN"] },
    },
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
        jenisPenyelenggara,
        kategoriAcaraUtama,
        kota,
        website: website || null,
        deskripsi: deskripsi || null,
        namaPic,
        emailPic,
        noWaPic,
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
            { emailPic: { contains: search, mode: "insensitive" } },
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
