import { getAuthUser } from "@/lib/authMiddleware";

export async function getBuyerFromRequest(request) {
  const user = await getAuthUser(request);
  if (!user || user.peran !== "PEMBELI") return null;
  return { id: user.id, email: user.email, name: user.nama, sessionId: user.sid };
}
