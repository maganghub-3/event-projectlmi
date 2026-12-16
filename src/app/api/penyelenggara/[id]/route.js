import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import {
  DIRECT_FIELDS,
  GATED_FIELDS,
  hasAnyField,
  pickFields,
  snapshotPenyelenggara,
} from "@/lib/penyelenggara/pengajuan";

const STATUS = ["AKTIF", "NONAKTIF"];
const JENIS_PENYELENGGARA = ["PT", "PERORANGAN", "KOMUNITAS"];
const STRING_FIELDS = [
  "nama",
  "logo",
  "deskripsi",
  "emailKontak",
  "teleponKontak",
  "website",
  "kategoriAcaraUtama",
  "kota",
  "namaBank",
  "nomorRekening",
  "namaPemilikRekening",
];

const PUBLIC_SELECT = {
  id: true,
  nama: true,
  logo: true,
  deskripsi: true,
  emailKontak: true,
  teleponKontak: true,
  website: true,
  jenisPenyelenggara: true,
  kategoriAcaraUtama: true,
  kota: true,
  status: true,
  dibuatPada: true,
  diperbaruiPada: true,
  _count: {
    select: {
      event: true,
    },
  },
};

const ADMIN_SELECT = {
  ...PUBLIC_SELECT,
  namaBank: true,
  nomorRekening: true,
  namaPemilikRekening: true,
  pengguna: {
    select: {
      id: true,
      nama: true,
      email: true,
      noHp: true,
      kota: true,
      status: true,
      peran: true,
    },
  },
  _count: {
    select: {
      event: true,
      penarikanDana: true,
    },
  },
};

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateBody(body) {
  const data = {};
  for (const field of [...STRING_FIELDS, "status", "jenisPenyelenggara"]) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  if (Object.keys(data).length === 0)
    return { error: "Tidak ada data yang diperbarui" };

  for (const field of STRING_FIELDS) {
    if (!(field in data)) continue;
    const value = data[field];
    if (field === "nama") {
      if (typeof value !== "string" || value.trim().length < 3)
        return { error: "nama wajib diisi minimal 3 karakter" };
      data.nama = value.trim();
    } else if (value === null) {
      data[field] = null;
    } else if (typeof value !== "string") {
      return { error: `${field} harus berupa teks atau null` };
    } else {
      data[field] = value.trim() || null;
    }
  }

  if ("emailKontak" in data && data.emailKontak != null) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.emailKontak))
      return { error: "Format emailKontak tidak valid" };
  }

  if ("status" in data && !STATUS.includes(data.status))
    return { error: "status harus AKTIF atau NONAKTIF" };

  if (
    "jenisPenyelenggara" in data &&
    data.jenisPenyelenggara != null &&
    !JENIS_PENYELENGGARA.includes(data.jenisPenyelenggara)
  ) {
    return { error: "jenisPenyelenggara tidak valid" };
  }

  if (
    "nomorRekening" in data &&
    data.nomorRekening != null &&
    !/^[0-9A-Za-z .-]{3,50}$/.test(data.nomorRekening)
  ) {
    return { error: "nomorRekening tidak valid" };
  }

  return { data };
}

async function getAdminContext(user, penyelenggaraId) {
  if (user?.peran === "SUPER_ADMIN") return { isAdminView: true };
  if (user?.peran !== "ADMIN_EVENT") return { isAdminView: false };

  const pengguna = await prisma.pengguna.findUnique({
    where: { id: user.id },
    select: { penyelenggaraId: true },
  });

  return {
    isAdminView: pengguna?.penyelenggaraId === penyelenggaraId,
  };
}

export async function GET(request, context) {
  const penyelenggaraId = parseId((await context.params).id);
  if (!penyelenggaraId) {
    return badRequest("ID penyelenggara tidak valid");
  }

  const user = getAuthUser(request);

  try {
    const penyelenggara = await prisma.penyelenggara.findUnique({
      where: { id: penyelenggaraId },
      select: ADMIN_SELECT,
    });
    if (!penyelenggara) {
      return NextResponse.json(
        { error: "Penyelenggara tidak ditemukan" },
        { status: 404 },
      );
    }

    const { isAdminView } = await getAdminContext(user, penyelenggaraId);

    if (!isAdminView) {
      if (penyelenggara.status !== "AKTIF") {
        return NextResponse.json(
          { error: "Penyelenggara tidak ditemukan" },
          { status: 404 },
        );
      }
      const {
        pengguna,
        _count,
        namaBank,
        nomorRekening,
        namaPemilikRekening,
        ...publicData
      } = penyelenggara;
      return NextResponse.json({
        ...publicData,
        jumlahEvent: _count.event,
      });
    }

    return NextResponse.json(penyelenggara);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil penyelenggara" },
      { status: 500 },
    );
  }
}

