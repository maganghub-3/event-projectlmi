import { Suspense } from "react";
import EoApplicationsView, {
  EoApplicationsPageSkeleton,
} from "./eo-applications-view";

export const metadata = {
  title: "Pengajuan EO - Super Admin LMI Event",
};

export default function AdminEoPendaftaranPage() {
  return (
    <Suspense fallback={<EoApplicationsPageSkeleton />}>
      <EoApplicationsView />
    </Suspense>
  );
}
