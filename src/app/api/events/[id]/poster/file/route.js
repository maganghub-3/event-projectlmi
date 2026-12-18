import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { POSTER_UPLOAD_DIR, contentTypeForUpload, resolveUpload } from "@/lib/upload";

export async function GET(request) {
  const name = request.nextUrl.searchParams.get("name");
  const fullPath = resolveUpload(name, POSTER_UPLOAD_DIR);
  if (!fullPath) {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }

  try {
    const file = await readFile(fullPath);
    return new NextResponse(file, {
      headers: {
        "Content-Type": contentTypeForUpload(name),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }
}
