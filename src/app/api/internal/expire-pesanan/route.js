import { NextResponse } from "next/server";
import { expireOverduePesanan } from "@/lib/pesanan/status-service";

export async function POST(request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") || "";
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await expireOverduePesanan();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Gagal memproses kedaluwarsa pesanan" },
      { status: 500 },
    );
  }
}
