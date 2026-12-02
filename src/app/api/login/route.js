import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "../../../lib/prisma";
import { verifyPassword, signToken } from "../../../lib/auth";

export async function POST(request) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { error: "Layanan akun belum tersambung. Coba lagi nanti." },
        { status: 503 },
      );
    }

    const body = await request.json();
    const { email, password } = body ?? {};

    if (!email || !password) {
      return NextResponse.json(
        { error: "email dan password wajib diisi" },
        { status: 400 },
      );
    }

    const user = await prisma.pengguna.findUnique({ where: { email: String(email).trim().toLowerCase() } });
    if (!user || !verifyPassword(password, user.kataSandiHash)) {
      return NextResponse.json(
        { error: "Kredensial tidak valid" },
        { status: 401 },
      );
    }

    if (user.status !== "AKTIF") {
      return NextResponse.json({ error: "Akun tidak aktif" }, { status: 403 });
    }

    const tokenId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const userAgent = request.headers.get("user-agent") || "Perangkat tidak diketahui";
    const deviceName = userAgent.slice(0, 200) || "Perangkat ini";
    await prisma.sesiPengguna.create({
      data: {
        penggunaId: user.id,
        tokenId,
        namaPerangkat: deviceName,
        userAgent: userAgent.slice(0, 500),
        kedaluwarsaPada: expiresAt,
      },
    });

    const token = signToken({
      id: user.id,
      email: user.email,
      peran: user.peran,
      ver: user.versiSesi,
      sid: tokenId,
    });

    const res = NextResponse.json({
      id: user.id,
      nama: user.nama,
      email: user.email,
      peran: user.peran,
      penyelenggaraId: user.penyelenggaraId,
      token,
    });
    res.cookies.set("token", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60, //7 hari
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (err) {
    console.error("[api/login] gagal memproses login", {
      name: err?.name,
      code: err?.code,
    });
    return NextResponse.json(
      { error: "Login belum dapat diproses. Coba lagi nanti." },
      { status: 500 },
    );
  }
}