export async function PUT(request, context) {
  const { user, response } = requireRole(request, [
    "SUPER_ADMIN",
    "ADMIN_EVENT",
  ]);
  if (response) return response;

  const penyelenggaraId = parseId((await context.params).id);
  if (!penyelenggaraId) {
    return badRequest("ID penyelenggara tidak valid");
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");

  const { data, error } = validateBody(body);
  if (error) return badRequest(error);

  const isSuperAdmin = user.peran === "SUPER_ADMIN";
  if (!isSuperAdmin && "status" in data) {
    return NextResponse.json(
      { error: "Hanya SUPER_ADMIN yang dapat mengubah status" },
      { status: 403 },
    );
  }

  try {
    //cari ID Penyelenggara
    const existing = await prisma.penyelenggara.findUnique({
      where: { id: penyelenggaraId },
      select: {
        id: true,
        nama: true,
        namaBank: true,
        nomorRekening: true,
        namaPemilikRekening: true,
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Penyelenggara tidak ditemukan" },
        { status: 404 },
      );
    }

    //Filter untuk roles ADMIN_EVENT
    if (!isSuperAdmin) {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      if (pengguna.penyelenggaraId !== penyelenggaraId) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    }

    const gatedData = pickFields(data, GATED_FIELDS);
    const directData = pickFields(data, DIRECT_FIELDS);

    //update status jika roles SUPER_ADMIN
    if (isSuperAdmin) {
      const penyelenggara = await prisma.penyelenggara.update({
        where: { id: penyelenggaraId },
        data,
      });
      return NextResponse.json(penyelenggara);
    }

    //update DIRECT_DATA (deskripsi dll) oleh ADMIN_EVENT
    if (!hasAnyField(gatedData, GATED_FIELDS)) {
      if (Object.keys(directData).length === 0) {
        return badRequest("Tidak ada data yang diperbarui");
      }
      const penyelenggara = await prisma.penyelenggara.update({
        where: { id: penyelenggaraId },
        data: directData,
      });
      return NextResponse.json(penyelenggara);
    }

    //Tahap pengajuan perubahan ke SUPER_ADMIN oleh ADMIN_EVENT
    const pending = await prisma.pengajuanPerubahanPenyelenggara.findFirst({
      where: { penyelenggaraId, status: "MENUNGGU" },
      select: { id: true },
    });
    if (pending) {
      return NextResponse.json(
        { error: "Masih ada pengajuan perubahan yang menunggu persetujuan" },
        { status: 409 },
      );
    }

    //Membuat data pengajuan baru ke SUPER_ADMIN sekaligus update DIRECT_DATA
    const pengajuan = await prisma.pengajuanPerubahanPenyelenggara.create({
      data: {
        penyelenggaraId,
        diajukanOleh: user.id,
        dataLama: snapshotPenyelenggara(existing, GATED_FIELDS),
        dataDiajukan: gatedData,
        status: "MENUNGGU",
      },
    });

    let penyelenggara = existing;
    if (Object.keys(directData).length > 0) {
      penyelenggara = await prisma.penyelenggara.update({
        where: { id: penyelenggaraId },
        data: directData,
      });
    }

    return NextResponse.json({
      message:
        "Perubahan nama/rekening diajukan dan menunggu persetujuan SUPER_ADMIN",
      penyelenggara,
      pengajuan,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memperbarui penyelenggara", err },
      { status: 500 },
    );
  }
}

export const PATCH = PUT;

export async function DELETE(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const penyelenggaraId = parseId((await context.params).id);
  if (!penyelenggaraId) {
    return badRequest("ID penyelenggara tidak valid");
  }

  try {
    const existing = await prisma.penyelenggara.findUnique({
      where: { id: penyelenggaraId },
      select: { id: true, status: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Penyelenggara tidak ditemukan" },
        { status: 404 },
      );
    }

    if (existing.status === "NONAKTIF") {
      return NextResponse.json({
        message: "Penyelenggara sudah nonaktif",
        id: existing.id,
      });
    }

    const penyelenggara = await prisma.penyelenggara.update({
      where: { id: penyelenggaraId },
      data: { status: "NONAKTIF" },
    });

    return NextResponse.json({
      message: "Penyelenggara berhasil dinonaktifkan",
      penyelenggara,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal menonaktifkan penyelenggara" },
      { status: 500 },
    );
  }
}
