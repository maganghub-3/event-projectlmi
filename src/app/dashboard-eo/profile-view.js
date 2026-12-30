"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";
import {
  getSession,
  getSessionSnapshot,
  saveSession,
  saveUserAvatar,
  subscribeSession,
} from "@/lib/session";
import { organizerSlug } from "@/lib/slug";
import {
  BANK_OPTIONS,
  BANK_VERIFICATION,
  DEFAULT_PROFILE_TAB,
  ORGANIZER_LIMITS,
  PROFILE_TABS,
  PUBLIC_BASE_URL,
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
  validateLogoUrl,
  validateOrganizerName,
  validateOrganizerSlug,
  validatePublicContact,
  validateSocials,
} from "@/lib/organizer-profile-validation";
import {
  getPrivateDocument,
  savePrivateDocument,
} from "@/lib/document-store";
import {
  syncEoBankToAdmin,
  syncEoDocumentsToAdmin,
} from "@/features/organizers/registration-service";
import {
  getDocumentPreview,
  getPengajuanPerubahanList,
  getPenyelenggaraById,
  syncCurrentUserProfileMeta,
  updatePenyelenggaraProfile,
} from "@/features/organizers/api";
import { invalidatePublicEventsCache } from "@/features/events/api";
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
import ProfileCompletenessCard from "./profil/_components/profile-completeness-card";
import PublicProfileTab from "./profil/_components/public-profile-tab";
import VerificationTab from "./profil/_components/verification-tab";
import BankAccountTab from "./profil/_components/bank-account-tab";
import ChangeRequestsTab from "./profil/_components/change-requests-tab";
import SecurityTab from "./profil/_components/security-tab";
import {
  dataUrlToBlob,
  pick,
  readAsDataURL,
  today,
} from "./profil/_components/profile-ui";

const getServerSession = () => null;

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

// Titik sambung notifikasi email (mis. perubahan rekening). Lihat TODO backend.
async function notifyBankChangeByEmail({ email, name }) {
  // TODO(backend): kirim email ke EO pemilik bahwa rekening berubah dan
  // penarikan dana terkunci sampai verifikasi ulang.
  return { queued: Boolean(email), to: email || null, name: name || null };
}

