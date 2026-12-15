"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/ui/form-select";
import notify from "@/lib/sweetalert";
import {
  createNews,
  getNewsBySlug,
  slugifyNewsTitle,
  stripHtmlToPlainText,
  updateNews,
} from "@/features/news/api";

const EMPTY_FORM = {
  title: "",
  slug: "",
  photo: "",
  content: "",
  status: "draft",
};

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 placeholder:text-slate-400";

function Field({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-bold text-slate-700">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[11px] leading-snug text-slate-400">
          {hint}
        </span>
      )}
    </label>
  );
}

export default function NewsEditor({ basePath }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editSlug = searchParams.get("edit") || "";

  const [form, setForm] = useState(EMPTY_FORM);
  const [originalSlug, setOriginalSlug] = useState("");
  const [loadedSlug, setLoadedSlug] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(editSlug));
  const editorRef = useRef(null);
  const initializedContentRef = useRef(false);

  const loadingArticle = Boolean(editSlug) && loadedSlug !== editSlug;

  useEffect(() => {
    if (!editSlug) return undefined;
    let active = true;
    getNewsBySlug(editSlug)
      .then((found) => {
        if (!active) return;
        if (!found) {
          notify.error("Berita yang ingin diubah tidak ditemukan.");
          router.replace(basePath);
          return;
        }
        setOriginalSlug(found.slug);
        setSlugTouched(true);
        initializedContentRef.current = false;
        setForm({
          title: found.title || "",
          slug: found.slug || "",
          photo: found.photo || "",
          content: found.content || "",
          status: found.status || "draft",
        });
      })
      .catch((err) => {
        if (!active) return;
        notify.error(err?.message || "Gagal memuat berita.");
      })
      .finally(() => {
        if (active) setLoadedSlug(editSlug);
      });
    return () => {
      active = false;
    };
  }, [editSlug, basePath, router]);

  useEffect(() => {
    if (previewMode || loadingArticle || !editorRef.current) return;
    if (!initializedContentRef.current) {
      editorRef.current.innerHTML = form.content || "";
      initializedContentRef.current = true;
    }
  }, [previewMode, loadingArticle, form.content]);

  const setField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const plainText = stripHtmlToPlainText(form.content);
  const wordCount = plainText
    ? plainText.split(/\s+/).filter(Boolean).length
    : 0;

  const handleEditorInput = () =>
    setField("content", editorRef.current?.innerHTML ?? "");

  const execFormat = (command, value = null) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(command, false, value);
    setField("content", editorRef.current.innerHTML);
  };

  const handleLink = () => {
    const url = window.prompt("Masukkan URL tautan:", "https://");
    if (url && url.trim()) execFormat("createLink", url.trim());
  };

  const handleSubmit = async (nextStatus) => {
    if (submitting) return;

    const title = form.title.trim();
    if (!title) {
      notify.error("Judul berita wajib diisi.");
      return;
    }
    if (title.length > 200) {
      notify.error("Judul berita maksimal 200 karakter.");
      return;
    }
    if (!plainText) {
      notify.error("Isi berita tidak boleh kosong.");
      return;
    }

    const cleanPhoto = form.photo.trim();
    if (cleanPhoto.length > 255) {
      notify.error(
        "URL gambar sampul maksimal 255 karakter. Gunakan tautan gambar yang lebih ringkas."
      );
      return;
    }

    const cleanSlug = slugifyNewsTitle(form.slug || title);
    const apiStatus = nextStatus === "published" ? "PUBLISH" : "DRAFT";

    setSubmitting(true);
    try {
      if (originalSlug) {
        await updateNews(originalSlug, {
          judul: title,
          isi: form.content,
          gambar: cleanPhoto || null,
          slug: cleanSlug || undefined,
          status: apiStatus,
        });
      } else {
        await createNews({
          judul: title,
          isi: form.content,
          gambar: cleanPhoto || null,
          slug: cleanSlug || undefined,
          status: apiStatus,
        });
      }

      notify.toast(
        apiStatus === "PUBLISH"
          ? "Berita berhasil dipublikasikan."
          : "Berita disimpan sebagai draft."
      );
      router.push(basePath);
    } catch (err) {
      notify.error(err?.message || "Berita gagal disimpan ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingArticle) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-52 rounded-xl bg-slate-200" />
        <div className="h-96 rounded-3xl bg-white border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button variant="link" size="sm" rounded="lg" href={basePath}>
            ← Kembali ke daftar berita
          </Button>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-900">
            {originalSlug ? "Ubah Berita" : "Tulis Berita Baru"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Berita yang dipublikasikan akan langsung muncul di bagian Berita
            pada halaman utama.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={previewMode ? "primary" : "outline"}
            size="sm"
            rounded="lg"
            onClick={() => {
              if (previewMode) initializedContentRef.current = false;
              setPreviewMode((prev) => !prev);
            }}
            leftIcon={
              <Icon name={previewMode ? "edit" : "eye"} className="h-4 w-4" />
            }
          >
            {previewMode ? "Kembali Menulis" : "Pratinjau"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_300px]">
        {/* Kolom tulis */}
        <section className="min-w-0 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-8">
          {previewMode ? (
            <article className="mx-auto max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                Berita Event
              </p>
              <h1 className="mt-2 text-3xl font-black leading-tight text-slate-900 sm:text-4xl">
                {form.title || "Judul berita"}
              </h1>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{Math.max(1, Math.ceil(wordCount / 200))} menit baca</span>
                <span>•</span>
                <span>
                  {form.status === "published" ? "Dipublikasikan" : "Draft"}
                </span>
              </div>
              {form.photo && (
                <img
                  src={form.photo}
                  alt={form.title || "Sampul berita"}
                  className="mt-6 h-64 w-full rounded-2xl object-cover"
                />
              )}
              <div
                className="mt-6 space-y-3 text-sm leading-7 text-slate-700 [&_a]:text-brand-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-brand-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-slate-500 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-black [&_h2]:text-slate-900 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:mb-3"
                dangerouslySetInnerHTML={{
                  __html: form.content || "<p>Belum ada isi berita.</p>",
                }}
              />
            </article>
          ) : (
            <div className="mx-auto max-w-2xl">
              {/* Pratinjau & Input URL Gambar Sampul (sesuai batas backend 255 karakter) */}
              <div className="space-y-3">
                {form.photo && (
                  <div className="relative h-44 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 sm:h-52">
                    <img
                      src={form.photo}
                      alt="Pratinjau sampul"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <Field
                  label="URL Gambar Sampul (opsional)"
                  hint="Masukkan alamat gambar (maks. 255 karakter), mis. https://... atau /images/..."
                >
                  <Input
                    value={form.photo}
                    maxLength={255}
                    onChange={(event) => setField("photo", event.target.value)}
                    placeholder="https://contoh.com/gambar-event.jpg"
                    className={fieldClass}
                  />
                </Field>
              </div>

              <input
                value={form.title}
                maxLength={200}
                onChange={(event) => {
                  const nextTitle = event.target.value;
                  setField("title", nextTitle);
                  if (!slugTouched) {
                    setField("slug", slugifyNewsTitle(nextTitle));
                  }
                }}
                placeholder="Judul berita..."
                aria-label="Judul berita"
                className="mt-8 w-full border-0 bg-transparent text-3xl font-black leading-tight text-slate-900 outline-none placeholder:text-slate-300 sm:text-4xl"
              />

              <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-1 border-y border-slate-200 bg-white/95 py-2 backdrop-blur">
                {[
                  {
                    label: "B",
                    title: "Tebal",
                    command: "bold",
                    className: "font-black",
                  },
                  {
                    label: "I",
                    title: "Miring",
                    command: "italic",
                    className: "italic",
                  },
                  {
                    label: "H2",
                    title: "Judul bagian",
                    command: "formatBlock",
                    value: "h2",
                  },
                  {
                    label: "H3",
                    title: "Subjudul",
                    command: "formatBlock",
                    value: "h3",
                  },
                  {
                    label: "❝",
                    title: "Kutipan",
                    command: "formatBlock",
                    value: "blockquote",
                  },
                  {
                    label: "• Daftar",
                    title: "Daftar poin",
                    command: "insertUnorderedList",
                  },
                  {
                    label: "1. Daftar",
                    title: "Daftar bernomor",
                    command: "insertOrderedList",
                  },
                  {
                    label: "↩",
                    title: "Hapus format",
                    command: "removeFormat",
                  },
                ].map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    title={tool.title}
                    onClick={() => execFormat(tool.command, tool.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 cursor-pointer ${
                      tool.className || ""
                    }`}
                  >
                    {tool.label}
                  </button>
                ))}
                <button
                  type="button"
                  title="Sisipkan tautan"
                  onClick={handleLink}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 cursor-pointer"
                >
                  <Icon name="link" className="h-3.5 w-3.5" /> Tautan
                </button>
              </div>

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-label="Isi berita"
                data-placeholder="Tulis cerita kemitraan atau kilas event di sini..."
                onInput={handleEditorInput}
                className="min-h-[320px] py-5 text-sm leading-7 text-slate-700 outline-none empty:before:text-slate-300 empty:before:content-[attr(data-placeholder)] [&_a]:text-brand-600 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-brand-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-slate-500 [&_h2]:mt-5 [&_h2]:text-xl [&_h2]:font-black [&_h2]:text-slate-900 [&_h3]:mt-4 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:mb-3"
              />

              <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                {wordCount} kata • {Math.max(1, Math.ceil(wordCount / 200))}{" "}
                menit baca
              </p>
            </div>
          )}
        </section>

        {/* Panel pengaturan */}
        <aside className="h-fit rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Pengaturan Berita
          </p>
          <div className="mt-4 space-y-4">
            <FormSelect
              name="status"
              label="Status Publikasi"
              value={form.status}
              onValueChange={(val) => setField("status", val)}
              options={[
                { value: "draft", label: "Draft" },
                { value: "published", label: "Dipublikasikan" },
              ]}
            />

            <Field
              label="Slug URL"
              hint="Hanya huruf kecil, angka, dan tanda hubung. Otomatis dibuat dari judul jika kosong."
            >
              <Input
                value={form.slug}
                maxLength={200}
                onChange={(event) => {
                  setSlugTouched(true);
                  setField("slug", slugifyNewsTitle(event.target.value));
                }}
                placeholder="kilas-event-lmi-2026"
                className={fieldClass}
              />
            </Field>

            <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3 text-[11px] leading-relaxed text-brand-900">
              <strong>Tip redaksi:</strong> gunakan H2 untuk membagi cerita,
              kutipan untuk pernyataan penting, dan sisipkan tautan ke acara
              terkait.
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-4">
              <Button
                variant="outline"
                fullWidth
                rounded="xl"
                isLoading={submitting}
                disabled={submitting}
                onClick={() => handleSubmit("draft")}
              >
                Simpan Draft
              </Button>
              <Button
                variant="primary"
                fullWidth
                rounded="xl"
                isLoading={submitting}
                disabled={submitting}
                onClick={() => handleSubmit("published")}
              >
                Publikasikan
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
