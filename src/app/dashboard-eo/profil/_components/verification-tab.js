"use client";

import Button from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormSelect } from "@/components/ui/form-select";
import { DOCUMENT_TYPES, EO_TYPES } from "@/lib/organizer-profile-config";
import {
  InlineError,
  SectionCard,
  TabSaveBar,
  docVariant,
  verificationVariant,
} from "./profile-ui";

export default function VerificationTab({
  accountEmail,
  draft,
  saved,
  verificationBadge,
  documentList,
  fieldErrors,
  verifikasiDirty,
  onSetField,
  onViewDocument,
  onDocumentFile,
  onSave,
}) {
  return (
    <div className="space-y-6">
      <SectionCard
        id="profil-section-verifikasi"
        title="Status verifikasi"
        subtitle="Lencana dikendalikan sistem; EO tidak bisa mengubahnya."
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Badge variant={verificationVariant(verificationBadge)}>
            {verificationBadge}
          </Badge>
          {saved.verificationStatus === "DITANGGUHKAN" && (
            <p className="text-[11px] text-rose-600">
              Akun penyelenggara sedang ditangguhkan oleh admin.
            </p>
          )}
        </div>

        {/* Data PIC read-only */}
        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Penanggung jawab (PIC)
          </p>
          <div className="mt-2 space-y-1 text-xs text-slate-600">
            <p>
              <strong className="text-slate-800">Nama:</strong> {saved.picName || "-"}
            </p>
            <p>
              <strong className="text-slate-800">Email akun:</strong>{" "}
              {accountEmail || saved.email || "-"}
            </p>
            <p className="text-[11px] text-slate-400">
              Akun adalah milik orang ini; organisasi hanyalah profilnya. Data PIC tidak
              tampil ke publik.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Dokumen verifikasi"
        subtitle="Unggah PDF, JPG, atau PNG, maksimal 5 MB. Dokumen disimpan di penyimpanan privat, hanya bisa diakses EO pemilik dan admin."
      >
        {/* Jenis EO -> satu sumber konfigurasi dokumen wajib */}
        <div className="mb-5 max-w-xs space-y-1.5">
          <span className="text-xs font-bold text-slate-700">Jenis penyelenggara</span>
          <FormSelect
            name="eoType"
            value={draft.eoType ?? "komunitas"}
            onChange={(event) => onSetField("eoType", event.target.value)}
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
                    {doc.required && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                        Wajib
                      </span>
                    )}
                    <Badge variant={docVariant(doc.status)}>{doc.status}</Badge>
                  </div>
                  {doc.hint && (
                    <p className="mt-1 text-[11px] text-slate-400">{doc.hint}</p>
                  )}
                  {doc.fromRegistration && doc.status === "Terverifikasi" ? (
                    <p className="mt-1 text-[11px] font-medium text-emerald-700">
                      Terverifikasi dari pendaftaran EO
                      {doc.uploadedAt ? ` • ${doc.uploadedAt}` : ""}
                    </p>
                  ) : (
                    doc.uploadedAt && (
                      <p className="mt-1 text-[11px] text-slate-400">
                        Diunggah {doc.uploadedAt}
                      </p>
                    )
                  )}
                  {doc.reason && (
                    <p className="mt-1 text-[11px] text-rose-600">
                      Alasan penolakan: {doc.reason}
                    </p>
                  )}
                  <InlineError message={fieldErrors[`doc.${doc.id}`]} />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    rounded="lg"
                    onClick={() => onViewDocument(doc)}
                    disabled={!doc.hasFile}
                  >
                    Lihat
                  </Button>
                  <label className="cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200">
                    Ganti
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png"
                      onChange={onDocumentFile(doc.id)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          Format {DOCUMENT_TYPES.map((t) => t.split("/").pop().toUpperCase()).join(", ")};
          maksimal 5 MB. Alamat publik dokumen tidak pernah dibuat.
        </p>
      </SectionCard>

      <TabSaveBar
        dirty={verifikasiDirty}
        label="Simpan Verifikasi & Dokumen"
        onSave={onSave}
      />
    </div>
  );
}
