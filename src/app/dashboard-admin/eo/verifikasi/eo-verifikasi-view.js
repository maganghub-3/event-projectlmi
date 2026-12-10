"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Inbox,
  Search,
  X,
  XCircle,
} from "lucide-react";
import Button from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableRow,
  DataTableTh,
  StatusBadge,
} from "@/components/table";
import DocumentPreviewModal from "@/components/eo/document-preview-modal";
import notify from "@/lib/sweetalert";
import {
  EO_JENIS_FILTER_OPTIONS,
  EO_JENIS_LABELS,
} from "@/constants/eo-applications";
import {
  appendAuditLog,
  useAdminStore,
} from "@/data/admin-dashboard-store";
import { markSidebarTaskCompletedMock } from "@/features/admin/api";
import { refreshSidebarCounts } from "@/features/admin/sidebar-counts-context";

const VERIF_STATUS_META = {
  MENUNGGU: { label: "Menunggu verifikasi", tone: "warning" },
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  DITANGGUHKAN: { label: "Ditangguhkan", tone: "danger" },
  BELUM: { label: "Belum diajukan", tone: "neutral" },
};

const DOC_STATUS_META = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "success" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warning" },
  DITOLAK: { label: "Ditolak", tone: "danger" },
  BELUM_DIUNGGAH: { label: "Belum diunggah", tone: "neutral" },
};

const STATUS_TABS = [
  { id: "MENUNGGU", label: "Menunggu verifikasi" },
  { id: "TERVERIFIKASI", label: "Terverifikasi" },
  { id: "DITANGGUHKAN", label: "Ditangguhkan" },
  { id: "ALL", label: "Semua" },
];

