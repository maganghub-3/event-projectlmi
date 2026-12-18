import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import {
  POSTER_UPLOAD_DIR,
  UploadError,
  deleteUpload,
  savePosterEvent,
} from "@/lib/upload";

function badRequest(error) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request, context) {
  const { user, response } = requireRole(request, "ADMIN_EVENT");
  if (response) return response;

  const eventId = Number((await context.params).id);
  if (!Number.isInteger(eventId) || eventId <= 0) {
    return badRequest("ID event tidak valid");
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest("Body harus berupa multipart/form-data berisi file poster");
  }

  try {
    const pengguna = await prisma.pengguna.findUnique({
      where: { id: user.id },
      select: { penyelenggaraId: true },
    });
    if (!pengguna?.penyelenggaraId) {
      return badRequest("Akun admin belum terhubung ke penyelenggara");
    }

    const existing = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, penyelenggaraId: true, status: true, poster: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Event tidak ditemukan" }, { status: 404 });
    }
    if (existing.penyelenggaraId !== pengguna.penyelenggaraId) {
      return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
    }
    if (existing.status === "DIHAPUS") {
      return badRequest("Event yang sudah dihapus tidak dapat diubah");
    }

    const filename = await savePosterEvent(formData.get("poster"));
    const posterUrl = `/api/events/${eventId}/poster/file?name=${encodeURIComponent(filename)}`;

    const event = await prisma.event.update({
      where: { id: eventId },
      data: { poster: posterUrl },
      select: { id: true, poster: true },
    });

    // hapus file lama jika sebelumnya file poster yang disimpan di storage ini
    if (typeof existing.poster === "string" && existing.poster.includes("/poster/file?name=")) {
      try {
        const oldName = new URL(existing.poster, "http://localhost").searchParams.get("name");
        if (oldName && oldName !== filename) {
          await deleteUpload(oldName, POSTER_UPLOAD_DIR);
        }
      } catch {
        /* abaikan jika URL lama tidak valid */
      }
    }

    return NextResponse.json({ message: "Poster berhasil diunggah", poster: event.poster, eventId: event.id });
  } catch (err) {
    if (err instanceof UploadError) return badRequest(err.message);
    return NextResponse.json({ error: "Gagal mengunggah poster" }, { status: 500 });
  }
}
