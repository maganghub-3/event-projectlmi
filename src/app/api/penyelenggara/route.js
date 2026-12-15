import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";

const STATUS = ["AKTIF", "NONAKTIF"];
const JENIS_PENYELENGGARA = ["PT", "PERORANGAN", "KOMUNITAS"];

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
      status: true,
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

function parsePositiveInt(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function parsePagination(request) {
  const params = request.nextUrl.searchParams;
  const page = parsePositiveInt(params.get("page"), 1);
  const limit = Math.min(parsePositiveInt(params.get("limit"), 20), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export async function POST(request) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  try {
    const body = await request.json();
    const {
      nama,
      logo,
      deskripsi,
      emailKontak,
      teleponKontak,
      website,
      status,
      jenisPenyelenggara,
      kategoriAcaraUtama,
      kota,
      namaBank,
      nomorRekening,
      namaPemilikRekening,
    } = body ?? {};

    if (!nama || typeof nama !== "string" || nama.trim().length < 3) {
      return badRequest("nama wajib diisi minimal 3 karakter");
    }

    if (
      emailKontak != null &&
      (typeof emailKontak !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailKontak))
    ) {
      return badRequest("Format emailKontak tidak valid");
    }

    if (status != null && !STATUS.includes(status)) {
      return badRequest("status harus AKTIF atau NONAKTIF");
    }

    if (
      jenisPenyelenggara != null &&
      !JENIS_PENYELENGGARA.includes(jenisPenyelenggara)
    ) {
      return badRequest("jenisPenyelenggara tidak valid");
    }

    const penyelenggara = await prisma.penyelenggara.create({
      data: {
        nama: nama.trim(),
        logo: logo ?? null,
        deskripsi: deskripsi ?? null,
        emailKontak: emailKontak ?? null,
        teleponKontak: teleponKontak ?? null,
        website: website ?? null,
        jenisPenyelenggara: jenisPenyelenggara ?? null,
        kategoriAcaraUtama: kategoriAcaraUtama ?? null,
        kota: kota ?? null,
        namaBank: namaBank ?? null,
        nomorRekening: nomorRekening ?? null,
        namaPemilikRekening: namaPemilikRekening ?? null,
        status: status ?? "AKTIF",
      },
    });

    return NextResponse.json(penyelenggara, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal membuat penyelenggara" },
      { status: 500 },
    );
  }
}

export async function GET(request) {
  const user = getAuthUser(request);
  // if (user?.peran === "ADMIN_EVENT") {
  //   return badRequest("ADMIN EVENT tidak dapat mengambil data Penyelenggara");
  // }
  const isSuperAdmin = user?.peran === "SUPER_ADMIN";
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") || "").trim();
  const statusParam = params.get("status");
  const { page, limit, skip } = parsePagination(request);

  if (statusParam && !STATUS.includes(statusParam)) {
    return badRequest("status harus AKTIF atau NONAKTIF");
  }

  const where = {};
  if (!isSuperAdmin) {
    where.status = "AKTIF";
  } else if (statusParam) {
    where.status = statusParam;
  }

  if (q) {
    where.OR = [
      { nama: { contains: q, mode: "insensitive" } },
      { emailKontak: { contains: q, mode: "insensitive" } },
    ];
  }

  try {
    const [total, data] = await prisma.$transaction([
      prisma.penyelenggara.count({ where }),
      prisma.penyelenggara.findMany({
        where,
        select: isSuperAdmin ? ADMIN_SELECT : PUBLIC_SELECT,
        orderBy: { nama: "asc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil penyelenggara" },
      { status: 500 },
    );
  }
}
