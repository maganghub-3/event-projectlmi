import { Suspense } from "react";
import EoApplicationsView, {
  EoApplicationsPageSkeleton,
} from "./pendaftaran/eo-applications-view";

export const metadata = {
  title: "Pengajuan EO - Super Admin LMI Event",
};

export default function AdminOrganizersIndexPage() {
  return (
    <Suspense fallback={<EoApplicationsPageSkeleton />}>
      <EoApplicationsView />
    </Suspense>
  );
}
