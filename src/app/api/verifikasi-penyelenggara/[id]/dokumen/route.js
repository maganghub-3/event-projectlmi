import { readFile } from "fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authMiddleware";
import { contentTypeForUpload, resolveUpload } from "@/lib/upload";
import { badRequest, parseId } from "@/lib/verifikasi/helpers";

export async function GET(request, context) {
  const { response } = requireRole(request, "SUPER_ADMIN");
  if (response) return response;

  const id = parseId((await context.params).id);
  if (!id) return badRequest("ID verifikasi tidak valid");

  const jenis = request.nextUrl.searchParams.get("jenis");
  if (!["ktp", "legal", "npwp"].includes(jenis)) {
    return badRequest("jenis harus ktp atau legal atau npwp");
  }

  try {
    const verifikasi = await prisma.verifikasiPenyelenggara.findUnique({
      where: { id },
      select: { ktpPath: true, dokumenLegalPath: true, npwpPath: true },
    });
    if (!verifikasi) {
      return NextResponse.json(
        { error: "Data verifikasi tidak ditemukan" },
        { status: 404 },
      );
    }

    const filename =
      jenis === "ktp"
        ? verifikasi.ktpPath
        : jenis === "legal"
          ? verifikasi.dokumenLegalPath
          : verifikasi.npwpPath;
    const fullPath = resolveUpload(filename);
    if (!fullPath) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan" },
        { status: 404 },
      );
    }

    const file = await readFile(fullPath);
    const contentType = contentTypeForUpload(fullPath);
    const extension = fullPath.slice(fullPath.lastIndexOf("."));

    return new Response(new Uint8Array(file), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(file.length),
        "Content-Disposition": `inline; filename="${jenis}${extension}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err?.code === "ENOENT") {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan" },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { error: "Gagal mengambil dokumen" },
      { status: 500 },
    );
  }
}
