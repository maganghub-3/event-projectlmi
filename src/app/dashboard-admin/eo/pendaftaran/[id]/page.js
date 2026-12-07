import { Suspense } from "react";
import EoApplicationReviewView from "./eo-application-review-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Tinjau Pengajuan EO - Super Admin LMI Event",
};

export default async function EoApplicationReviewPage({ params }) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="space-y-4" role="status" aria-live="polite">
          <span className="sr-only">Memuat halaman tinjauan pengajuan EO...</span>
          <Skeleton className="h-9 w-44 rounded-xl" />
          <Skeleton className="h-28 w-full rounded-3xl" />
          <Skeleton className="h-80 w-full rounded-3xl" />
        </div>
      }
    >
      <EoApplicationReviewView id={id} />
    </Suspense>
  );
}
