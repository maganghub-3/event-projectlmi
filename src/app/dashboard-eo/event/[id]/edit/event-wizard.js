"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useRequireRole } from "@/lib/useRequireRole";
import notify from "@/lib/sweetalert";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import BrandedLoader from "@/components/layout/branded-loader";
import WizardShell from "@/components/events/wizard-shell";
import StepBasicInfo from "@/components/events/step-basic-info";
import StepSchedule from "@/components/events/step-schedule";
import StepTickets from "@/components/events/step-tickets";
import StepPolicies from "@/components/events/step-policies";
import StepPublish from "./step-publish";
import {
  getOrganizationServerSnapshot,
  getOrganizationSnapshot,
  subscribeProfiles,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";
import {
  getEventDraftServerSnapshot,
  getEventDraftSnapshot,
  hydrateRemoteEventDraft,
  listEventsServerSnapshot,
  listEventsSnapshot,
  patchEvent,
  publishEvent,
  subscribeEvents,
  syncPublishedEvent,
  validateStep,
} from "@/app/dashboard-eo/_data/event-wizard-store";
import {
  extractNumericRemoteEventId,
  getEoEventWorkspaceData,
} from "@/features/events/eo-api";
import { isEventEnded } from "@/features/events/api";
import { useClientNow } from "@/lib/use-client-now";
import { formatDateTimeId, getWizardProgress } from "@/lib/schemas/event-wizard";

// Sementara dinonaktifkan agar EO bisa langsung melompat/melewati langkah
// tanpa harus mengisi berurutan. Ubah ke `true` untuk mengaktifkan kembali
// penguncian & validasi per tahapan.
const ENFORCE_STEP_LOCK = false;

const nowLabel = () =>
  new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

const FIELD_LABELS = {
  title: "Judul acara",
  slug: "Slug",
  categoryId: "Kategori",
  subCategoryId: "Sub-kategori",
  format: "Format acara",
  posterData: "Poster",
  posterUrl: "Poster",
  description: "Deskripsi",
  benefits: "Yang kamu dapatkan",
  terms: "Syarat & Ketentuan",
  tags: "Tag",
  ageLimit: "Batas usia",
  startAt: "Waktu mulai",
  endAt: "Waktu selesai",
  timezone: "Zona waktu",
  venueName: "Venue",
  address: "Alamat",
  city: "Kota",
  mapUrl: "Tautan peta",
  onlineUrl: "Tautan acara",
  capacity: "Kapasitas",
  tickets: "Tiket",
  addons: "Merchandise & Add-On",
  feePayer: "Penanggung biaya layanan",
  refundPolicy: "Kebijakan refund",
  buyerFields: "Data pembeli",
  contactRole: "Jabatan tampil",
  contactPersonName: "Nama orang kontak",
  enableWhatsappContact: "Saluran WhatsApp",
  contactWhatsapp: "Nomor WhatsApp acara",
  enableEmailContact: "Saluran Email organisasi",
  contactName: "Kontak panitia",
  contactEmail: "Email organisasi",
  publicContactConsent: "Persetujuan kontak publik",
  faq: "FAQ",
  agreedToTerms: "Persetujuan",
};

export default function EventWizard({ eventId, initialStep = 1 }) {
  const router = useRouter();
  const { user, loading } = useRequireRole("organizer");
  const nowMs = useClientNow();
  const step = Math.min(5, Math.max(1, Number(initialStep) || 1));
  const [draft, setDraft] = useState(null);
  const [saveState, setSaveState] = useState("idle");
  const [savedAt, setSavedAt] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [hydratedKey, setHydratedKey] = useState("");
  const editedRef = useRef(new Set());

  const addEditedLabels = (patch, explicit) => {
    const labels = explicit
      ? [explicit]
      : Object.keys(patch)
          .map((key) => FIELD_LABELS[key])
          .filter(Boolean);
    labels.forEach((label) => editedRef.current.add(label));
  };

  const takeEditedLabels = () => {
    const labels = [...editedRef.current];
    editedRef.current.clear();
    return labels;
  };

  const event = useSyncExternalStore(
    subscribeEvents,
    () => getEventDraftSnapshot(eventId),
    getEventDraftServerSnapshot
  );
  const allEvents = useSyncExternalStore(
    subscribeEvents,
    () => listEventsSnapshot(user?.penyelenggaraId),
    listEventsServerSnapshot
  );
  const profile = useSyncExternalStore(
    subscribeProfiles,
    () => getOrganizationSnapshot(user?.penyelenggaraId),
    () => getOrganizationServerSnapshot(user?.penyelenggaraId)
  );

  const remoteNumericId = extractNumericRemoteEventId(eventId);
  const needsRemoteHydration = Boolean(
    !loading && !event && user?.penyelenggaraId && remoteNumericId
  );
  const remoteTargetKey = needsRemoteHydration
    ? `${user.penyelenggaraId}:${eventId}`
    : "";

  useEffect(() => {
    if (!remoteTargetKey) return undefined;
    let active = true;
    getEoEventWorkspaceData(eventId)
      .then((remoteData) => {
        if (!active) return;
        if (remoteData) {
          const hydrated = hydrateRemoteEventDraft(
            remoteData,
            user?.penyelenggaraId
          );
          if (hydrated && hydrated.id !== eventId) {
            router.replace(
              `/dashboard-eo/event/${hydrated.id}/edit?step=${step}`
            );
          }
        }
        setHydratedKey(remoteTargetKey);
      })
      .catch(() => {
        if (active) setHydratedKey(remoteTargetKey);
      });
    return () => {
      active = false;
    };
  }, [eventId, remoteTargetKey, router, step, user?.penyelenggaraId]);

  const hydratingRemote = Boolean(
    remoteTargetKey && hydratedKey !== remoteTargetKey
  );

  const form = draft ?? event;
  const progress = getWizardProgress(form);
  const maxUnlocked = ENFORCE_STEP_LOCK ? progress.firstIncomplete : 5;

  // Peringatan saat menutup tab dengan perubahan yang belum tersimpan.
  useEffect(() => {
    if (!draft) return undefined;
    const warn = (browserEvent) => {
      browserEvent.preventDefault();
      browserEvent.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);

  // Akses langsung ke ?step= yang belum terbuka diarahkan ke langkah pertama
  // yang belum selesai (hanya aktif saat ENFORCE_STEP_LOCK = true).
  useEffect(() => {
    if (!ENFORCE_STEP_LOCK || loading || !event || step <= maxUnlocked) return;
    router.replace(`/dashboard-eo/event/${eventId}/edit?step=${maxUnlocked}`);
  }, [event, eventId, loading, maxUnlocked, router, step]);

  const handleChange = (patchOrUpdater, explicitLabel) => {
    setDraft((prev) => {
      const base = prev ?? event;
      const patch =
        typeof patchOrUpdater === "function" ? patchOrUpdater(base) : patchOrUpdater;
      addEditedLabels(patch, explicitLabel);
      return { ...base, ...patch };
    });
    setSaveState("unsaved");
  };

  const clearError = (field) =>
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key === field || key.startsWith(`${field}.`)) delete next[key];
      });
      return next;
    });

  const flushSave = () => {
    if (!draft || !event) return true;
    const updated = patchEvent(event.id, draft);
    if (!updated) {
      setSaveState("error");
      notify.error("Gagal menyimpan. Periksa koneksi dan coba lagi.");
      return false;
    }
    setDraft(null);
    setSaveState("saved");
    setSavedAt(nowLabel());
    return true;
  };

  const goToStep = (nextStep, { validate = false } = {}) => {
    const safe = Math.min(5, Math.max(1, Number(nextStep) || 1));
    if (validate && form) {
      const issues = validateStep(form, step);
      if (issues.length) {
        const nextErrors = {};
        issues.forEach((issue) => {
          nextErrors[issue.field] = issue.message;
        });
        setErrors(nextErrors);
        return;
      }
    }
    if (safe > maxUnlocked) return;
    // Perubahan belum disimpan sengaja dibawa pindah langkah; pengguna yang
    // menentukan kapan menyimpan lewat tombol Simpan.
    setErrors({});
    router.replace(`/dashboard-eo/event/${eventId}/edit?step=${safe}`);
  };

  const handleSaveDraft = async () => {
    if (busy) return;
    if (!form) {
      setSaveState("error");
      return;
    }
    setBusy(true);
    setSaveState("saving");
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!flushSave()) {
      setBusy(false);
      return;
    }
    setSaveState("saved");
    setSavedAt(nowLabel());

    const isPublished = event?.status === "PUBLISHED";
    let syncedResult = null;
    if (isPublished) {
      syncedResult = await syncPublishedEvent(eventId, profile);
      if (!syncedResult) {
        setSaveState("error");
        notify.error("Gagal menyimpan. Periksa koneksi dan coba lagi.");
        setBusy(false);
        return;
      }
    }
    const labels = takeEditedLabels();
    const suffix = labels.length ? `: ${labels.join(", ")}` : "";
    if (syncedResult?.posterWarning) {
      notify.warning(syncedResult.posterWarning);
    } else {
      notify.toast(
        `${isPublished ? "Perubahan tersimpan dan tampil di halaman publik" : "Draft tersimpan"}${suffix}.`
      );
    }
    setBusy(false);
  };

  const handlePublish = async () => {
    if (busy) return;
    const isReview = Boolean(profile?.moderationEnabled);
    const agreed = await notify.confirm({
      title: isReview ? "Ajukan acara untuk ditinjau?" : "Publikasikan acara?",
      text: isReview
        ? `Acara "${form.title}" akan dikirim ke admin. Tampilan publik belum aktif sampai disetujui.`
        : `Acara "${form.title}" akan tampil di halaman publik dan penjualan tiketnya dibuka.`,
      confirmText: isReview ? "Ya, ajukan" : "Ya, publikasikan",
      cancelText: "Batal",
      danger: true,
    });
    if (!agreed) return;
    setBusy(true);
    setSaveState("saving");
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (!flushSave()) {
      setBusy(false);
      return;
    }
    const result = await publishEvent(eventId, { user, profile });
    if (!result.ok) {
      const nextErrors = {};
      (result.errors || []).forEach((issue) => {
        nextErrors[issue.field] = issue.message;
      });
      setErrors(nextErrors);
      setSaveState("error");
      setBusy(false);
      return;
    }
    setSaveState("saved");
    setSavedAt(nowLabel());
    if (result.posterWarning) {
      notify.warning(result.posterWarning);
    } else {
      notify.toast(
        result.status === "PENDING_REVIEW"
          ? `Acara "${form.title}" diajukan untuk ditinjau.`
          : `Acara "${form.title}" dipublikasikan.`
      );
    }
    router.push("/dashboard-eo/events");
  };

  if (loading || hydratingRemote) {
    return (
      <BrandedLoader
        mode="inline"
        label={
          hydratingRemote
            ? "Memuat data acara dari server..."
            : "Memuat wizard acara..."
        }
      />
    );
  }

  if (!event) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <Icon name="ticket" className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-slate-900">Draft tidak ditemukan</h2>
        <p className="mt-1 text-sm text-slate-500">
          Acara ini tidak tersedia atau bukan milik akun Anda.
        </p>
        <Button href="/dashboard-eo/events" variant="primary" rounded="xl" className="mt-5">
          Kembali ke Acara Saya
        </Button>
      </div>
    );
  }

  if (event.penyelenggaraId !== user?.penyelenggaraId) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-10 text-center">
        <h2 className="text-xl font-extrabold text-rose-800">Akses ditolak</h2>
        <p className="mt-1 text-sm text-rose-700">
          Anda hanya dapat mengedit acara milik organisasi Anda.
        </p>
        <Button href="/dashboard-eo/events" variant="outline" rounded="xl" className="mt-5">
          Kembali ke Acara Saya
        </Button>
      </div>
    );
  }

  const isEndedEvent = Boolean(
    event.status === "ENDED" ||
      event.status === "selesai" ||
      (["PUBLISHED", "PUBLISH", "aktif"].includes(event.status) &&
        isEventEnded(event, nowMs))
  );

  if (isEndedEvent) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <Icon name="calendar" className="h-7 w-7" />
        </div>
        <span className="mt-4 inline-flex rounded-full bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-600">
          Acara Telah Selesai
        </span>
        <h2 className="mt-3 text-xl font-extrabold text-slate-900">
          Acara tidak dapat diubah lagi
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Detail acara <strong className="text-slate-700">{event.title}</strong> dikunci
          setelah jadwal selesai agar riwayat transaksi dan e-ticket peserta tetap konsisten.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button
            href={`/dashboard-eo/event/${eventId}/laporan`}
            variant="primary"
            rounded="xl"
          >
            Lihat Laporan Acara
          </Button>
          <Button href="/dashboard-eo/events" variant="outline" rounded="xl">
            Kembali ke Acara Saya
          </Button>
        </div>
      </div>
    );
  }

  const saveLabel =
    event?.status === "PUBLISHED" ? "Simpan perubahan" : "Simpan draft";
  const stepProps = {
    form,
    onChange: handleChange,
    errors,
    onClearError: clearError,
  };

  return (
    <WizardShell
      step={step}
      completedSteps={progress}
      maxUnlocked={maxUnlocked}
      onStepChange={(target) => goToStep(target)}
      title={form.title || "Acara baru tanpa judul"}
      saveState={saveState}
      savedAt={savedAt}
      onSaveDraft={handleSaveDraft}
      saveLabel={saveLabel}
      saveLoading={busy}
      onNext={() => goToStep(step + 1, { validate: ENFORCE_STEP_LOCK })}
      onPreview={() => notify.info("Pratinjau publik ditampilkan pada langkah ini.")}
    >
      <div className="space-y-6">
        <section className="rounded-2xl border border-brand-200 bg-brand-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-brand-700">Draft acara</p>
            <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
              {event.status}
            </span>
          </div>
          <div className="mt-2 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
            <p>
              <span className="font-semibold text-slate-500">Slug:</span> {form.slug || "-"}
            </p>
            <p>
              <span className="font-semibold text-slate-500">Zona:</span> {form.timezone}
            </p>
            <p>
              <span className="font-semibold text-slate-500">Dibuat:</span>{" "}
              {formatDateTimeId(event.createdAt, form.timezone)}
            </p>
            <p>
              <span className="font-semibold text-slate-500">Diubah:</span>{" "}
              {formatDateTimeId(event.updatedAt, form.timezone)}
            </p>
          </div>
        </section>

        {step === 1 && (
          <StepBasicInfo
            {...stepProps}
            onPosterError={(message) =>
              setErrors((prev) => ({ ...prev, posterData: message }))
            }
            takenSlugs={allEvents.map((item) => item.slug).filter(Boolean)}
          />
        )}
        {step === 2 && <StepSchedule {...stepProps} />}
        {step === 3 && <StepTickets {...stepProps} />}
        {step === 4 && <StepPolicies {...stepProps} profile={profile} />}

        {step === 5 && (
          <StepPublish
            form={form}
            profile={profile}
            user={user}
            errors={errors}
            onChange={handleChange}
            onSaveDraft={handleSaveDraft}
            saveLabel={saveLabel}
            saveLoading={busy}
            onPublish={handlePublish}
            publishLoading={busy}
            onJump={goToStep}
          />
        )}
      </div>
    </WizardShell>
  );
}
