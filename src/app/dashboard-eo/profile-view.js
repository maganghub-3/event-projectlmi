"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Eye, EyeOff, KeyRound, ShieldAlert, ShieldCheck } from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  getSession,
  getSessionSnapshot,
  saveSession,
  saveUserAvatar,
  subscribeSession,
} from "@/lib/session";
import { organizerSlug } from "@/lib/slug";
import { CATEGORIES } from "@/lib/schemas/event-wizard";
import {
  BANK_OPTIONS,
  BANK_VERIFICATION,
  DEFAULT_PROFILE_TAB,
  DOCUMENT_TYPES,
  EO_TYPES,
  ORGANIZER_LIMITS,
  PROFILE_TABS,
  PUBLIC_BASE_URL,
  VERIFICATION_BADGES,
  maskBankNumber,
  normalizeProfileTab,
} from "@/lib/organizer-profile-config";
import {
  normalizeSocials,
  normalizeWhatsapp,
  slugifyOrganizer,
  validateBank,
  validateDescription,
  validateDocumentFile,
  validateImageFile,
  validateOrganizerName,
  validateOrganizerSlug,
  validatePublicContact,
  validateSocials,
} from "@/lib/organizer-profile-validation";
import {
  getPrivateDocument,
  removePrivateDocument,
  savePrivateDocument,
} from "@/lib/document-store";
import {
  syncEoBankToAdmin,
  syncEoDocumentsToAdmin,
} from "@/features/organizers/registration-service";
import {
  getDocumentPreview,
  getPenyelenggaraById,
  syncCurrentUserProfileMeta,
  updateManagedAccountPassword,
  updatePenyelenggaraProfile,
} from "@/features/organizers/api";
import {
  mapCategoryIdsToBackendLabel,
  mapEoTypeToBackendJenis,
  mapRemotePenyelenggaraToProfile,
} from "@/features/organizers/profile-mapper";
import { authFetch } from "@/lib/authClient";
import {
  buildDocumentList,
  getOrganizationServerSnapshot,
  getOrganizationSnapshot,
  getVerificationBadge,
  hasPublishedEvents,
  isVerifiedOrganizer,
  saveOrganization,
  subscribeProfiles,
  takenOrganizerSlugs,
} from "@/app/dashboard-eo/_data/eo-dashboard-data";

const getServerSession = () => null;

const today = () =>
  new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function InlineError({ message, warning = false }) {
  if (!message) return null;
  return (
    <p role="alert" className={`mt-1 text-[11px] font-semibold ${warning ? "text-amber-700" : "text-rose-600"}`}>
      {message}
    </p>
  );
}

function docVariant(status) {
  if (status === "Terverifikasi") return "success";
  if (status === "Ditolak" || status === "Kedaluwarsa") return "destructive";
  return "warning";
}

function verificationVariant(label) {
  if (label === VERIFICATION_BADGES.TERVERIFIKASI) return "success";
  if (label === VERIFICATION_BADGES.DITANGGUHKAN) return "destructive";
  return "warning";
}

function SectionCard({ id, title, subtitle, children }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-3xl border border-slate-200/90 bg-white shadow-sm">
      <div className="p-6">
        <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </section>
  );
}

const PROFIL_KEYS = [
  "name",
  "slug",
  "description",
  "kota",
  "kategori",
  "publicEmail",
  "whatsapp",
  "logo",
  "logoData",
  "banner",
  "bannerData",
  "picName",
];

function pick(obj, keys) {
  return Object.fromEntries(keys.map((key) => [key, obj?.[key] ?? (key === "kategori" ? [] : "")]));
}

