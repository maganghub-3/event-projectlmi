import { Suspense } from "react";
import DashboardView from "../dashboard-view";
import { normalizeProfileTab } from "@/lib/organizer-profile-config";

export default async function ProfilPage({ searchParams }) {
  const resolved = (await searchParams) || {};
  const tab = normalizeProfileTab(Array.isArray(resolved.tab) ? resolved.tab[0] : resolved.tab);
  return (
    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Memuat profil organisasi…</div>}>
      <DashboardView section="profil" initialTab={tab} />
    </Suspense>
  );
}