export default function ProfileView({
  ownerId,
  actorName,
  accountEmail = "",
  initialTab,
}) {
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
  const [tab, setTab] = useState(() =>
    normalizeProfileTab(initialTab || DEFAULT_PROFILE_TAB)
  );
  const [slugManual, setSlugManual] = useState(
    Boolean(initial.slug) && initial.slug !== slugifyOrganizer(initial.name || "")
  );
  const [otpOpen, setOtpOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [bankUnlocked, setBankUnlocked] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [nameRequest, setNameRequest] = useState("");
  const [picNameRequest, setPicNameRequest] = useState("");
  const [securityDirty, setSecurityDirty] = useState(false);
  const [savingProfil, setSavingProfil] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [changeRequests, setChangeRequests] = useState([]);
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
  const [otpCode] = useState(() =>
    String(Math.floor(100000 + Math.random() * 900000))
  );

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

  const dirtyByTab = {
    profil: profilDirty,
    verifikasi: verifikasiDirty,
    rekening: false,
    perubahan: perubahanDirty,
    keamanan: securityDirty,
  };
  const hasDirty = profilDirty || verifikasiDirty || perubahanDirty || securityDirty;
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
        const [remote, remoteRequests] = await Promise.all([
          getPenyelenggaraById(numericId),
          getPengajuanPerubahanList().catch(() => []),
        ]);
        if (!active) return;
        setChangeRequests(Array.isArray(remoteRequests) ? remoteRequests : []);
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
          error:
            err?.message || "Gagal menyinkronkan profil penyelenggara dari server.",
        });
      }
    }

    loadRemoteOrganizer();
    return () => {
      active = false;
    };
  }, [ownerId, reloadNonce]);

  /* --------------------------- Field helpers ------------------------------- */
  const clearFieldError = useCallback((key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const failField = (key, message) => {
    setFieldErrors((prev) => ({ ...prev, [key]: message }));
    return false;
  };

  const setField = (key, value) => {
    clearFieldError(key);
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !slugManual) {
        next.slug = slugifyOrganizer(String(value || ""));
      }
      return next;
    });
  };

  const setSocial = (key, value) => {
    clearFieldError(key);
    setDraft((prev) => ({
      ...prev,
      socials: { ...(prev.socials || {}), [key]: value },
    }));
  };

  const setBank = (key, value) => {
    clearFieldError(`bank.${key}`);
    setDraft((prev) => ({
      ...prev,
      bank: { ...(prev.bank || {}), [key]: value },
    }));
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.history.replaceState(window.history.state, "", currentUrlForTab(tab));
  }, [tab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const next = normalizeProfileTab(
        new URLSearchParams(window.location.search).get("tab")
      );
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

  /* ----------------------------- Profil Publik ----------------------------- */
  const saveProfilTab = async () => {
    setFieldErrors({});
    let ok = true;

    const name = verified ? saved.name : draft.name?.trim() || "";
    const nameError = validateOrganizerName(name);
    if (nameError) ok = failField("name", nameError);

    const slug = String(draft.slug || slugifyOrganizer(name)).trim().toLowerCase();
    const slugError = validateOrganizerSlug(slug, {
      taken: takenOrganizerSlugs(effectiveOwnerId),
    });
    if (slugError) ok = failField("slug", slugError);

    const descError = validateDescription(draft.description || "");
    if (descError) ok = failField("description", descError);

    const logoUrl = String(draft.logo || "").trim();
    if (!draft.logoData && logoUrl) {
      const logoUrlError = validateLogoUrl(logoUrl);
      if (logoUrlError) ok = failField("logo", logoUrlError);
    }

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

    const slugChangedNow = slug !== (saved.slug || slugifyOrganizer(saved.name));
    if (slugChangedNow && hasPublishedEvents(effectiveOwnerId)) {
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
      name,
      picName: verified ? saved.picName : String(draft.picName || "").trim(),
      slug,
      logo: String(draft.logo || "").trim(),
      description: String(draft.description || "").trim(),
      kota: draft.kota.trim(),
      publicEmail: String(draft.publicEmail || "").trim(),
      whatsapp: normalizeWhatsapp(draft.whatsapp),
      socials: normalizeSocials(draft.socials || {}),
    };

    const hasLocalOnlyLogo = String(nextProfile.logoData || "").startsWith("data:");

    const numericId = Number(effectiveOwnerId);
    if (Number.isInteger(numericId) && numericId > 0) {
      setSavingProfil(true);
      try {
        // Jangan kirim field `nama` jika EO sudah terverifikasi / nama tidak berubah
        // agar backend PR #12 tidak menganggapnya sebagai pengajuan perubahan data sensitif.
        // TODO (Backend): Setelah `POST /api/penyelenggara/[id]/logo` tersedia
        // (lihat docs/backend-eo-logo-upload.md), unggah file biner logo ke endpoint
        // tersebut dan simpan URL pendeknya ke `nextProfile.logo`.
        const directPayload = {
          deskripsi: nextProfile.description,
          emailKontak: nextProfile.publicEmail,
          teleponKontak: nextProfile.whatsapp,
          website: nextProfile.socials?.website || null,
          kota: nextProfile.kota,
          kategoriAcaraUtama: mapCategoryIdsToBackendLabel(nextProfile.kategori),
          logo: nextProfile.logoData || nextProfile.logo,
        };
        if (!verified && nextProfile.name !== saved.name) {
          directPayload.nama = nextProfile.name;
        }
        await updatePenyelenggaraProfile(numericId, directPayload);
        invalidatePublicEventsCache();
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

    if (hasLocalOnlyLogo && Number.isInteger(numericId) && numericId > 0) {
      commit(nextProfile, "");
      notify.warning(
        "Profil publik tersimpan ke server, namun file logo dari perangkat hanya tersimpan lokal di browser ini karena endpoint upload logo backend belum tersedia. Isi URL logo publik agar logo tampil di server."
      );
      return;
    }

    commit(nextProfile, "Profil publik berhasil disimpan.");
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
          .drawImage(
            image,
            (image.width - side) / 2,
            (image.height - side) / 2,
            side,
            side,
            0,
            0,
            size,
            size
          );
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
        const ratio = image.width / image.height;
        if (image.width <= image.height) {
          notify.warning("Banner dengan rasio lebar (disarankan 3:1) tampil lebih baik.");
        } else if (Math.abs(ratio - 3) > 1.5) {
          notify.info("Rasio banner disarankan 3:1.");
        }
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

  /* ------------------------- Verifikasi & Dokumen -------------------------- */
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
        ownerId: effectiveOwnerId,
        documentId: doc.id,
        requesterId: effectiveOwnerId,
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
      organizerId: effectiveOwnerId,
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
    savePrivateDocument({
      ownerId: effectiveOwnerId,
      documentId: docId,
      file,
      dataUrl,
      actor: actorName,
      uploadedAt: today(),
    });

    setDraft((prev) => {
      const documents = prev.documents || [];
      const required = buildDocumentList(prev).find((doc) => doc.id === docId);
      const existing = documents.find((doc) => doc.id === docId);
      const nextDoc = {
        id: docId,
        label: existing?.label || required?.label || "Dokumen",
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
      isAdmin: false,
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

  /* -------------------------- Pengajuan Perubahan -------------------------- */
  const refreshChangeRequests = useCallback(async () => {
    try {
      const list = await getPengajuanPerubahanList();
      setChangeRequests(Array.isArray(list) ? list : []);
    } catch {
      // Abaikan jika gagal menyegarkan riwayat pengajuan.
    }
  }, []);

  const hasPendingRemoteRequest = useMemo(
    () => changeRequests.some((req) => req?.status === "MENUNGGU"),
    [changeRequests]
  );

  const requestNameChange = async () => {
    clearFieldError("nameRequest");
    const requested = nameRequest.trim();
    const error = validateOrganizerName(requested);
    if (error) return failField("nameRequest", error);
    if (requested === saved.name) {
      return failField("nameRequest", "Nama baru sama dengan nama saat ini.");
    }
    if (hasPendingRemoteRequest) {
      return failField(
        "nameRequest",
        "Masih ada pengajuan perubahan yang menunggu persetujuan Super Admin."
      );
    }

    const numericId = Number(effectiveOwnerId);
    if (Number.isInteger(numericId) && numericId > 0) {
      setSubmittingRequest(true);
      try {
        const res = await updatePenyelenggaraProfile(numericId, { nama: requested });
        await refreshChangeRequests();
        setNameRequest("");
        notify.success(
          res?.message ||
            "Pengajuan perubahan nama penyelenggara dikirim ke Super Admin. Nama lama tetap tampil sampai disetujui."
        );
      } catch (err) {
        if (err?.status === 409) {
          await refreshChangeRequests();
        }
        failField(
          "nameRequest",
          err?.message || "Gagal mengirim pengajuan perubahan nama penyelenggara."
        );
      } finally {
        setSubmittingRequest(false);
      }
      return;
    }

    commit(
      {
        ...saved,
        nameChange: {
          pengajuan: requested,
          diajukanPada: today(),
          status: "MENUNGGU_PERSETUJUAN",
        },
      },
      "Pengajuan perubahan nama penyelenggara dikirim ke Super Admin. Nama lama tetap tampil sampai disetujui."
    );
    setNameRequest("");
  };

  const requestPicNameChange = async () => {
    clearFieldError("picNameRequest");
    const requested = picNameRequest.trim();
    const error = validateOrganizerName(requested);
    if (error) return failField("picNameRequest", error);
    if (requested === saved.picName) {
      return failField("picNameRequest", "Nama PIC baru sama dengan nama PIC saat ini.");
    }

    const agreed = await notify.confirm({
      title: "Perbarui Nama Penanggung Jawab (PIC)?",
      text: `Nama PIC akan diperbarui menjadi "${requested}" pada akun Anda.`,
      confirmText: "Ya, perbarui",
      cancelText: "Batal",
    });
    if (!agreed) return;

    setSubmittingRequest(true);
    try {
      await syncCurrentUserProfileMeta({ nama: requested });
      commit(
        {
          ...saved,
          picName: requested,
          picNameChange: null,
        },
        "Nama Penanggung Jawab (PIC) berhasil diperbarui."
      );
      setPicNameRequest("");
    } catch (err) {
      failField(
        "picNameRequest",
        err?.message || "Gagal memperbarui nama penanggung jawab (PIC)."
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const requestUnlockBank = () => {
    if (!accountEmail) {
      return failField("otp", "Email akun tidak ditemukan untuk verifikasi.");
    }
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
    if (!bankUnlocked) {
      return failField(
        "bank.unlock",
        "Verifikasi ulang diperlukan sebelum mengubah rekening."
      );
    }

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

    const bank = BANK_OPTIONS.find(
      (option) => option.id === name || option.label === name
    );
    if (bank && number.length !== bank.length) {
      return failField(
        "bank.number",
        `Nomor rekening ${bank.label} harus ${bank.length} digit.`
      );
    }

    const changed =
      name !== saved.bank?.name ||
      number !== saved.bank?.number ||
      holder !== saved.bank?.holder;

    if (!changed) {
      setBankUnlocked(false);
      notify.info("Tidak ada perubahan pada data rekening bank.");
      return;
    }

    if (hasPendingRemoteRequest) {
      return failField(
        "bank.unlock",
        "Masih ada pengajuan perubahan yang menunggu persetujuan Super Admin."
      );
    }

    const agreed = await notify.confirm({
      title: "Ajukan perubahan rekening pencairan?",
      text:
        `Rekening akan diajukan menjadi ${name} ${maskBankNumber(number)} atas nama ${holder}. ` +
        "Perubahan memerlukan persetujuan Super Admin. Rekening lama tetap berlaku sampai disetujui.",
      confirmText: "Ya, ajukan perubahan",
      cancelText: "Batal",
      danger: true,
    });
    if (!agreed) return;

    const numericId = Number(effectiveOwnerId);
    if (Number.isInteger(numericId) && numericId > 0) {
      setSubmittingRequest(true);
      try {
        const res = await updatePenyelenggaraProfile(numericId, {
          namaBank: name,
          nomorRekening: number,
          namaPemilikRekening: holder,
        });
        await refreshChangeRequests();
        setDraft((prev) => ({ ...prev, bank: saved.bank }));
        setBankUnlocked(false);
        notify.success(
          res?.message ||
            "Perubahan rekening diajukan dan menunggu persetujuan Super Admin."
        );
      } catch (err) {
        if (err?.status === 409) {
          await refreshChangeRequests();
        }
        notify.error(
          err?.message || "Gagal mengirim pengajuan perubahan rekening bank."
        );
      } finally {
        setSubmittingRequest(false);
      }
      return;
    }

    const entry = {
      id: `BH-${++historyIdRef.current}-${Date.now()}`,
      date: today(),
      actor: actorName || saved.picName || saved.name,
      note: "Pengajuan perubahan rekening dikirim ke Super Admin",
      bank: name,
      maskedNumber: maskBankNumber(number),
    };

    const next = {
      ...draft,
      bank: { ...draft.bank, name, number, holder },
      bankVerification: BANK_VERIFICATION.MENUNGGU,
      payoutLocked: true,
      bankHistory: [entry, ...(draft.bankHistory || [])],
    };

    commit(
      next,
      "Perubahan rekening diajukan ke Super Admin. Penarikan dana terkunci sampai disetujui."
    );
    setBankUnlocked(false);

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
    await notifyBankChangeByEmail({ email: accountEmail, name: saved.name });
  };

  /* ---------------------------- Kelengkapan ------------------------------- */
  const completenessChecklist = [
    {
      id: "name",
      label: "Nama penyelenggara",
      done: Boolean(draft.name?.trim()),
      tab: "profil",
      targetId: "profil-field-name",
    },
    {
      id: "slug",
      label: "Alamat halaman (slug)",
      done: Boolean(draft.slug?.trim()),
      tab: "profil",
      targetId: "profil-field-slug",
    },
    {
      id: "description",
      label: "Deskripsi organisasi",
      done: Boolean(draft.description?.trim()),
      tab: "profil",
      targetId: "profil-field-description",
    },
    {
      id: "kota",
      label: "Kota / domisili",
      done: Boolean(draft.kota?.trim()),
      tab: "profil",
      targetId: "profil-field-kota",
    },
    {
      id: "kategori",
      label: "Kategori acara utama",
      done: Boolean((draft.kategori || []).length),
      tab: "profil",
      targetId: "profil-field-kategori",
    },
    {
      id: "logo",
      label: "Logo penyelenggara",
      done: Boolean(draft.logoData || draft.logo),
      tab: "profil",
      targetId: "profil-field-logo",
    },
    {
      id: "banner",
      label: "Banner halaman profil",
      done: Boolean(draft.bannerData || draft.banner),
      tab: "profil",
      targetId: "profil-field-banner",
    },
    {
      id: "contact",
      label: "Kontak publik (Email atau WhatsApp)",
      done: Boolean(draft.publicEmail?.trim() || draft.whatsapp?.trim()),
      tab: "profil",
      targetId: "profil-section-kontak",
    },
    {
      id: "socials",
      label: "Media sosial atau website",
      done: Boolean(
        draft.socials?.instagram || draft.socials?.tiktok || draft.socials?.website
      ),
      tab: "profil",
      targetId: "profil-section-medsos",
    },
    {
      id: "verified",
      label: "Verifikasi penyelenggara",
      done: verified,
      tab: "verifikasi",
      targetId: "profil-section-verifikasi",
    },
  ];

  const jumpToCompletenessItem = async (item) => {
    if (!item) return;
    if (item.tab && item.tab !== tab) {
      await goToTab(item.tab);
    }
    if (typeof window === "undefined") return;
    window.setTimeout(() => {
      const target = document.getElementById(item.targetId);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      const focusable = target.querySelector(
        "input:not([type='hidden']):not([readonly]), textarea:not([readonly]), button"
      );
      if (focusable && typeof focusable.focus === "function") {
        focusable.focus({ preventScroll: true });
      }
    }, 80);
  };

  const documentList = useMemo(() => buildDocumentList(draft), [draft]);
  const slugPreview = String(
    draft.slug || slugifyOrganizer(draft.name) || ""
  ).toLowerCase();
  const publicPrefix =
    typeof window !== "undefined"
      ? `${window.location.origin}/penyelenggara`
      : PUBLIC_BASE_URL;
  const slugChanged = slugPreview !== (saved.slug || slugifyOrganizer(saved.name));
  const publicHref = `/penyelenggara/${
    saved.slug || organizerSlug(saved.name || "organisasi")
  }`;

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

      <ProfileCompletenessCard
        checklist={completenessChecklist}
        activeTab={tab}
        publicHref={publicHref}
        onSelectItem={jumpToCompletenessItem}
      />

      {/* Tab bar */}
      <div
        role="tablist"
        aria-label="Pengaturan profil penyelenggara"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {PROFILE_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => goToTab(item.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition cursor-pointer ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {item.label}
              {dirtyByTab[item.id] && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    active ? "bg-white" : "bg-amber-500"
                  }`}
                  title="Perubahan belum disimpan"
                />
              )}
            </button>
          );
        })}
      </div>

      {tab === "profil" && (
        <PublicProfileTab
          ownerId={effectiveOwnerId}
          accountEmail={accountEmail}
          draft={draft}
          saved={saved}
          verified={verified}
          slugPreview={slugPreview}
          slugChanged={slugChanged}
          publicPrefix={publicPrefix}
          fieldErrors={fieldErrors}
          profilDirty={profilDirty}
          savingProfil={savingProfil}
          onSetField={setField}
          onSetSocial={setSocial}
          onSetSlugManual={setSlugManual}
          onLogoFile={handleLogoFile}
          onBannerFile={handleBannerFile}
          onSave={saveProfilTab}
          onOpenPublic={() => window.open(publicHref, "_blank", "noopener,noreferrer")}
        />
      )}

      {tab === "verifikasi" && (
        <VerificationTab
          accountEmail={accountEmail}
          draft={draft}
          saved={saved}
          verificationBadge={verificationBadge}
          documentList={documentList}
          fieldErrors={fieldErrors}
          verifikasiDirty={verifikasiDirty}
          onSetField={setField}
          onViewDocument={viewDocument}
          onDocumentFile={handleDocumentFile}
          onSave={saveVerifikasiTab}
        />
      )}

      {tab === "rekening" && (
        <BankAccountTab
          draft={draft}
          saved={saved}
          verified={verified}
          remoteSyncState={remoteSyncState}
          onGoToChangeRequests={() => goToTab("perubahan")}
        />
      )}

      {tab === "perubahan" && (
        <ChangeRequestsTab
          accountEmail={accountEmail}
          draft={draft}
          saved={saved}
          fieldErrors={fieldErrors}
          nameRequest={nameRequest}
          picNameRequest={picNameRequest}
          bankUnlocked={bankUnlocked}
          holderMismatch={holderMismatch}
          otpOpen={otpOpen}
          otp={otp}
          otpCode={otpCode}
          changeRequests={changeRequests}
          hasPendingRequest={hasPendingRemoteRequest}
          submittingRequest={submittingRequest}
          onClearFieldError={clearFieldError}
          onChangeNameRequest={setNameRequest}
          onChangePicNameRequest={setPicNameRequest}
          onSubmitNameChange={requestNameChange}
          onSubmitPicNameChange={requestPicNameChange}
          onRequestUnlockBank={requestUnlockBank}
          onSetBank={setBank}
          onCancelBankEdit={() => {
            setDraft((prev) => ({ ...prev, bank: saved.bank }));
            setBankUnlocked(false);
          }}
          onSaveBank={saveBankTab}
          onChangeOtp={setOtp}
          onCloseOtp={() => setOtpOpen(false)}
          onVerifyOtp={verifyOtp}
        />
      )}

      {tab === "keamanan" && (
        <SecurityTab
          saved={saved}
          actorName={actorName}
          accountEmail={accountEmail}
          session={session}
          onDirtyChange={setSecurityDirty}
        />
      )}
    </div>
  );
}
