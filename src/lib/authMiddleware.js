import { NextResponse } from "next/server";
import { verifyToken } from "./auth";
import { prisma } from "./prisma";

export async function getAuthUser(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  const claims = verifyToken(token);
  if (!claims || !Number.isInteger(Number(claims.id))) return null;
  if (!claims.sid) return null;
  const session = await prisma.sesiPengguna.findFirst({
    where: {
      tokenId: claims.sid,
      penggunaId: Number(claims.id),
      dicabutPada: null,
      kedaluwarsaPada: { gt: new Date() },
      pengguna: { status: "AKTIF", versiSesi: Number(claims.ver || 0) },
    },
    select: {
      tokenId: true,
      terakhirAktifPada: true,
      pengguna: { select: { id: true, email: true, peran: true, penyelenggaraId: true, nama: true, versiSesi: true } },
    },
  });
  if (!session) return null;
  if (Date.now() - session.terakhirAktifPada.getTime() > 5 * 60 * 1000) {
    await prisma.sesiPengguna.update({ where: { tokenId: session.tokenId }, data: { terakhirAktifPada: new Date() } });
  }
  return { ...session.pengguna, sid: session.tokenId };
}

export async function requireAuth(request) {
  const user = await getAuthUser(request);
  if (!user) {
    return { user: null, response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { user, response: null };
}

export async function requireRole(request, roles) {
  const { user, response } = await requireAuth(request);
  if (response) return { user: null, response };
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(user.peran)) {
    return {
      user: null,
      response: NextResponse.json({ error: "Akses ditolak" }, { status: 403 }),
    };
  }
  return { user, response: null };
}
