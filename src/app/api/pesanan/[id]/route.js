// Endpoint detail pesanan dan pembaruan status pesanan.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/authMiddleware";
import { CheckoutError } from "@/lib/pesanan/errors";
import { STATUS_PESANAN, validateStatusTransition } from "@/lib/pesanan/status";
import { applyPromoCompensation } from "@/lib/pesanan/status-service";
import {
  issueTicketsForPesanan,
  sendTicketEmailForPesanan,
  sendPendingCredentialEmailForPesanan,
} from "@/lib/tiket/issuance";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const includeDetail = {
  event: {
    select: {
      id: true,
      nama: true,
      lokasi: true,
      mulaiPada: true,
      penyelenggaraId: true,
    },
  },
  pengguna: { select: { id: true, nama: true, email: true } },
  item: {
    include: {
      kategoriTiket: { select: { id: true, nama: true, harga: true } },
      paketBundling: {
        select: { id: true, nama: true, jumlah: true, harga: true },
      },
      tiket: true,
    },
  },
  pembayaran: true,
};

// GET /api/pesanan/[id]: detail pesanan (PEMBELI own, ADMIN_EVENT own event, SUPER_ADMIN all).
export async function GET(request, context) {
  const user = getAuthUser(request);
  if (
    user &&
    !["PEMBELI", "ADMIN_EVENT", "SUPER_ADMIN"].includes(user.peran)
  ) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID pesanan tidak valid");
  const nomorPesanan = request.nextUrl.searchParams.get("nomorPesanan");

  try {
    const pesanan = await prisma.pesanan.findUnique({
      where: { id },
      include: includeDetail,
    });
    if (!pesanan) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan" },
        { status: 404 },
      );
    }

    if (!user) {
      if (!nomorPesanan || pesanan.nomorPesanan !== nomorPesanan) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    } else if (user.peran === "PEMBELI") {
      if (pesanan.penggunaId !== user.id) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    } else if (user.peran === "ADMIN_EVENT") {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      if (pesanan.event.penyelenggaraId !== pengguna.penyelenggaraId) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    }

    return NextResponse.json(pesanan);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal mengambil pesanan" },
      { status: 500 },
    );
  }
}

// PATCH /api/pesanan/[id]: ADMIN_EVENT status workflow; PEMBELI cancel own MENUNGGU.
export async function PATCH(request, context) {
  const user = getAuthUser(request);
  if (user && !["PEMBELI", "ADMIN_EVENT"].includes(user.peran)) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID pesanan tidak valid");

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Body tidak valid");
  if (typeof body.status !== "string" || !STATUS_PESANAN.includes(body.status)) {
    return badRequest(
      `status harus salah satu dari ${STATUS_PESANAN.join(", ")}`,
    );
  }

  try {
    const existing = await prisma.pesanan.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        kodePromoId: true,
        penggunaId: true,
        nomorPesanan: true,
        event: { select: { penyelenggaraId: true } },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan" },
        { status: 404 },
      );
    }

    if (!user) {
      if (
        typeof body.nomorPesanan !== "string" ||
        existing.nomorPesanan !== body.nomorPesanan
      ) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
      if (body.status !== "DIBATALKAN") {
        return badRequest("Pembeli hanya dapat membatalkan pesanan");
      }
      if (existing.status !== "MENUNGGU") {
        return badRequest("Hanya pesanan MENUNGGU yang dapat dibatalkan pembeli");
      }
    } else if (user.peran === "PEMBELI") {
      if (existing.penggunaId !== user.id) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
      if (body.status !== "DIBATALKAN") {
        return badRequest("Pembeli hanya dapat membatalkan pesanan");
      }
      if (existing.status !== "MENUNGGU") {
        return badRequest("Hanya pesanan MENUNGGU yang dapat dibatalkan pembeli");
      }
    } else {
      const pengguna = await prisma.pengguna.findUnique({
        where: { id: user.id },
        select: { penyelenggaraId: true },
      });
      if (!pengguna?.penyelenggaraId) {
        return badRequest("Akun admin belum terhubung ke penyelenggara");
      }
      if (existing.event.penyelenggaraId !== pengguna.penyelenggaraId) {
        return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
      }
    }

    const transitionError = validateStatusTransition(existing.status, body.status);
    if (transitionError) return badRequest(transitionError);

    let issuedCount = 0;
    const pesanan = await prisma.$transaction(async (tx) => {
      const updated = await tx.pesanan.update({
        where: { id },
        data: { status: body.status },
      });

      if (body.status === "DIBATALKAN" || body.status === "KEDALUWARSA") {
        await tx.pembayaran.updateMany({
          where: { pesananId: id, status: "MENUNGGU" },
          data: { status: body.status === "DIBATALKAN" ? "GAGAL" : "KEDALUWARSA" },
        });
      }
      if (body.status === "DIBAYAR") {
        await tx.pembayaran.updateMany({
          where: { pesananId: id, status: "MENUNGGU" },
          data: { status: "BERHASIL", dibayarPada: new Date() },
        });
      }

      await applyPromoCompensation(tx, existing.kodePromoId, existing.status, body.status);

      if (body.status === "DIBAYAR") {
        issuedCount = await issueTicketsForPesanan(tx, id);
      }

      return updated;
    });

    if (body.status === "DIBAYAR" && issuedCount > 0) {
      try {
        await sendTicketEmailForPesanan(prisma, id);
      } catch (emailErr) {
        console.error("[ticket-email] gagal kirim email tiket:", emailErr);
      }
    }

    if (body.status === "DIBATALKAN" || body.status === "KEDALUWARSA") {
      try {
        await sendPendingCredentialEmailForPesanan(prisma, id);
      } catch (emailErr) {
        console.error("[ticket-email] gagal kirim email akun pembeli:", emailErr);
      }
    }

    return NextResponse.json(pesanan);
  } catch (err) {
    if (err instanceof CheckoutError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Gagal memperbarui status pesanan" },
      { status: 500 },
    );
  }
}

export const PUT = PATCH;
