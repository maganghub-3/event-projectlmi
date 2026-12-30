import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/authMiddleware";
import { MidtransSnapGateway } from "@/lib/payment/midtrans";
import { validateStatusTransition } from "@/lib/pesanan/status";
import { applyPromoCompensation } from "@/lib/pesanan/status-service";
import {
  issueTicketsForPesanan,
  sendTicketEmailForPesanan,
} from "@/lib/tiket/issuance";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const STATUS_PEMBAYARAN = {
  MENUNGGU: "MENUNGGU",
  DIBAYAR: "BERHASIL",
  DIBATALKAN: "GAGAL",
  KEDALUWARSA: "KEDALUWARSA",
};

function getOptionalUser(request, roles) {
  const user = getAuthUser(request);
  if (!user) return { user: null, response: null };
  if (!roles.includes(user.peran)) {
    return {
      user: null,
      response: NextResponse.json({ error: "Akses ditolak" }, { status: 403 }),
    };
  }
  return { user, response: null };
}

async function findAuthorizedPesanan(user, pesananId, nomorPesanan) {
  const pesanan = await prisma.pesanan.findUnique({
    where: { id: pesananId },
    include: {
      event: { select: { penyelenggaraId: true } },
      pembayaran: { orderBy: { id: "desc" }, take: 1 },
    },
  });
  if (!pesanan) return { status: 404, error: "Pesanan tidak ditemukan" };

  if (!user) {
    if (!nomorPesanan || pesanan.nomorPesanan !== nomorPesanan) {
      return { status: 401, error: "Sesi pembeli diperlukan" };
    }
    return { pesanan };
  }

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

async function syncPesananFromMidtransStatus(pesanan, statusResult) {
  const target = statusResult?.status;
  if (!target) return { synced: false, status: pesanan.status };

  const gross = Number(statusResult?.raw?.gross_amount);
  if (
    Number.isFinite(gross) &&
    Math.round(gross) !== Math.round(Number(pesanan.total))
  ) {
    return { synced: false, status: pesanan.status, error: "Nominal tidak sesuai" };
  }

  const statusPembayaran = STATUS_PEMBAYARAN[target] ?? "MENUNGGU";
  const referensi = statusResult?.transactionId ?? undefined;

  if (pesanan.status === target) {
    let issuedCount = 0;
    await prisma.$transaction(async (tx) => {
      await tx.pembayaran.updateMany({
        where: { pesananId: pesanan.id },
        data: {
          status: statusPembayaran,
          referensiGateway: referensi,
          ...(target === "DIBAYAR" ? { dibayarPada: new Date() } : {}),
        },
      });
      if (target === "DIBAYAR") {
        issuedCount = await issueTicketsForPesanan(tx, pesanan.id);
      }
    });
    if (
      target === "DIBAYAR" &&
      (issuedCount > 0 ||
        (pesanan.akunDibuatOtomatis && !pesanan.kredensialTerkirimPada))
    ) {
      try {
        await sendTicketEmailForPesanan(prisma, pesanan.id);
      } catch (emailErr) {
        console.error("[ticket-email] gagal kirim email tiket:", emailErr);
      }
    }
    return { synced: true, status: target };
  }

  const transitionError = validateStatusTransition(pesanan.status, target);
  if (transitionError) {
    return { synced: false, status: pesanan.status, ignored: transitionError };
  }

  let issuedCount = 0;
  await prisma.$transaction(async (tx) => {
    const changed = await tx.pesanan.updateMany({
      where: { id: pesanan.id, status: pesanan.status },
      data: { status: target },
    });
    if (changed.count === 0) return;

    await tx.pembayaran.updateMany({
      where: { pesananId: pesanan.id },
      data: {
        status: statusPembayaran,
        referensiGateway: referensi,
        ...(target === "DIBAYAR" ? { dibayarPada: new Date() } : {}),
      },
    });

    await applyPromoCompensation(tx, pesanan.kodePromoId, pesanan.status, target);
    if (target === "DIBAYAR") {
      issuedCount = await issueTicketsForPesanan(tx, pesanan.id);
    }
  });

  if (
    target === "DIBAYAR" &&
    (issuedCount > 0 ||
      (pesanan.akunDibuatOtomatis && !pesanan.kredensialTerkirimPada))
  ) {
    try {
      await sendTicketEmailForPesanan(prisma, pesanan.id);
    } catch (emailErr) {
      console.error("[ticket-email] gagal kirim email tiket:", emailErr);
    }
  }

  return { synced: true, status: target };
}

// GET /api/payment/midtrans?pesananId=123
// Mengambil status transaksi terkini langsung dari Midtrans lalu menyinkronkan DB.
export async function GET(request) {
  const { user, response } = getOptionalUser(request, [
    "PEMBELI",
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const pesananId = parseId(request.nextUrl.searchParams.get("pesananId"));
  if (!pesananId) return badRequest("pesananId tidak valid");
  const nomorPesanan = request.nextUrl.searchParams.get("nomorPesanan");

  const found = await findAuthorizedPesanan(user, pesananId, nomorPesanan);
  if (found.error) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

  try {
    const gateway = new MidtransSnapGateway();
    const status = await gateway.getTransactionStatus(
      found.pesanan.nomorPesanan,
    );
    const sync = await syncPesananFromMidtransStatus(found.pesanan, status);
    return NextResponse.json({
      ...status,
      status: sync.status || status.status,
      synced: !!sync.synced,
      ...(sync.error ? { syncError: sync.error } : {}),
      ...(sync.ignored ? { syncIgnored: sync.ignored } : {}),
    });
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
  const { user, response } = getOptionalUser(request, [
    "PEMBELI",
    "ADMIN_EVENT",
    "SUPER_ADMIN",
  ]);
  if (response) return response;

  const body = await request.json().catch(() => null);
  const pesananId = parseId(body?.pesananId);
  if (!pesananId) return badRequest("pesananId tidak valid");
  const nomorPesanan =
    typeof body?.nomorPesanan === "string" ? body.nomorPesanan : null;

  const found = await findAuthorizedPesanan(user, pesananId, nomorPesanan);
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
