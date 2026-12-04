import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { MidtransSnapGateway } from "@/lib/payment/midtrans";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function findAuthorizedPesanan(user, pesananId) {
  const pesanan = await prisma.pesanan.findUnique({
    where: { id: pesananId },
    include: {
      event: { select: { penyelenggaraId: true } },
      pembayaran: { orderBy: { id: "desc" }, take: 1 },
    },
  });
  if (!pesanan) return { status: 404, error: "Pesanan tidak ditemukan" };

  if (user.peran === "PEMBELI") {
    if (pesanan.penggunaId !== user.id) {
      return { status: 403, error: "Akses ditolak" };
    }
    return { pesanan };
  }

  if (user.peran === "ADMIN_EVENT") {
    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
      select: { penyelenggaraId: true },
    });
    if (!pengguna?.penyelenggaraId) {
      return { status: 400, error: "Akun admin belum terhubung ke penyelenggara" };
    }
    if (pesanan.event.penyelenggaraId !== pengguna.penyelenggaraId) {
      return { status: 403, error: "Akses ditolak" };
    }
  }

  return { pesanan };
}

// GET /api/payment/midtrans?pesananId=123
// Mengambil status transaksi terkini langsung dari Midtrans.
export async function GET(request) {
  const { user, response } = requireRole(request, [
    "PEMBELI",
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const pesananId = parseId(request.nextUrl.searchParams.get("pesananId"));
  if (!pesananId) return badRequest("pesananId tidak valid");

  const found = await findAuthorizedPesanan(user, pesananId);
  if (found.error) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

  try {
    const gateway = new MidtransSnapGateway();
    const status = await gateway.getTransactionStatus(
      found.pesanan.nomorPesanan,
    );
    return NextResponse.json(status);
  } catch (err) {
    return NextResponse.json(
      { error: err.message || "Gagal mengambil status pembayaran" },
      { status: 502 },
    );
  }
}

// POST /api/payment/midtrans
// Body: { pesananId }
// Membuat transaksi Midtrans Snap untuk pesanan PEMBELI yang masih MENUNGGU
// dan mengembalikan token/redirectUrl yang dibutuhkan frontend.
export async function POST(request) {
  const { user, response } = requireRole(request, [
    "PEMBELI",
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const body = await request.json().catch(() => null);
  const pesananId = parseId(body?.pesananId);
  if (!pesananId) return badRequest("pesananId tidak valid");

  const found = await findAuthorizedPesanan(user, pesananId);
  if (found.error) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

  const pesanan = found.pesanan;
  if (pesanan.status !== "MENUNGGU") {
    return badRequest("Pembayaran hanya dapat dibuat untuk pesanan MENUNGGU");
  }
  if (pesanan.kedaluwarsaPada && new Date() > pesanan.kedaluwarsaPada) {
    return badRequest("Pesanan sudah kedaluwarsa");
  }

  const pembayaran = pesanan.pembayaran[0];
  if (!pembayaran) {
    return badRequest("Data pembayaran pesanan tidak ditemukan");
  }

  try {
    const gateway = new MidtransSnapGateway();
    const transaksi = await gateway.createTransaction({
      orderId: pesanan.nomorPesanan,
      amount: pesanan.total,
      method: pembayaran.metode,
      customer: {
        name: pesanan.namaPembeli,
        email: pesanan.emailPembeli,
        phone: pesanan.teleponPembeli,
      },
    });

    const pembayaranFinal = await prisma.pembayaran.update({
      where: { id: pembayaran.id },
      data: { referensiGateway: transaksi.reference },
    });

    return NextResponse.json({
      pembayaran: pembayaranFinal,
      payment: {
        provider: transaksi.provider,
        reference: transaksi.reference,
        redirectUrl: transaksi.redirectUrl,
        token: transaksi.token,
        expiresAt: transaksi.expiresAt,
        instructions: transaksi.instructions,
      },
    });
  } catch (err) {
    const status = err.status === 406 ? 409 : 502;
    return NextResponse.json(
      { error: err.message || "Gagal membuat transaksi pembayaran" },
      { status },
    );
  }
}