// Titik sambung notifikasi email (mis. perubahan rekening). Lihat TODO backend.
async function notifyBankChangeByEmail({ email, name }) {
  // TODO(backend): kirim email ke EO pemilik bahwa rekening berubah dan
  // penarikan dana terkunci sampai verifikasi ulang.
  return { queued: Boolean(email), to: email || null, name: name || null };
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl) {
  const [head, base64 = ""] = String(dataUrl).split(",");
  const type = head.match(/data:(.*?);/)?.[1] || "application/octet-stream";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

export default function ProfileView({ ownerId, actorName, accountEmail = "", initialTab }) {
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSession
  );
  const initial = useSyncExternalStore(
    subscribeProfiles,
    () => getOrganizationSnapshot(ownerId),
    () => getOrganizationServerSnapshot(ownerId)
  );
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [tab, setTab] = useState(() => normalizeProfileTab(initialTab || DEFAULT_PROFILE_TAB));
  // Slug manual bila sudah disimpan berbeda dari slug otomatis dari nama.
  const [slugManual, setSlugManual] = useState(
    Boolean(initial.slug) && initial.slug !== slugifyOrganizer(initial.name || "")
  );
  const [otpOpen, setOtpOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [bankUnlocked, setBankUnlocked] = useState(false);
  const [bankRevealed, setBankRevealed] = useState(false);
  const [bankRevealSecondsLeft, setBankRevealSecondsLeft] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [nameRequest, setNameRequest] = useState("");
  const [picNameRequest, setPicNameRequest] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingProfil, setSavingProfil] = useState(false);
  const [fetchedOwnerId, setFetchedOwnerId] = useState(null);
  const [remoteSyncState, setRemoteSyncState] = useState({
    loading: Boolean(ownerId),
    hasVerifikasi: false,
    error: "",
  });
  const [reloadNonce, setReloadNonce] = useState(0);
  const historyIdRef = useRef(0);
  const effectiveOwnerId = ownerId ?? fetchedOwnerId;
  // OTP tiruan sampai backend mengirim kode ke email akun EO.
  // TODO(backend): generate & kirim kode ke email akun PIC, jangan ke browser.
  const [otpCode] = useState(() => String(Math.floor(100000 + Math.random() * 900000)));

  const verified = isVerifiedOrganizer(saved);
  const verificationBadge = getVerificationBadge(saved);

  /* ----------------------------- Dirty tracking ---------------------------- */
  const profilDirty = useMemo(() => {
    const a = JSON.stringify(pick(draft, PROFIL_KEYS));
    const b = JSON.stringify(pick(saved, PROFIL_KEYS));
    return (
      a !== b ||
      JSON.stringify(draft.socials || {}) !== JSON.stringify(saved.socials || {}) ||
      JSON.stringify(draft.kategori || []) !== JSON.stringify(saved.kategori || [])
    );
  }, [draft, saved]);
  const verifikasiDirty = useMemo(
    () =>
      draft.eoType !== saved.eoType ||
      JSON.stringify(draft.documents || []) !== JSON.stringify(saved.documents || []),
    [draft, saved]
  );
  const bankDirty = useMemo(
    () => JSON.stringify(draft.bank || {}) !== JSON.stringify(saved.bank || {}),
    [draft, saved]
  );
  const perubahanDirty = Boolean(
    nameRequest.trim() || picNameRequest.trim() || (bankUnlocked && bankDirty)
  );
  const keamananDirty = Boolean(currentPassword || newPassword || confirmPassword);

  const dirtyByTab = {
    profil: profilDirty,
    verifikasi: verifikasiDirty,
    rekening: false,
    perubahan: perubahanDirty,
    keamanan: keamananDirty,
  };
  const hasDirty = profilDirty || verifikasiDirty || perubahanDirty || keamananDirty;
  const hasDirtyRef = useRef(hasDirty);
  useEffect(() => {
    hasDirtyRef.current = hasDirty;
  }, [hasDirty]);

  /* ---------------- Sinkronisasi Profil EO dari API Backend ---------------- */
  useEffect(() => {
    let active = true;

    async function loadRemoteOrganizer() {
      let targetId = ownerId;

      if (!targetId) {
        try {
          const meRes = await authFetch("/api/me", { cache: "no-store" });
          if (meRes.ok) {
            const me = await meRes.json().catch(() => null);
            if (me?.penyelenggaraId) {
              targetId = me.penyelenggaraId;
              if (active) setFetchedOwnerId(targetId);
              const currentSession = getSession();
              if (currentSession && !currentSession.penyelenggaraId) {
                const remember =
                  typeof window !== "undefined" &&
                  Boolean(window.localStorage.getItem("lmi_session"));
                saveSession(
                  { ...currentSession, penyelenggaraId: targetId },
                  { remember }
                );
              }
            }
          }
        } catch {
          // Abaikan bila sesi belum memiliki /api/me; tetap pakai data lokal.
        }
      }

      const numericId = Number(targetId);
      if (!Number.isInteger(numericId) || numericId <= 0) {
        if (active) {
          setRemoteSyncState({ loading: false, hasVerifikasi: false, error: "" });
        }
        return;
      }

      try {
        const remote = await getPenyelenggaraById(numericId);
        if (!active) return;
        if (!remote) {
          setRemoteSyncState({ loading: false, hasVerifikasi: false, error: "" });
          return;
        }

        const localSnapshot = getOrganizationSnapshot(targetId);
        const merged = mapRemotePenyelenggaraToProfile(remote, localSnapshot);
        saveOrganization(targetId, merged);

        if (!hasDirtyRef.current) {
          setSaved(merged);
          setDraft(merged);
          setSlugManual(
            Boolean(merged.slug) && merged.slug !== slugifyOrganizer(merged.name || "")
          );
        } else {
          setSaved(merged);
        }

        const currentSession = getSession();
        if (currentSession && merged.name && currentSession.name !== merged.name) {
          const remember =
            typeof window !== "undefined" &&
            Boolean(window.localStorage.getItem("lmi_session"));
          saveSession(
            {
              ...currentSession,
              name: merged.name,
              penyelenggaraId: currentSession.penyelenggaraId || targetId,
            },
            { remember }
          );
        }

        setRemoteSyncState({
          loading: false,
          hasVerifikasi: Boolean(remote.verifikasi),
          error: "",
        });
      } catch (err) {
        if (!active) return;
        setRemoteSyncState({
          loading: false,
          hasVerifikasi: false,
          error: err?.message || "Gagal menyinkronkan profil penyelenggara dari server.",
        });
      }
    }

    loadRemoteOrganizer();
    return () => {
      active = false;
    };
  }, [ownerId, reloadNonce]);

  /* --------------------------- Field error helpers ------------------------- */
  const clearFieldError = (key) =>
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const failField = (key, message) => {
    setFieldErrors((prev) => ({ ...prev, [key]: message }));
    return false;
  };

  const setField = (key, value) => {
    clearFieldError(key);
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      // Slug otomatis dari nama bila pengguna tidak mengubahnya manual.
      if (key === "name" && !slugManual) next.slug = slugifyOrganizer(String(value || ""));
      return next;
    });
  };

  const setSocial = (key, value) => {
    clearFieldError(key);
    setDraft((prev) => ({ ...prev, socials: { ...(prev.socials || {}), [key]: value } }));
  };

  const setBank = (key, value) => {
    clearFieldError(`bank.${key}`);
    setDraft((prev) => ({ ...prev, bank: { ...(prev.bank || {}), [key]: value } }));
  };

  /* --------------------------- Unsaved-changes guard ----------------------- */
  useEffect(() => {
    const handler = (event) => {
      if (!hasDirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasDirty]);

  const currentUrlForTab = (nextTab, pathname = window.location.pathname) => {
    const params = new URLSearchParams(window.location.search);
    params.set("tab", nextTab);
    return `${pathname}?${params.toString()}`;
  };

  // Tab aktif tercermin di parameter `?tab=`. pushState terintegrasi router Next.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = currentUrlForTab(tab);
    window.history.replaceState(window.history.state, "", url);
  }, [tab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const next = normalizeProfileTab(new URLSearchParams(window.location.search).get("tab"));
      setTab(next);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const goToTab = async (nextTab) => {
    const safeTab = normalizeProfileTab(nextTab);
    if (safeTab === tab) return;
    if (dirtyByTab[tab]) {
      const confirmed = await notify.confirm({
        title: "Perubahan belum disimpan",
        text: "Ada perubahan pada tab ini yang belum disimpan. Yakin pindah tab tanpa menyimpan?",
        confirmText: "Tetap pindah",
        cancelText: "Batal",
        danger: true,
      });
      if (!confirmed) return;
    }
    if (safeTab !== "rekening") {
      setBankRevealed(false);
      setBankRevealSecondsLeft(0);
    }
    setTab(safeTab);
    if (typeof window !== "undefined") {
      window.history.pushState(window.history.state, "", currentUrlForTab(safeTab));
    }
  };

  /* -------------------------------- Commit --------------------------------- */
  const commit = (next, message) => {
    setSaved(next);
    setDraft(next);
    saveOrganization(effectiveOwnerId, next);
    if (accountEmail) {
      saveUserAvatar(accountEmail, next.logoData || next.logo || null);
    }
    const currentSession = getSession();
    if (currentSession && next.name) {
      const remember =
        typeof window !== "undefined" &&
        Boolean(window.localStorage.getItem("lmi_session"));
      saveSession(
        {
          ...currentSession,
          name: next.name,
          avatarUrl: next.logoData || next.logo || null,
        },
        { remember }
      );
    }
    if (message) notify.success(message);
  };

  /* ----------------------------- Tahap B: Profil --------------------------- */
  const saveProfilTab = async () => {
    setFieldErrors({});
    let ok = true;

    // Nama. EO terverifikasi: nama read-only di tab; perubahan lewat pengajuan.
    const name = verified ? saved.name : draft.name?.trim() || "";
    const nameError = validateOrganizerName(name);
    if (nameError) ok = failField("name", nameError);
    // Jangan diam-diam ubah nama untuk EO terverifikasi.
    const effectiveName = name;

    const slug = String(draft.slug || slugifyOrganizer(effectiveName)).trim().toLowerCase();
    const slugError = validateOrganizerSlug(slug, { taken: takenOrganizerSlugs(ownerId) });
    if (slugError) ok = failField("slug", slugError);

    const descError = validateDescription(draft.description || "");
    if (descError) ok = failField("description", descError);

    if (!draft.kota?.trim()) ok = failField("kota", "Kota/domisili wajib diisi.");

    const contactErrors = validatePublicContact({
      publicEmail: draft.publicEmail,
      whatsapp: draft.whatsapp,
    });
    if (Object.keys(contactErrors).length) {
      ok = false;
      setFieldErrors((prev) => ({ ...prev, ...contactErrors }));
    }

    const socialErrors = validateSocials(draft.socials || {});
    if (Object.keys(socialErrors).length) {
      ok = false;
      setFieldErrors((prev) => ({ ...prev, ...socialErrors }));
    }

    if (!ok) return;

    const slugChanged = slug !== (saved.slug || slugifyOrganizer(saved.name));
    if (slugChanged && hasPublishedEvents(ownerId)) {
      const confirmed = await notify.confirm({
        title: "Alamat halaman akan berubah",
        text: `Slug berubah dari "${saved.slug || slugifyOrganizer(saved.name)}" menjadi "${slug}". Terdapat acara terbit; tautan lama berhenti bekerja. Lanjutkan?`,
        confirmText: "Ubah alamat",
        cancelText: "Batal",
        danger: true,
      });
      if (!confirmed) return;
    }

    const nextProfile = {
      ...draft,
      name: effectiveName,
      picName: verified ? saved.picName : String(draft.picName || "").trim(),
      slug,
      description: String(draft.description || "").trim(),
      kota: draft.kota.trim(),
      publicEmail: String(draft.publicEmail || "").trim(),
      whatsapp: normalizeWhatsapp(draft.whatsapp),
      socials: normalizeSocials(draft.socials || {}),
    };

    const numericId = Number(effectiveOwnerId);
    if (Number.isInteger(numericId) && numericId > 0) {
      setSavingProfil(true);
      try {
        await updatePenyelenggaraProfile(numericId, {
          nama: nextProfile.name,
          deskripsi: nextProfile.description,
          emailKontak: nextProfile.publicEmail,
          teleponKontak: nextProfile.whatsapp,
          website: nextProfile.socials?.website || null,
          kota: nextProfile.kota,
          kategoriAcaraUtama: mapCategoryIdsToBackendLabel(nextProfile.kategori),
          logo: nextProfile.logoData || nextProfile.logo,
        });
        await syncCurrentUserProfileMeta({
          noHp: nextProfile.whatsapp,
          kota: nextProfile.kota,
        }).catch(() => null);
      } catch (err) {
        notify.error(err?.message || "Gagal menyimpan profil penyelenggara ke server.");
        return;
      } finally {
        setSavingProfil(false);
      }
    }

    commit(nextProfile, "Profil publik berhasil disimpan.");
  };

  /* --------------------- Nama terverifikasi -> pengajuan ------------------- */
  const requestNameChange = () => {
    clearFieldError("nameRequest");
    const requested = nameRequest.trim();
    const error = validateOrganizerName(requested);
    if (error) return failField("nameRequest", error);
    if (requested === saved.name) return failField("nameRequest", "Nama baru sama dengan nama saat ini.");
    commit(
      {
        ...saved,
        nameChange: { pengajuan: requested, diajukanPada: today(), status: "MENUNGGU_PERSETUJUAN" },
      },
      "Pengajuan perubahan nama penyelenggara dikirim ke Super Admin. Nama lama tetap tampil sampai disetujui."
    );
    setNameRequest("");
  };

  const requestPicNameChange = () => {
    clearFieldError("picNameRequest");
    const requested = picNameRequest.trim();
    const error = validateOrganizerName(requested);
    if (error) return failField("picNameRequest", error);
    if (requested === saved.picName) {
      return failField("picNameRequest", "Nama PIC baru sama dengan nama PIC saat ini.");
    }
    commit(
      {
        ...saved,
        picNameChange: { pengajuan: requested, diajukanPada: today(), status: "MENUNGGU_PERSETUJUAN" },
      },
      "Pengajuan perubahan nama PIC dikirim ke Super Admin. Nama PIC lama tetap berlaku sampai disetujui."
    );
    setPicNameRequest("");
  };

  /* ------------------------------ Logo/Banner ------------------------------ */
  const handleLogoFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateImageFile(file, { maxBytes: ORGANIZER_LIMITS.logoMaxBytes });
    if (error) return failField("logo", error);
    clearFieldError("logo");

    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const size = 512;
        const side = Math.min(image.width, image.height);
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        canvas
          .getContext("2d")
          .drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
        setField("logoData", canvas.toDataURL("image/jpeg", 0.85));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleBannerFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateImageFile(file, { maxBytes: ORGANIZER_LIMITS.bannerMaxBytes });
    if (error) return failField("banner", error);
    clearFieldError("banner");

    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        // Rasio lebar disarankan 3:1. Peringatan non-blokir.
        const ratio = image.width / image.height;
        if (image.width <= image.height) notify.warning("Banner dengan rasio lebar (disarankan 3:1) tampil lebih baik.");
        else if (Math.abs(ratio - 3) > 1.5) notify.info("Rasio banner disarankan 3:1.");
        const maxWidth = 1200;
        const scale = Math.min(1, maxWidth / image.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * scale);
        canvas.height = Math.round(image.height * scale);
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        setField("bannerData", canvas.toDataURL("image/jpeg", 0.85));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  /* ------------------------- Tahap C: Verifikasi --------------------------- */
  const saveVerifikasiTab = async () => {
    setFieldErrors({});
    const numericId = Number(effectiveOwnerId);
    const backendJenis = mapEoTypeToBackendJenis(draft.eoType);
    if (Number.isInteger(numericId) && numericId > 0 && backendJenis) {
      await updatePenyelenggaraProfile(numericId, {
        jenisPenyelenggara: backendJenis,
      }).catch(() => null);
    }
    commit({ ...draft }, "Verifikasi & dokumen dikirim ke antrean Super Admin.");

    const docsWithPreview = (draft.documents || []).map((doc) => {
      const stored = getPrivateDocument({
        ownerId,
        documentId: doc.id,
        requesterId: ownerId,
        isAdmin: false,
      });
      return {
        ...doc,
        file: stored?.fileName || doc.file || (doc.hasFile ? `${doc.id}.pdf` : "-"),
        mimeType: stored?.mimeType || "",
        fileUrl: stored?.dataUrl || "",
      };
    });

    await syncEoDocumentsToAdmin({
      organizerId: ownerId,
      organizationName: draft.name,
      slug: draft.slug,
      picName: draft.picName || actorName,
      email: accountEmail || draft.publicEmail,
      phone: draft.whatsapp,
      city: draft.kota,
      eoType: draft.eoType,
      category: Array.isArray(draft.kategori) ? draft.kategori[0] : "",
      documents: docsWithPreview,
      bank: draft.bank,
    });
  };

  const handleDocumentFile = (docId) => async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateDocumentFile(file);
    if (error) return failField(`doc.${docId}`, error);
    clearFieldError(`doc.${docId}`);

    const dataUrl = await readAsDataURL(file);
    // Berkas disimpan di penyimpanan privat; profil hanya menyimpan metadata.
    savePrivateDocument({ ownerId, documentId: docId, file, dataUrl, actor: actorName, uploadedAt: today() });

    setDraft((prev) => {
      const documents = prev.documents || [];
      const required = buildDocumentList(prev).find((doc) => doc.id === docId);
      const existing = documents.find((doc) => doc.id === docId);
      const nextDoc = {
        id: docId,
        label: existing?.label || required?.label || "Dokumen",
        // Mengganti dokumen yang sudah terverifikasi kembali ke Menunggu verifikasi.
        status: "Menunggu verifikasi",
        uploadedAt: today(),
        reason: "",
        hasFile: true,
      };
      const next = existing
        ? documents.map((doc) => (doc.id === docId ? { ...doc, ...nextDoc } : doc))
        : [...documents, nextDoc];
      return { ...prev, documents: next };
    });
    event.target.value = "";
  };

  const viewDocument = async (doc) => {
    const stored = getPrivateDocument({
      ownerId: effectiveOwnerId,
      documentId: doc.id,
      requesterId: effectiveOwnerId,
      isAdmin: false, // hanya pemilik EO (atau admin) — tidak pernah alamat publik
    });
    if (stored?.dataUrl) {
      const objectUrl = URL.createObjectURL(dataUrlToBlob(stored.dataUrl));
      window.open(objectUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      return;
    }

    if (doc.verifikasiId && doc.remoteJenis) {
      try {
        const preview = await getDocumentPreview(
          `/api/verifikasi-penyelenggara/${encodeURIComponent(doc.verifikasiId)}/dokumen?jenis=${encodeURIComponent(doc.remoteJenis)}`
        );
        window.open(preview.blobUrl, "_blank", "noopener,noreferrer");
        setTimeout(() => preview.revoke(), 60000);
        return;
      } catch {
        notify.info(
          `Berkas "${doc.label}" sudah tercatat dari pendaftaran, namun pratinjau langsung untuk akun EO sedang menunggu akses dari backend.`
        );
        return;
      }
    }

    if (doc.fromRegistration) {
      notify.info(
        `Dokumen "${doc.label}" sudah terverifikasi oleh Super Admin saat pendaftaran EO. Pratinjau file akan aktif setelah server menyertakan akses berkas pendaftaran pada profil EO.`
      );
      return;
    }

    notify.info(`Dokumen "${doc.label}" belum diunggah.`);
  };

  /* ---------------------------- Tahap D: Rekening -------------------------- */
  useEffect(() => {
    if (!bankRevealed) return undefined;
    const timer = setInterval(() => {
      setBankRevealSecondsLeft((prev) => {
        if (prev <= 1) {
          setBankRevealed(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [bankRevealed]);

  const handleToggleRevealBank = () => {
    if (bankRevealed) {
      setBankRevealed(false);
      setBankRevealSecondsLeft(0);
      return;
    }
    const digits = String(draft.bank?.number || "").replace(/\D/g, "");
    if (!digits) {
      notify.info(
        "Nomor rekening pendaftaran tersimpan aman di server dan akan tampil setelah disinkronkan dari backend."
      );
      return;
    }
    setBankRevealed(true);
    setBankRevealSecondsLeft(30);
  };

  const requestUnlock = () => {
    if (!accountEmail) return failField("otp", "Email akun tidak ditemukan untuk verifikasi.");
    setBankRevealed(false);
    setBankRevealSecondsLeft(0);
    setOtp("");
    clearFieldError("otp");
    setOtpOpen(true);
  };

  const verifyOtp = () => {
    // TODO(backend): verifikasi kode OTP dari server (kode dikirim ke email akun).
    if (otp.trim() === otpCode) {
      setBankUnlocked(true);
      setOtpOpen(false);
      notify.success("Verifikasi berhasil. Rekening dapat diubah.");
    } else {
      failField("otp", "Kode verifikasi salah. Coba lagi.");
    }
  };

  const holderMismatch = useMemo(() => {
    const holder = draft.bank?.holder?.trim();
    if (!holder) return false;
    const org = draft.name?.trim();
    const pic = draft.picName?.trim();
    return holder !== org && holder !== pic;
  }, [draft.bank?.holder, draft.name, draft.picName]);

  const saveBankTab = async () => {
    setFieldErrors({});
    if (!bankUnlocked) return failField("bank.unlock", "Verifikasi ulang diperlukan sebelum mengubah rekening.");

    const { errors, name, number, holder } = validateBank(draft.bank || {});
    if (Object.keys(errors).length) {
      setFieldErrors((prev) => ({
        ...prev,
        "bank.name": errors.name,
        "bank.number": errors.number,
        "bank.holder": errors.holder,
      }));
      return;
    }
    // Panjang nomor sesuai bank terpilih.
    const bank = BANK_OPTIONS.find((option) => option.id === name || option.label === name);
    if (bank && number.length !== bank.length) {
      return failField("bank.number", `Nomor rekening ${bank.label} harus ${bank.length} digit.`);
    }
    // Peringatan beda nama non-blokir sudah ditampilkan di UI.

    const changed =
      name !== saved.bank?.name || number !== saved.bank?.number || holder !== saved.bank?.holder;

    if (changed) {
      const agreed = await notify.confirm({
        title: "Ajukan perubahan rekening pencairan?",
        text:
          `Rekening akan diubah menjadi ${name} ${maskBankNumber(number)} atas nama ${holder}. ` +
          "Perubahan dicatat di riwayat, memerlukan persetujuan Super Admin, " +
          "dan penarikan dana terkunci sampai diverifikasi ulang.",
        confirmText: "Ya, ajukan perubahan",
        cancelText: "Batal",
        danger: true,
      });
      if (!agreed) return;
    }

    const entry = changed
      ? {
          id: `BH-${++historyIdRef.current}-${Date.now()}`,
          date: today(),
          actor: actorName || saved.picName || saved.name,
          note: "Pengajuan perubahan rekening dikirim ke Super Admin",
          bank: name,
          maskedNumber: maskBankNumber(number), // tanpa nomor lengkap
        }
      : null;

    const next = {
      ...draft,
      bank: { ...draft.bank, name, number, holder },
      bankVerification: changed ? BANK_VERIFICATION.MENUNGGU : draft.bankVerification,
      payoutLocked: changed ? true : draft.payoutLocked,
      bankHistory: entry ? [entry, ...(draft.bankHistory || [])] : draft.bankHistory || [],
    };

    commit(
      next,
      changed
        ? "Perubahan rekening diajukan ke Super Admin. Penarikan dana terkunci sampai disetujui."
        : "Rekening bank disimpan."
    );
    setBankUnlocked(false);
    setBankRevealed(false);
    setBankRevealSecondsLeft(0);

    if (changed) {
      await syncEoBankToAdmin({
        organizerId: effectiveOwnerId,
        organizationName: draft.name,
        slug: draft.slug,
        picName: draft.picName || actorName,
        email: accountEmail || draft.publicEmail,
        phone: draft.whatsapp,
        city: draft.kota,
        eoType: draft.eoType,
        bank: { name, number, holder },
      });
      // Titik sambung notifikasi email ke EO (lihat notifyBankChangeByEmail).
      await notifyBankChangeByEmail({ email: accountEmail, name: saved.name });
    }
  };

  /* --------------------------- Tahap E: Keamanan --------------------------- */
  const savePasswordTab = async (event) => {
    if (event) event.preventDefault();
    setFieldErrors({});

    const nextErrors = {};
    if (!currentPassword) {
      nextErrors.currentPassword = "Kata sandi saat ini wajib diisi.";
    }
    if (!newPassword || newPassword.length < 8) {
      nextErrors.newPassword = "Kata sandi baru minimal 8 karakter.";
    } else if (currentPassword && newPassword === currentPassword) {
      nextErrors.newPassword =
        "Kata sandi baru tidak boleh sama dengan kata sandi saat ini.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi kata sandi baru wajib diisi.";
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSavingPassword(true);
    try {
      const targetEmail = accountEmail || saved.email || "";
      const result = await updateManagedAccountPassword(targetEmail, {
        currentPassword,
        newPassword,
      });
      if (!result.ok) {
        setFieldErrors({ currentPassword: result.error });
        notify.error(result.error);
        return;
      }

      const currentSession = getSession();
      if (currentSession?.mustChangePassword) {
        const remember =
          typeof window !== "undefined" &&
          Boolean(window.localStorage.getItem("lmi_session"));
        saveSession(
          { ...currentSession, mustChangePassword: false },
          { remember }
        );
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify.success("Kata sandi akun EO berhasil diperbarui.");
    } finally {
      setSavingPassword(false);
    }
  };

  /* ---------------------------- Kelengkapan ------------------------------- */
  const completenessItems = [
    Boolean(draft.name?.trim()),
    Boolean(draft.slug?.trim()),
    Boolean(draft.description?.trim()),
    Boolean(draft.kota?.trim()),
    Boolean((draft.kategori || []).length),
    Boolean(draft.logoData || draft.logo),
    Boolean(draft.bannerData || draft.banner),
    Boolean(draft.publicEmail?.trim() || draft.whatsapp?.trim()),
    Boolean(draft.socials?.instagram || draft.socials?.tiktok || draft.socials?.website),
    verified,
  ];
  const completeness = Math.round((completenessItems.filter(Boolean).length / completenessItems.length) * 100);

  const documentList = useMemo(() => buildDocumentList(draft), [draft]);
  const slugPreview = String(draft.slug || slugifyOrganizer(draft.name) || "").toLowerCase();
  const publicPrefix =
    typeof window !== "undefined" ? `${window.location.origin}/penyelenggara` : PUBLIC_BASE_URL;
  const slugChanged = slugPreview !== (saved.slug || slugifyOrganizer(saved.name));
  const maskedNumber = (number = "") => maskBankNumber(number);

  /* -------------------------------- Render --------------------------------- */
  return (
    <div className="space-y-6">
      {remoteSyncState.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800"
        >
          <span>{remoteSyncState.error}</span>
          <Button
            variant="outline"
            size="sm"
            rounded="lg"
            onClick={() => {
              setRemoteSyncState((prev) => ({ ...prev, loading: true, error: "" }));
              setReloadNonce((n) => n + 1);
            }}
          >
            Muat ulang
          </Button>
        </div>
      )}

      {/* Kelengkapan + tombol halaman publik */}
      <section className="rounded-3xl border border-brand-200 bg-brand-50/60 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-brand-700">Kelengkapan profil</p>
            <p className="mt-1 text-xs text-slate-600">{completeness}% data organisasi sudah terisi.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xl font-black text-brand-700">{completeness}%</span>
            <Button
              variant="outline"
              size="sm"
              rounded="lg"
              href={`/penyelenggara/${saved.slug || organizerSlug(saved.name || "organisasi")}`}
              target="_blank"
              rel="noopener noreferrer"
              leftIcon={<Icon name="eye" className="h-4 w-4" />}
            >
              Lihat tampilan publik
            </Button>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
          <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${completeness}%` }} />
        </div>
      </section>

      {/* --------------------------- Tab bar --------------------------- */}
      <div role="tablist" aria-label="Pengaturan profil penyelenggara" className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {PROFILE_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => goToTab(item.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                active ? "bg-brand-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {item.label}
              {dirtyByTab[item.id] && (
                <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-white" : "bg-amber-500"}`} title="Perubahan belum disimpan" />
              )}
            </button>
          );
        })}
      </div>

      {/* ------------------------- Tahap B: Profil Publik ------------------------- */}
      {tab === "profil" && (
        <div className="space-y-6">
          <SectionCard title="Identitas Publik" subtitle="Yang tampil di halaman publik dan kartu 'Diselenggarakan oleh'. Data penanggung jawab (PIC) tidak pernah tampil ke publik.">
            <div className="space-y-4">
              {/* Nama penyelenggara */}
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Nama penyelenggara</span>
                <Input
                  value={verified ? saved.name : draft.name ?? ""}
                  onChange={(event) => setField("name", event.target.value)}
                  readOnly={verified}
                  className={`h-10 rounded-xl text-xs ${verified ? "bg-slate-50 text-slate-500" : ""}`}
                  maxLength={ORGANIZER_LIMITS.nameMax}
                />
                <p className="text-[11px] text-slate-400">Wajib, {ORGANIZER_LIMITS.nameMin}–{ORGANIZER_LIMITS.nameMax} karakter.</p>
                <InlineError message={fieldErrors.name} />
              </label>

              

              {/* Slug */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Alamat halaman (slug)</span>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={slugPreview}
                    onChange={(event) => { setSlugManual(true); setField("slug", event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); }}
                    className="h-10 max-w-xs rounded-xl text-xs"
                    maxLength={ORGANIZER_LIMITS.slugMax}
                    placeholder={slugifyOrganizer(draft.name || "nama-organisasi")}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    rounded="lg"
                    onClick={() => { setSlugManual(false); setField("slug", slugifyOrganizer(draft.name)); }}
                  >
                    Buat otomatis
                  </Button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Dibuat otomatis dari nama; huruf kecil, angka, tanda hubung; {ORGANIZER_LIMITS.slugMin}–{ORGANIZER_LIMITS.slugMax} karakter; unik.
                </p>
                <p className="text-[11px] text-slate-500">
                  Pratinjau alamat lengkap:{" "}
                  <span className="font-semibold text-brand-700">{publicPrefix}/{slugPreview || "nama-organisasi"}</span>
                </p>
                <InlineError message={fieldErrors.slug} />
                {slugChanged && hasPublishedEvents(ownerId) && (
                  <p className="mt-1 flex items-start gap-1.5 text-[11px] font-semibold text-amber-700">
                    <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Ada acara terbit. Mengubah slug membuat tautan lama berhenti bekerja.
                  </p>
                )}
                <p className="text-[10px] text-slate-400">
                  Kata yang dicadangkan sistem (mis. admin, api, dashboard-eo, dashboard-admin, event, authentication, checkout) ditolak.
                </p>
              </div>

              {/* Logo */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">Logo</span>
                  <div className="flex items-center gap-3">
                    <label className="relative flex h-28 w-28 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 transition hover:border-brand-400">
                      {draft.logoData || draft.logo ? (
                        <img src={draft.logoData || draft.logo} alt="Pratinjau logo" className="h-full w-full object-cover" />
                      ) : (
                        <Icon name="camera" className="h-7 w-7 text-slate-400" />
                      )}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleLogoFile} className="hidden" aria-label="Unggah logo penyelenggara" />
                    </label>
                    {(draft.logoData || draft.logo) && (
                      <Button variant="ghost" size="sm" rounded="lg" onClick={() => { setField("logoData", ""); setField("logo", ""); }} leftIcon={<Icon name="trash" className="h-4 w-4" />}>
                        Hapus logo
                      </Button>
                    )}
                  </div>
                  <span className="block text-[11px] text-slate-400">JPG/PNG/WebP, maksimal 2 MB, rasio persegi.</span>
                  <InlineError message={fieldErrors.logo} />
                </div>

                {/* Banner */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">Banner (opsional)</span>
                  <div className="relative h-28 w-full overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
                    {draft.bannerData || draft.banner ? (
                      <img src={draft.bannerData || draft.banner} alt="Pratinjau banner" className="h-full w-full object-cover" />
                    ) : (
                      <label className="flex h-full w-full cursor-pointer items-center justify-center">
                        <Icon name="camera" className="h-7 w-7 text-slate-400" />
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleBannerFile} className="hidden" aria-label="Unggah banner penyelenggara" />
                      </label>
                    )}
                    {(draft.bannerData || draft.banner) && (
                      <label className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/30 text-[11px] font-bold text-white opacity-0 transition hover:opacity-100">
                        Ganti banner
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleBannerFile} className="hidden" />
                      </label>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="block text-[11px] text-slate-400">JPG/PNG/WebP, maksimal 3 MB, rasio lebar (disarankan 3:1).</span>
                    <InlineError message={fieldErrors.banner} />
                    {(draft.bannerData || draft.banner) && (
                      <Button variant="ghost" size="sm" rounded="lg" onClick={() => { setField("bannerData", ""); setField("banner", ""); }} leftIcon={<Icon name="trash" className="h-4 w-4" />}>
                        Hapus banner
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Deskripsi */}
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Deskripsi</span>
                <textarea
                  value={draft.description ?? ""}
                  onChange={(event) => setField("description", event.target.value.slice(0, ORGANIZER_LIMITS.descriptionMax))}
                  rows={3}
                  maxLength={ORGANIZER_LIMITS.descriptionMax}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
                <span className="block text-right text-[11px] text-slate-400">
                  {(draft.description || "").length}/{ORGANIZER_LIMITS.descriptionMax} karakter
                </span>
                <InlineError message={fieldErrors.description} />
                <p className="text-[11px] text-slate-400">Teks biasa, tanpa HTML.</p>
              </label>

              {/* Kota/domisili */}
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Kota / domisili</span>
                <Input value={draft.kota ?? ""} onChange={(event) => setField("kota", event.target.value)} className="h-10 rounded-xl text-xs" placeholder="mis. Jakarta Selatan" />
                <InlineError message={fieldErrors.kota} />
              </label>

              {/* Kategori acara yang biasa dibuat */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Kategori acara yang biasa dibuat (opsional)</span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((category) => {
                    const active = (draft.kategori || []).includes(category.id);
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => {
                          const current = draft.kategori || [];
                          setField("kategori", active ? current.filter((id) => id !== category.id) : [...current, category.id]);
                        }}
                        className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                          active ? "border-brand-300 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-brand-300"
                        }`}
                      >
                        {category.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Kontak publik */}
          <SectionCard title="Kontak publik" subtitle="Terpisah dari email akun. Minimal email publik atau WhatsApp wajib. Kontak panitia di tingkat acara, jika diisi, menimpa kontak profil.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Email publik</span>
                <Input value={draft.publicEmail ?? ""} onChange={(event) => setField("publicEmail", event.target.value)} className="h-10 rounded-xl text-xs" placeholder="halo@organisasi.id" />
                <Button variant="ghost" size="sm" rounded="lg" onClick={() => setField("publicEmail", accountEmail)} disabled={!accountEmail}>
                  Pakai email akun
                </Button>
                <InlineError message={fieldErrors.publicEmail} />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Nomor WhatsApp</span>
                <Input
                  value={draft.whatsapp ?? ""}
                  onChange={(event) => setField("whatsapp", event.target.value)}
                  className="h-10 rounded-xl text-xs"
                  placeholder="0812... / +62812..."
                />
                <p className="text-[11px] text-slate-400">Dinormalisasi ke format internasional (+62812...).</p>
                <InlineError message={fieldErrors.whatsapp} />
              </label>
            </div>
          </SectionCard>

          {/* Media sosial */}
          <SectionCard title="Media sosial" subtitle="Instagram & TikTok nama akun dengan awalan @; website URL http(s).">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[
                ["instagram", "Instagram", "@"],
                ["tiktok", "TikTok", "@"],
                ["website", "Website", "https://"],
              ].map(([key, label, prefix]) => (
                <label key={key} className="space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">{label}</span>
                  <div className="flex h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
                    <span className="text-xs font-bold text-slate-400">{key === "website" ? "" : prefix}</span>
                    <input
                      value={
                        key === "website"
                          ? String(draft.socials?.website ?? "").replace(/^https?:\/\//, "")
                          : String(draft.socials?.[key] ?? "").replace(/^@+|^https?:\/\//, "")
                      }
                      onChange={(event) => setSocial(key, event.target.value)}
                      className="w-full text-xs outline-none"
                      placeholder={key === "website" ? "namadomain.id" : "username"}
                    />
                  </div>
                  <InlineError message={fieldErrors[key]} />
                </label>
              ))}
            </div>
          </SectionCard>

          <TabSaveBar
            dirty={profilDirty}
            label={savingProfil ? "Menyimpan..." : "Simpan Profil Publik"}
            saveDisabled={savingProfil}
            onSave={saveProfilTab}
            onPublic={() => window.open(`/penyelenggara/${saved.slug || organizerSlug(saved.name || "organisasi")}`, "_blank", "noopener,noreferrer")}
          />
        </div>
      )}

      {/* --------------------- Tahap C: Verifikasi & Dokumen --------------------- */}
      {tab === "verifikasi" && (
        <div className="space-y-6">
          <SectionCard title="Status verifikasi" subtitle="Lencana dikendalikan sistem; EO tidak bisa mengubahnya.">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <Badge variant={verificationVariant(verificationBadge)}>{verificationBadge}</Badge>
              {saved.verificationStatus === "DITANGGUHKAN" && (
                <p className="text-[11px] text-rose-600">Akun penyelenggara sedang ditangguhkan oleh admin.</p>
              )}
            </div>

            {/* Data PIC read-only */}
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Penanggung jawab (PIC)</p>
              <div className="mt-2 space-y-1 text-xs text-slate-600">
                <p><strong className="text-slate-800">Nama:</strong> {saved.picName || "-"}</p>
                <p><strong className="text-slate-800">Email akun:</strong> {accountEmail || saved.email || "-"}</p>
                <p className="text-[11px] text-slate-400">Akun adalah milik orang ini; organisasi hanyalah profilnya. Data PIC tidak tampil ke publik.</p>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Dokumen verifikasi" subtitle="Unggah PDF, JPG, atau PNG, maksimal 5 MB. Dokumen disimpan di penyimpanan privat, hanya bisa diakses EO pemilik dan admin.">
            {/* Jenis EO -> satu sumber konfigurasi dokumen wajib */}
            <div className="mb-5 max-w-xs space-y-1.5">
              <span className="text-xs font-bold text-slate-700">Jenis penyelenggara</span>
              <FormSelect
                name="eoType"
                value={draft.eoType ?? "komunitas"}
                onChange={(event) => setField("eoType", event.target.value)}
                options={EO_TYPES.map((type) => ({ value: type.id, label: type.label }))}
              />
              <p className="text-[11px] text-slate-400">Menentukan daftar dokumen wajib.</p>
            </div>

            <div className="space-y-3">
              {documentList.map((doc) => (
                <div key={doc.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{doc.label}</p>
                        {doc.required && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">Wajib</span>}
                        <Badge variant={docVariant(doc.status)}>{doc.status}</Badge>
                      </div>
                      {doc.hint && <p className="mt-1 text-[11px] text-slate-400">{doc.hint}</p>}
                      {doc.fromRegistration && doc.status === "Terverifikasi" ? (
                        <p className="mt-1 text-[11px] font-medium text-emerald-700">
                          Terverifikasi dari pendaftaran EO{doc.uploadedAt ? ` • ${doc.uploadedAt}` : ""}
                        </p>
                      ) : (
                        doc.uploadedAt && <p className="mt-1 text-[11px] text-slate-400">Diunggah {doc.uploadedAt}</p>
                      )}
                      {doc.reason && <p className="mt-1 text-[11px] text-rose-600">Alasan penolakan: {doc.reason}</p>}
                      <InlineError message={fieldErrors[`doc.${doc.id}`]} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" rounded="lg" onClick={() => viewDocument(doc)} disabled={!doc.hasFile}>
                        Lihat
                      </Button>
                      <label className="cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200">
                        Ganti
                        <input type="file" accept="application/pdf,image/jpeg,image/png" onChange={handleDocumentFile(doc.id)} className="hidden" />
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">
              Format {DOCUMENT_TYPES.map((t) => t.split("/").pop().toUpperCase()).join(", ")}; maksimal 5 MB. Alamat publik dokumen tidak pernah dibuat.
            </p>
          </SectionCard>

          <TabSaveBar dirty={verifikasiDirty} label="Simpan Verifikasi & Dokumen" onSave={saveVerifikasiTab} />
        </div>
      )}

      {/* ------------------------- Tahap D: Rekening Bank ------------------------- */}
      {tab === "rekening" && (
        <div className="space-y-6">
          <SectionCard title="Rekening Bank" subtitle="Data sensitif pencairan dana. Perubahan rekening diajukan melalui tab Pengajuan Perubahan dan memerlukan persetujuan Super Admin.">
            {/* Status rekening read-only */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge variant={draft.bankVerification === BANK_VERIFICATION.TERVERIFIKASI ? "success" : "warning"}>
                {draft.bankVerification === BANK_VERIFICATION.TERVERIFIKASI ? "Rekening Terverifikasi" : draft.bankVerification || "Menunggu verifikasi"}
              </Badge>
              {draft.payoutLocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                  <Icon name="alert" className="h-3.5 w-3.5" /> Penarikan dana terkunci
                </span>
              )}
            </div>

            {!remoteSyncState.loading &&
              verified &&
              draft.bank?.number &&
              (!draft.bank?.name || !draft.bank?.holder) && (
                <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs leading-relaxed text-amber-900">
                  Nomor rekening pendaftaran sudah tersinkron, namun <strong>Nama Bank</strong> atau{" "}
                  <strong>Nama Pemilik Rekening</strong> belum lengkap. Lengkapi lewat tombol{" "}
                  <strong>Ubah</strong> agar penarikan dana dapat diproses.
                </div>
              )}

            {!remoteSyncState.loading &&
              !remoteSyncState.hasVerifikasi &&
              verified &&
              !draft.bank?.number && (
                <div className="mb-4 rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-xs leading-relaxed text-brand-900">
                  Akun penyelenggara Anda sudah <strong>aktif</strong>. Data rekening dari formulir pendaftaran akan tampil otomatis di sini setelah disinkronkan dari server.
                </div>
              )}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <p className="text-xs text-slate-500">Nomor rekening tersimpan</p>
                <p className="mt-1 font-mono text-lg font-bold tracking-wider text-slate-900 tabular-nums">
                  {bankRevealed && draft.bank?.number
                    ? draft.bank.number
                    : maskedNumber(draft.bank?.number)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {draft.bank?.name || "Bank terdaftar"} • a.n. {draft.bank?.holder || saved.name || "-"}
                </p>
                {bankRevealed && bankRevealSecondsLeft > 0 && (
                  <p className="mt-1 text-[11px] font-medium text-brand-700">
                    Nomor penuh otomatis disembunyikan dalam {bankRevealSecondsLeft} detik.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  rounded="lg"
                  onClick={handleToggleRevealBank}
                  leftIcon={
                    bankRevealed ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                >
                  {bankRevealed ? `Sembunyikan (${bankRevealSecondsLeft}s)` : "Lihat"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  rounded="lg"
                  onClick={() => goToTab("perubahan")}
                >
                  Ubah
                </Button>
              </div>
            </div>

            <div className="mt-5">
              <p className="text-xs font-bold text-slate-700">Riwayat perubahan rekening</p>
              <p className="text-[11px] text-slate-400">Siapa & kapan; tanpa nomor lengkap.</p>
              <div className="mt-2 divide-y divide-slate-100">
                {(draft.bankHistory || []).map((entry) => (
                  <div key={entry.id} className="flex flex-wrap justify-between gap-3 py-2 text-[11px]">
                    <span className="text-slate-600">
                      {entry.note}
                      {entry.bank ? ` • ${entry.bank}` : ""}
                      {entry.maskedNumber ? ` ${entry.maskedNumber}` : ""}
                    </span>
                    <span className="text-slate-400">{entry.actor} • {entry.date}</span>
                  </div>
                ))}
                {(draft.bankHistory || []).length === 0 && <p className="py-2 text-[11px] text-slate-400">Belum ada perubahan.</p>}
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {/* -------------------- Tab Pengajuan Perubahan Data Sensitif -------------------- */}
      {tab === "perubahan" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-5 text-xs leading-relaxed text-amber-900">
            <p className="font-bold text-amber-950">
              Pusat Pengajuan Perubahan ke Super Admin
            </p>
            <p className="mt-1">
              Perubahan <strong>Nama Penyelenggara (EO)</strong>, <strong>Nama Penanggung Jawab (PIC)</strong>, dan{" "}
              <strong>Rekening Bank Pencairan</strong> bersifat sensitif dan harus ditinjau serta disetujui Super Admin terlebih dahulu.
              Data lama tetap digunakan sampai pengajuan disetujui.
            </p>
          </div>

          {/* 1. Pengajuan Perubahan Nama EO */}
          <SectionCard
            id="pengajuan-nama-eo"
            title="Perubahan Nama Penyelenggara (EO)"
            subtitle="Nama publik penyelenggara yang tampil di halaman acara dan tiket."
          >
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <p className="text-[11px] font-semibold text-slate-500">Nama penyelenggara saat ini</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{saved.name || "-"}</p>
              </div>

              <div className="space-y-1.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">Nama penyelenggara (EO) baru</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={nameRequest}
                      onChange={(event) => {
                        clearFieldError("nameRequest");
                        setNameRequest(event.target.value);
                      }}
                      placeholder="Masukkan nama penyelenggara baru"
                      className="h-10 max-w-md rounded-xl text-xs"
                      maxLength={ORGANIZER_LIMITS.nameMax}
                    />
                    <Button variant="primary" size="sm" rounded="xl" onClick={requestNameChange} className="min-h-10">
                      Ajukan perubahan nama EO
                    </Button>
                  </div>
                </label>
                <p className="text-[11px] text-slate-400">
                  Wajib {ORGANIZER_LIMITS.nameMin}–{ORGANIZER_LIMITS.nameMax} karakter.
                </p>
                <InlineError message={fieldErrors.nameRequest} />
              </div>

              {saved.nameChange && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                  <div>
                    <span className="font-semibold">Pengajuan terbaru:</span>{" "}
                    <strong>{saved.nameChange.pengajuan}</strong>
                    <span className="ml-2 text-[11px] text-amber-700">({saved.nameChange.diajukanPada})</span>
                  </div>
                  <Badge variant="warning">Menunggu persetujuan Super Admin</Badge>
                </div>
              )}
            </div>
          </SectionCard>

          {/* 2. Pengajuan Perubahan Nama PIC */}
          <SectionCard
            id="pengajuan-nama-pic"
            title="Perubahan Nama Penanggung Jawab (PIC)"
            subtitle="Identitas penanggung jawab resmi pemilik akun penyelenggara."
          >
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                <p className="text-[11px] font-semibold text-slate-500">Nama PIC saat ini</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{saved.picName || "-"}</p>
              </div>

              <div className="space-y-1.5">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-slate-700">Nama penanggung jawab (PIC) baru</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      value={picNameRequest}
                      onChange={(event) => {
                        clearFieldError("picNameRequest");
                        setPicNameRequest(event.target.value);
                      }}
                      placeholder="Masukkan nama PIC baru sesuai identitas"
                      className="h-10 max-w-md rounded-xl text-xs"
                      maxLength={ORGANIZER_LIMITS.nameMax}
                    />
                    <Button variant="primary" size="sm" rounded="xl" onClick={requestPicNameChange} className="min-h-10">
                      Ajukan perubahan nama PIC
                    </Button>
                  </div>
                </label>
                <p className="text-[11px] text-slate-400">
                  Pastikan sesuai identitas resmi PIC. Nama lama tetap berlaku sampai disetujui Super Admin.
                </p>
                <InlineError message={fieldErrors.picNameRequest} />
              </div>

              {saved.picNameChange && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                  <div>
                    <span className="font-semibold">Pengajuan terbaru:</span>{" "}
                    <strong>{saved.picNameChange.pengajuan}</strong>
                    <span className="ml-2 text-[11px] text-amber-700">({saved.picNameChange.diajukanPada})</span>
                  </div>
                  <Badge variant="warning">Menunggu persetujuan Super Admin</Badge>
                </div>
              )}
            </div>
          </SectionCard>

          {/* 3. Pengajuan Perubahan Rekening Bank */}
          <SectionCard
            id="pengajuan-rekening"
            title="Perubahan Rekening Bank Pencairan"
            subtitle="Memerlukan verifikasi ulang akun dan persetujuan Super Admin. Penarikan dana terkunci sementara sampai rekening baru disetujui."
          >
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge variant={draft.bankVerification === BANK_VERIFICATION.TERVERIFIKASI ? "success" : "warning"}>
                {draft.bankVerification === BANK_VERIFICATION.TERVERIFIKASI ? "Rekening Terverifikasi" : draft.bankVerification || "Menunggu verifikasi"}
              </Badge>
              {draft.payoutLocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                  <Icon name="alert" className="h-3.5 w-3.5" /> Penarikan dana terkunci
                </span>
              )}
            </div>

            {!bankUnlocked ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div>
                  <p className="text-xs text-slate-500">Rekening pencairan saat ini</p>
                  <p className="mt-1 font-mono text-base font-bold tracking-wider text-slate-900 tabular-nums">
                    {maskedNumber(draft.bank?.number)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {draft.bank?.name || "Bank terdaftar"} • a.n. {draft.bank?.holder || saved.name || "-"}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <Button variant="primary" size="sm" rounded="xl" onClick={requestUnlock} className="min-h-10">
                    Verifikasi &amp; Ubah Rekening
                  </Button>
                  <InlineError message={fieldErrors["bank.unlock"]} />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-700">Nama bank</span>
                    <FormSelect
                      name="bank.name"
                      value={draft.bank?.name ?? ""}
                      onChange={(event) => setBank("name", event.target.value)}
                      placeholder="Pilih bank"
                      error={fieldErrors["bank.name"]}
                      options={BANK_OPTIONS.map((bank) => ({ value: bank.label, label: bank.label }))}
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-700">Nomor rekening baru</span>
                    <Input
                      inputMode="numeric"
                      value={draft.bank?.number ?? ""}
                      onChange={(event) => setBank("number", event.target.value.replace(/\D/g, ""))}
                      className="h-10 rounded-xl text-xs"
                    />
                    <InlineError message={fieldErrors["bank.number"]} />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-700">Nama pemilik rekening</span>
                    <Input
                      value={draft.bank?.holder ?? ""}
                      onChange={(event) => setBank("holder", event.target.value)}
                      className="h-10 rounded-xl text-xs"
                    />
                    <InlineError message={fieldErrors["bank.holder"]} />
                  </label>
                  {holderMismatch && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 sm:col-span-3">
                      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                      Nama pemilik rekening berbeda dari nama organisasi atau nama penanggung jawab. Peringatan ini tidak memblokir, tapi pastikan rekening memang milik penyelenggara.
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    rounded="xl"
                    onClick={() => {
                      setDraft((prev) => ({ ...prev, bank: saved.bank }));
                      setBankUnlocked(false);
                    }}
                  >
                    Batal
                  </Button>
                  <Button variant="primary" size="sm" rounded="xl" onClick={saveBankTab} className="min-h-10">
                    Ajukan Perubahan Rekening
                  </Button>
                </div>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ------------------------ Tahap E: Keamanan Akun ------------------------ */}
      {tab === "keamanan" && (
        <div className="space-y-6">
          <SectionCard
            title="Informasi Akun Login"
            subtitle="Akun ini dibuat dari email pendaftaran EO Anda dan digunakan untuk masuk ke Dashboard Penyelenggara."
          >
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-semibold text-slate-500">
                  Nama Akun / Organisasi
                </p>
                <p className="mt-1 font-bold text-slate-900">
                  {saved.name || actorName || "-"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">
                  Email Login
                </p>
                <p className="mt-1 font-mono font-bold text-slate-900 break-all">
                  {accountEmail || saved.email || "-"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">
                  Peran Akses
                </p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-brand-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Penyelenggara (EO)
                </span>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Ubah Kata Sandi"
            subtitle="Jika Anda baru pertama kali masuk memakai kata sandi sementara dari email aktivasi, segera ganti dengan kata sandi pribadi yang kuat."
          >
            {session?.mustChangePassword && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold">
                    Anda masih menggunakan kata sandi sementara
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
                    Masukkan kata sandi sementara yang dikirim melalui email pada
                    kolom &ldquo;Kata sandi saat ini&rdquo;, lalu buat kata sandi
                    baru minimal 8 karakter.
                  </p>
                </div>
              </div>
            )}

            <form
              id="eo-change-password-form"
              onSubmit={savePasswordTab}
              noValidate
              className="max-w-xl space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="eo-current-password"
                  className="text-xs font-bold text-slate-700"
                >
                  Kata sandi saat ini
                </label>
                <div className="relative">
                  <Input
                    id="eo-current-password"
                    type={showCurrentPw ? "text" : "password"}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => {
                      clearFieldError("currentPassword");
                      setCurrentPassword(event.target.value);
                    }}
                    placeholder="Masukkan kata sandi saat ini / sementara"
                    className="h-11 rounded-xl pr-10 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label={
                      showCurrentPw
                        ? "Sembunyikan kata sandi saat ini"
                        : "Tampilkan kata sandi saat ini"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    {showCurrentPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <InlineError message={fieldErrors.currentPassword} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="eo-new-password"
                    className="text-xs font-bold text-slate-700"
                  >
                    Kata sandi baru
                  </label>
                  <div className="relative">
                    <Input
                      id="eo-new-password"
                      type={showNewPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => {
                        clearFieldError("newPassword");
                        setNewPassword(event.target.value);
                      }}
                      placeholder="Minimal 8 karakter"
                      className="h-11 rounded-xl pr-10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={
                        showNewPw
                          ? "Sembunyikan kata sandi baru"
                          : "Tampilkan kata sandi baru"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      {showNewPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <InlineError message={fieldErrors.newPassword} />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="eo-confirm-password"
                    className="text-xs font-bold text-slate-700"
                  >
                    Konfirmasi kata sandi baru
                  </label>
                  <div className="relative">
                    <Input
                      id="eo-confirm-password"
                      type={showConfirmPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => {
                        clearFieldError("confirmPassword");
                        setConfirmPassword(event.target.value);
                      }}
                      placeholder="Ulangi kata sandi baru"
                      className="h-11 rounded-xl pr-10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={
                        showConfirmPw
                          ? "Sembunyikan konfirmasi kata sandi"
                          : "Tampilkan konfirmasi kata sandi"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirmPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <InlineError message={fieldErrors.confirmPassword} />
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                Gunakan kombinasi minimal 8 karakter berupa huruf besar, huruf
                kecil, angka, dan simbol agar akun penyelenggara tetap aman.
              </p>

              <div className="pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  rounded="xl"
                  isLoading={savingPassword}
                  leftIcon={<KeyRound className="h-4 w-4" />}
                >
                  Simpan Kata Sandi Baru
                </Button>
              </div>
            </form>
          </SectionCard>
        </div>
      )}

      {/* ------------------------------ OTP Modal ------------------------------ */}
      {otpOpen && (
        <div className="fixed inset-0 z-110 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">Verifikasi Ulang</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Langkah verifikasi tambahan. Kode dikirim ke email akun {accountEmail || saved.email}. Masukkan 6 digit kode.
                </p>
              </div>
              <button type="button" onClick={() => setOtpOpen(false)} aria-label="Tutup verifikasi" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100">
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 rounded-xl border border-dashed border-brand-200 bg-brand-50/60 p-3 text-center text-xs text-brand-800">
              {/* OTP tiruan sementara. TODO(backend): kirim kode ke email akun; jangan tampilkan di UI. */}
              Kode demo (sementara, belum dikirim email): <strong className="tracking-widest">{otpCode}</strong>
            </div>
            <Input
              inputMode="numeric"
              value={otp}
              onChange={(event) => { clearFieldError("otp"); setOtp(event.target.value.replace(/\D/g, "").slice(0, 6)); }}
              placeholder="000000"
              className="mt-4 h-12 text-center text-lg tracking-[0.5em]"
              aria-label="Kode verifikasi"
            />
            <InlineError message={fieldErrors.otp} />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" rounded="xl" onClick={() => setOtpOpen(false)}>Batal</Button>
              <Button variant="primary" rounded="xl" onClick={verifyOtp} disabled={otp.length !== 6}>Verifikasi</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TabSaveBar({ dirty, label, onSave, saveDisabled = false, onPublic }) {
  return (
    <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-lg shadow-slate-900/5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
      <div
        className={`inline-flex items-center gap-2 text-xs font-bold ${
          dirty ? "text-amber-700" : "text-emerald-700"
        }`}
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            dirty ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
          }`}
        >
          <Icon name={dirty ? "alert" : "check"} className="h-3.5 w-3.5" />
        </span>
        <span>
          {dirty ? "Perubahan belum disimpan" : "Semua perubahan tersimpan"}
        </span>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        {onPublic && (
          <Button
            variant="outline"
            size="sm"
            rounded="xl"
            onClick={onPublic}
            className="w-full min-h-10 justify-center sm:w-auto"
            leftIcon={<Icon name="eye" className="h-4 w-4" />}
          >
            Lihat tampilan publik
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          rounded="xl"
          onClick={onSave}
          disabled={saveDisabled}
          className="w-full min-h-10 justify-center sm:w-auto"
        >
          {label}
        </Button>
      </div>
    </div>
  );
}
