import { NextResponse } from "next/server";
import { getAuthUser, requireRole } from "@/lib/authMiddleware";
import { validateCreatePesanan } from "@/lib/pesanan/validation";
import { createPesanan } from "@/lib/pesanan/service";
import { CheckoutError, PaymentGatewayError } from "@/lib/pesanan/errors";
import { prisma } from "@/lib/prisma";

// Helper untuk mengembalikan error validasi dengan status 400.
function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function GET(request) {
  const { user, response } = requireRole(request, [
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const where = {};

  // Admin Event hanya bisa melihat pesanan di event yang dikelolanya.
  //Token tidak menyimpan penyelenggaraId, jadi ambil dari database.
  if (user.peran === "ADMIN_EVENT") {
    try {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      where.event = { penyelenggaraId: pengguna.penyelenggaraId };
    } catch (err) {
      return NextResponse.json(
        { error: "Gagal mengambil data admin" },
        { status: 500 },
      );
    }
  }

  const page = Math.max(
    1,
    Number(request.nextUrl.searchParams.get("page") || 1),
  );
  const limit = Math.min(
    100,
    Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 20)),
  );
  const skip = (page - 1) * limit;

  try {
    const [total, data] = await prisma.$transaction([
      prisma.pesanan.count({ where }),
      prisma.pesanan.findMany({
        where,
        include: {
          event: { select: { id: true, nama: true, lokasi: true } },
          pengguna: { select: { id: true, nama: true, email: true } },
          item: {
            include: {
              kategoriTiket: { select: { id: true, nama: true, harga: true } },
              paketBundling: {
                select: { id: true, nama: true, jumlah: true, harga: true },
              },
            },
          },
          pembayaran: true,
        },
        skip,
        take: limit,
        orderBy: { dibuatPada: "desc" },
      }),
    ]);

    return NextResponse.json({
      data: data.length === 0 ? { message: "Data pesanan kosong" } : data,
      meta: { page, limit, total },
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil pesanan" },
      { status: 500 },
    );
  }
}

// Handler POST /api/pesanan: membuat pesanan baru untuk pembeli.
// Checkout boleh tanpa login (guest); akun pembeli di-resolve dari email.
export async function POST(request) {
  const authUser = getAuthUser(request);
  if (authUser && authUser.peran !== "PEMBELI") {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }
  const user = authUser || null;

  // Ambil body request; jika JSON tidak valid, body menjadi null.
  const body = await request.json().catch(() => null);

  // Validasi struktur input dan normalisasi item.
  const { data, error } = validateCreatePesanan(body);
  if (error) return badRequest(error);

  // Jalankan proses checkout (validasi domain, hitung harga,
  // simpan pesanan, lalu panggil payment gateway).
  try {
    const hasil = await createPesanan({ user, input: data });
    return NextResponse.json(hasil, { status: 201 });
  } catch (err) {
    // Error domain/bisnis sudah membawa status HTTP sendiri (400/404).
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    // Gateway gagal membuat transaksi; service sudah melakukan rollback.
    if (err instanceof PaymentGatewayError) {
      return NextResponse.json(
        { error: "Gagal membuat transaksi pembayaran", err },
        { status: 502 },
      );
    }
    // Error tak terduga (database, gateway tidak dikenal, dll).
    return NextResponse.json(
      { error: "Gagal membuat pesanan", err },
      { status: 500 },
    );
  }
}
