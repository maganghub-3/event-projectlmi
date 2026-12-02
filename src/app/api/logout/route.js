import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/authMiddleware";
import { prisma } from "@/lib/prisma";

export async function POST(request) {
  const { user, response } = await requireAuth(request);
  if (response) return response;
  await prisma.sesiPengguna.updateMany({
    where: { tokenId: user.sid, penggunaId: user.id, dicabutPada: null },
    data: { dicabutPada: new Date() },
  });
  return NextResponse.json({ message: "Sesi perangkat ini telah dihentikan." });
}