export default function EoVerifikasiView() {
  const { data, update } = useAdminStore();
  const [activeTab, setActiveTab] = useState("MENUNGGU");
  const [search, setSearch] = useState("");
  const [jenisFilter, setJenisFilter] = useState("ALL");

  const [inspectEoId, setInspectEoId] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [docRejectTarget, setDocRejectTarget] = useState(null);
  const [docRejectReason, setDocRejectReason] = useState("");

  const organizers = data.organizers || [];
  const inspectEo = organizers.find((o) => o.id === inspectEoId) || null;

  const query = search.trim().toLowerCase();
  const baseFiltered = organizers.filter((eo) => {
    if (query) {
      const match =
        eo.name.toLowerCase().includes(query) ||
        eo.picName.toLowerCase().includes(query) ||
        eo.city.toLowerCase().includes(query);
      if (!match) return false;
    }
    if (jenisFilter !== "ALL" && eo.jenis !== jenisFilter) return false;
    return true;
  });

  const tabCounts = {
    MENUNGGU: baseFiltered.filter((o) => o.statusVerifikasi === "MENUNGGU").length,
    TERVERIFIKASI: baseFiltered.filter((o) => o.statusVerifikasi === "TERVERIFIKASI").length,
    DITANGGUHKAN: baseFiltered.filter((o) => o.statusVerifikasi === "DITANGGUHKAN").length,
    ALL: baseFiltered.length,
  };

  const rows =
    activeTab === "ALL"
      ? baseFiltered
      : baseFiltered.filter((o) => o.statusVerifikasi === activeTab);

  const hasActiveFilters = Boolean(query || jenisFilter !== "ALL");

  const handleApproveSingleDoc = (eo, doc) => {
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              documents: item.documents.map((d) =>
                d.id === doc.id ? { ...d, status: "TERVERIFIKASI", alasan: "" } : d
              ),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "VERIFIKASI_DOKUMEN",
        entity: "DokumenPenyelenggara",
        target: `${eo.name} — ${doc.label}`,
        detail: `Dokumen "${doc.label}" (${doc.file}) dinyatakan valid.`,
      }),
    }));
    if (previewDoc?.id === doc.id) {
      setPreviewDoc({ ...doc, status: "TERVERIFIKASI", rejectReason: "" });
    }
    notify.success(`Berkas "${doc.label}" disetujui.`);
  };

  const handleConfirmRejectDoc = (e) => {
    e.preventDefault();
    if (!docRejectTarget) return;
    const reason = docRejectReason.trim();
    if (!reason) {
      notify.error("Masukkan alasan penolakan berkas terlebih dahulu.");
      return;
    }
    const { eo, doc } = docRejectTarget;
    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              documents: item.documents.map((d) =>
                d.id === doc.id ? { ...d, status: "DITOLAK", alasan: reason } : d
              ),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "TOLAK_DOKUMEN",
        entity: "DokumenPenyelenggara",
        target: `${eo.name} — ${doc.label}`,
        detail: `Menolak berkas "${doc.label}": ${reason}`,
      }),
    }));
    if (previewDoc?.id === doc.id) {
      setPreviewDoc({ ...doc, status: "DITOLAK", rejectReason: reason });
    }
    setDocRejectTarget(null);
    setDocRejectReason("");
    notify.warning(`Berkas "${doc.label}" ditolak.`);
  };

  const handleApproveEo = async (eo) => {
    const ok = await notify.confirm({
      title: "Verifikasi Dokumen EO?",
      text: `Seluruh dokumen "${eo.name}" akan dinyatakan terverifikasi dan lencana EO Terverifikasi diaktifkan.`,
      confirmText: "Ya, Verifikasi EO",
      cancelText: "Batal",
    });
    if (!ok) return;

    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              statusVerifikasi: "TERVERIFIKASI",
              status: "AKTIF",
              documents: item.documents.map((d) => ({
                ...d,
                status: "TERVERIFIKASI",
                alasan: "",
              })),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "VERIFIKASI_EO",
        entity: "Penyelenggara",
        target: eo.name,
        detail: `Menyetujui seluruh dokumen verifikasi EO ${eo.name}.`,
      }),
    }));
    if (eo.statusVerifikasi === "MENUNGGU") {
      markSidebarTaskCompletedMock("eoDokumen");
      refreshSidebarCounts();
    }
    setInspectEoId(null);
    notify.success(`${eo.name} berhasil diverifikasi.`);
  };

  const handleSuspendEo = async (eo) => {
    const ok = await notify.confirm({
      title: "Tolak & Tangguhkan EO?",
      text: `Status verifikasi "${eo.name}" akan diubah menjadi Ditangguhkan hingga EO memperbarui berkas yang diminta.`,
      confirmText: "Ya, Tangguhkan",
      cancelText: "Batal",
      danger: true,
    });
    if (!ok) return;

    update((prev) => ({
      ...prev,
      organizers: prev.organizers.map((item) =>
        item.id === eo.id
          ? {
              ...item,
              statusVerifikasi: "DITANGGUHKAN",
              documents: item.documents.map((d) =>
                d.status === "MENUNGGU_VERIFIKASI"
                  ? { ...d, status: "DITOLAK", alasan: "Berkas perlu diperbarui ulang." }
                  : d
              ),
            }
          : item
      ),
      auditLogs: appendAuditLog(prev, {
        action: "TOLAK_VERIFIKASI_EO",
        entity: "Penyelenggara",
        target: eo.name,
        detail: `Menangguhkan verifikasi dokumen EO ${eo.name}.`,
      }),
    }));
    if (eo.statusVerifikasi === "MENUNGGU") {
      markSidebarTaskCompletedMock("eoDokumen");
      refreshSidebarCounts();
    }
    setInspectEoId(null);
    notify.warning(`Verifikasi dokumen ${eo.name} ditangguhkan.`);
  };

  return (
    <section aria-label="Verifikasi Dokumen Penyelenggara" className="space-y-4">
      {/* Tab Status */}
      <div
        role="tablist"
        aria-label="Filter status verifikasi dokumen"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200/90 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
      >
        {STATUS_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 cursor-pointer ${
                isSelected
                  ? "bg-brand-700 text-white shadow-2xs"
                  : "border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-950"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {tabCounts[tab.id] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter & Pencarian */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama EO, PIC, atau kota..."
              aria-label="Cari penyelenggara"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-8 text-xs font-medium text-slate-900 placeholder:text-slate-500 outline-none focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/25"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Bersihkan pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="w-full sm:w-44">
            <FormSelect
              name="verifJenisFilter"
              value={jenisFilter}
              onValueChange={setJenisFilter}
              options={EO_JENIS_FILTER_OPTIONS}
              aria-label="Filter jenis EO"
              triggerClassName="h-10 rounded-xl border-slate-300 text-xs text-slate-800"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs sm:justify-end">
          <span className="font-semibold text-slate-700 tabular-nums">
            {rows.length} penyelenggara
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setJenisFilter("ALL");
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-brand-700 hover:bg-brand-50 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Hapus filter</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabel Verifikasi Dokumen */}
      <DataTable
        caption="Daftar pemeriksaan dan pembaruan dokumen penyelenggara (EO)"
        tableClassName="min-w-170"
      >
        <DataTableHead>
          <tr>
            <DataTableTh stickyLeft className="px-4">
              Organisasi
            </DataTableTh>
            <DataTableTh>PIC</DataTableTh>
            <DataTableTh align="center">Berkas Terverifikasi</DataTableTh>
            <DataTableTh>Status</DataTableTh>
            <DataTableTh className="hidden md:table-cell">Diajukan</DataTableTh>
            <DataTableTh align="right" className="px-4">
              Aksi
            </DataTableTh>
          </tr>
        </DataTableHead>

        <DataTableBody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-6 py-14 text-center">
                <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                    <Inbox className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    Tidak ada antrean dokumen pada tab ini.
                  </p>
                  <p className="text-xs text-slate-600">
                    Pembaruan berkas KYC dari penyelenggara aktif akan muncul di sini.
                  </p>
                </div>
              </td>
            </tr>
          ) : (
            rows.map((eo) => {
              const totalDocs = (eo.documents || []).length;
              const verifiedCount = (eo.documents || []).filter(
                (d) => d.status === "TERVERIFIKASI"
              ).length;
              const allValid = totalDocs > 0 && verifiedCount >= totalDocs;
              const statusMeta =
                VERIF_STATUS_META[eo.statusVerifikasi] || VERIF_STATUS_META.BELUM;
              const subtitle = `${EO_JENIS_LABELS[eo.jenis] || eo.jenis} · ${eo.city}`;

              return (
                <DataTableRow
                  key={eo.id}
                  interactive
                  onClick={() => setInspectEoId(eo.id)}
                >
                  <DataTableCell stickyLeft className="max-w-56 px-4">
                    <p
                      title={eo.name}
                      className="truncate font-bold text-slate-900 group-hover:text-brand-700"
                    >
                      {eo.name}
                    </p>
                    <p title={subtitle} className="mt-0.5 truncate text-[11px] text-slate-600">
                      {subtitle}
                    </p>
                  </DataTableCell>
                  <DataTableCell className="max-w-40">
                    <span title={eo.picName} className="block truncate font-medium text-slate-800">
                      {eo.picName}
                    </span>
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap text-center tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        allValid ? "text-emerald-800" : "text-amber-800"
                      }`}
                    >
                      {allValid ? (
                        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                      ) : (
                        <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {verifiedCount}/{totalDocs}
                      </span>
                    </span>
                  </DataTableCell>
                  <DataTableCell className="whitespace-nowrap">
                    <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                  </DataTableCell>
                  <DataTableCell className="hidden whitespace-nowrap text-slate-600 md:table-cell">
                    {eo.submittedAt}
                  </DataTableCell>
                  <DataTableCell
                    onClick={(e) => e.stopPropagation()}
                    className="whitespace-nowrap px-4 text-right"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      rounded="lg"
                      onClick={() => setInspectEoId(eo.id)}
                      className="h-8 px-3 py-1 text-xs font-bold hover:translate-y-0"
                    >
                      Periksa Berkas
                    </Button>
                  </DataTableCell>
                </DataTableRow>
              );
            })
          )}
        </DataTableBody>
      </DataTable>

      {/* Modal Pemeriksaan Berkas per EO */}
      {inspectEo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-eo-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setInspectEoId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id="inspect-eo-title"
                    className="text-lg font-extrabold text-slate-900"
                  >
                    {inspectEo.name}
                  </h3>
                  <StatusBadge
                    label={
                      (
                        VERIF_STATUS_META[inspectEo.statusVerifikasi] ||
                        VERIF_STATUS_META.BELUM
                      ).label
                    }
                    tone={
                      (
                        VERIF_STATUS_META[inspectEo.statusVerifikasi] ||
                        VERIF_STATUS_META.BELUM
                      ).tone
                    }
                  />
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {EO_JENIS_LABELS[inspectEo.jenis] || inspectEo.jenis} ·{" "}
                  {inspectEo.city} · PIC: <strong>{inspectEo.picName}</strong> (
                  {inspectEo.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectEoId(null)}
                aria-label="Tutup modal pemeriksaan berkas"
                className="rounded-xl p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              {(inspectEo.documents || []).map((doc) => {
                const docMeta =
                  DOC_STATUS_META[doc.status] ||
                  DOC_STATUS_META.MENUNGGU_VERIFIKASI;
                return (
                  <div
                    key={doc.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-bold text-slate-900">
                              {doc.label}
                            </p>
                            <StatusBadge
                              label={docMeta.label}
                              tone={docMeta.tone}
                            />
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-600">
                            {doc.file}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="lg"
                          onClick={() =>
                            setPreviewDoc({
                              ...doc,
                              rejectReason: doc.alasan || "",
                            })
                          }
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          className="h-8 px-2.5 text-xs hover:translate-y-0"
                        >
                          Pratinjau
                        </Button>
                        {doc.status !== "TERVERIFIKASI" && (
                          <Button
                            type="button"
                            size="sm"
                            rounded="lg"
                            onClick={() => handleApproveSingleDoc(inspectEo, doc)}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            className="h-8 bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700 hover:translate-y-0"
                          >
                            Setujui
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          rounded="lg"
                          onClick={() => {
                            setDocRejectTarget({ eo: inspectEo, doc });
                            setDocRejectReason(doc.alasan || "");
                          }}
                          leftIcon={<XCircle className="h-3.5 w-3.5" />}
                          className="h-8 border-rose-200 px-2.5 text-xs text-rose-700 hover:bg-rose-50 hover:translate-y-0"
                        >
                          Tolak
                        </Button>
                      </div>
                    </div>

                    {doc.alasan && (
                      <p className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-rose-800">
                        <strong>Alasan ditolak:</strong> {doc.alasan}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setInspectEoId(null)}
              >
                Tutup
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                {inspectEo.statusVerifikasi !== "DITANGGUHKAN" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    rounded="xl"
                    onClick={() => handleSuspendEo(inspectEo)}
                    className="border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    Tolak &amp; Tangguhkan
                  </Button>
                )}
                {inspectEo.statusVerifikasi !== "TERVERIFIKASI" && (
                  <Button
                    type="button"
                    size="sm"
                    rounded="xl"
                    onClick={() => handleApproveEo(inspectEo)}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Setujui Semua &amp; Verifikasi EO
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pratinjau Dokumen */}
      <DocumentPreviewModal
        open={Boolean(previewDoc)}
        document={previewDoc}
        organizationName={inspectEo?.name || ""}
        picName={inspectEo?.picName || ""}
        canReview={Boolean(inspectEo)}
        onClose={() => setPreviewDoc(null)}
        onApprove={(doc) => inspectEo && handleApproveSingleDoc(inspectEo, doc)}
        onReject={(doc) => {
          if (!inspectEo) return;
          setDocRejectTarget({ eo: inspectEo, doc });
          setDocRejectReason(doc.alasan || doc.rejectReason || "");
        }}
      />

      {/* Modal Alasan Tolak Berkas */}
      {docRejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setDocRejectTarget(null)}
        >
          <form
            onSubmit={handleConfirmRejectDoc}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Tolak Berkas: {docRejectTarget.doc.label}
            </h3>
            <p className="text-xs text-slate-600">
              EO ({docRejectTarget.eo.name}) akan melihat catatan ini untuk
              mengunggah ulang berkas yang sesuai.
            </p>
            <textarea
              rows={3}
              required
              value={docRejectReason}
              onChange={(e) => setDocRejectReason(e.target.value)}
              placeholder="Contoh: Scan NPWP buram atau masa berlaku surat sudah habis."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                rounded="xl"
                onClick={() => setDocRejectTarget(null)}
              >
                Batal
              </Button>
              <Button type="submit" variant="danger" size="sm" rounded="xl">
                Simpan Penolakan
              </Button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
