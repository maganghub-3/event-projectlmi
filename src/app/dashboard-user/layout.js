import { Suspense } from "react";
import BuyerDashboardShell from "./buyer-dashboard-shell";
import { BRAND } from "@/constants/brand";
import DashboardLoading from "@/components/layout/dashboard-loading";

export const metadata = {
  title: `Akun Pembeli - ${BRAND.name}`,
  description: "Kelola tiket, pesanan, dan profil akun pembeli.",
};

export default function BuyerDashboardLayout({ children }) {
  return <Suspense fallback={<DashboardLoading label="Memuat akun pembeli..." />}>
    <BuyerDashboardShell>{children}</BuyerDashboardShell>
  </Suspense>;
}
