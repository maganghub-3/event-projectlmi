import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { requireRole } from "@/lib/authMiddleware";

export async function POST(request) {
  try {
    const body = await request.json();
    const { nama, email, password, noHp, kota } = body ?? {};

    if (!nama || !email || !password) {
      return NextResponse.json(
        { error: "nama, email, password wajib diisi" },
        { status: 400 },
      );
    }

    if (typeof nama !== "string" || nama.trim().length < 3) {
      return NextResponse.json(
        { error: "nama minimal 3 karakter" },
        { status: 400 },
      );
    }

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Format email tidak valid" },
        { status: 400 },
      );
    }

    if (typeof password !== "string" || password.length < 6) {
      return NextResponse.json(
        { error: "Password minimal 6 karakter" },
        { status: 400 },
      );
    }

    const existing = await prisma.pengguna.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email sudah terdaftar" },
        { status: 409 },
      );
    }

    const user = await prisma.pengguna.create({
      data: {
        nama,
        email,
        kataSandiHash: hashPassword(password),
        noHp: noHp ?? null,
        kota: kota ?? null,
        peran: "PEMBELI",
      },
    });

    return NextResponse.json(
      { id: user.id, nama: user.nama, email: user.email, peran: user.peran },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json({ error: "Gagal mendaftar" }, { status: 500 });
  }
}

export async function GET(request) {
  // const { user, response } = requireRole(request, "SUPER_ADMIN");
  // if (response) return response;
  // Endpoint publik untuk kebutuhan development
  try {
    const data = await prisma.pengguna.findMany({
      omit: { kataSandiHash: true },
    });
    return NextResponse.json(
      data.length == 0 ? { message: "Data pengguna Kosong" } : data,
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Gagal mendapatkan data pengguna" },
      { status: 500 },
    );
  }
}
