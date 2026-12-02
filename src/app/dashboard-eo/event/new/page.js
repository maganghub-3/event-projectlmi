"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import DashboardLoading from "@/components/layout/dashboard-loading";
import { useRequireRole } from "@/lib/useRequireRole";
import { createEventDraft } from "../../_data/event-wizard-store";

// Membuat draft kosong lalu membuka langkah 1. Draft langsung tersimpan di
// localStorage sehingga aman jika tab ditutup.
export default function NewEventPage() {
  const router = useRouter();
  const { user, loading } = useRequireRole("organizer");
  const started = useRef(false);

  useEffect(() => {
    if (loading || started.current) return;
    started.current = true;
    const draft = createEventDraft(user?.penyelenggaraId);
    router.replace(`/dashboard-eo/event/${draft.id}/edit?step=1`);
  }, [loading, router, user?.penyelenggaraId]);

  return <DashboardLoading label="Menyiapkan draft acara..." />;
}
