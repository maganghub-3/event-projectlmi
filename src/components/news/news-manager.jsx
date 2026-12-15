"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import notify from "@/lib/sweetalert";
import { escapeHtml } from "@/lib/auth-utils";
import {
  NEWS_STATUS_META,
  deleteNews,
  getManagedNews,
  updateNews,
} from "@/features/news/api";

/**
 * Teks yang terpotong di layar kecil bergeser ke kiri perlahan supaya tetap
 * terbaca. Di desktop tetap tampil dengan ellipsis.
 */
function ScrollText({ as: Tag = "div", children, className = "" }) {
  const containerRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return undefined;

    const update = () => {
      const distance = Math.max(0, content.offsetWidth - container.clientWidth);
      const active = distance > 4;
      container.classList.toggle("marquee-active", active);
      container.style.setProperty("--marquee-distance", `-${distance}px`);
      container.style.setProperty(
        "--marquee-duration",
        `${Math.min(9, Math.max(4, Math.round(distance / 24)))}s`
      );
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [children]);

  return (
    <Tag ref={containerRef} className={`overflow-hidden ${className}`}>
      <span ref={contentRef} className="marquee-content whitespace-nowrap">
        {children}
      </span>
    </Tag>
  );
}

export default function NewsManager({
  role = "super_admin",
  basePath = "/dashboard-admin/berita",
}) {
  const isAdmin = role === "super_admin";
  const [items, setItems] = useState([]);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [busySlug, setBusySlug] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const loading = loadedTick !== reloadTick;

  useEffect(() => {
    let active = true;
    getManagedNews({ limit: 100 })
      .then(({ items: list }) => {
        if (!active) return;
        setItems(list);
        setLoadError("");
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || "Gagal memuat daftar berita.");
      })
      .finally(() => {
        if (active) setLoadedTick(reloadTick);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const counts = useMemo(
    () => ({
      published: items.filter((item) => item.status === "published").length,
      draft: items.filter((item) => item.status === "draft").length,
    }),
    [items]
  );

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchFilter = filter === "all" || item.status === filter;
      const matchSearch =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.slug.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query);
      return matchFilter && matchSearch;
    });
  }, [items, filter, search]);

  const handleDelete = async (item) => {
    if (busySlug) return;
    const confirmed = await notify.confirm({
      title: "Hapus berita ini?",
      text: `"${item.title}" akan dihapus secara permanen dari server.`,
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;

    setBusySlug(item.slug);
    try {
      await deleteNews(item.slug);
      setItems((prev) => prev.filter((row) => row.slug !== item.slug));
      notify.toast("Berita berhasil dihapus.");
    } catch (err) {
      notify.error(err?.message || "Berita gagal dihapus.");
    } finally {
      setBusySlug("");
    }
  };

  const handlePreview = (item) => {
    const status = NEWS_STATUS_META[item.status]?.label || item.status;
    notify.alert({
      title: escapeHtml(item.title),
      html: `
        <div style="text-align:left;font-size:13px;line-height:1.7;color:#475569">
          <p style="margin-bottom:10px">${escapeHtml(item.summary || "Belum ada isi berita.")}</p>
          <hr style="border:0;border-top:1px solid #e2e8f0;margin:10px 0" />
          <p><strong>Penulis:</strong> ${escapeHtml(item.authorName)}</p>
          <p><strong>Status:</strong> ${escapeHtml(status)}</p>
          <p style="margin-top:10px;color:#94a3b8">Halaman publik: /blog/${escapeHtml(item.slug)}</p>
        </div>
      `,
      icon: "info",
    });
  };

  const handleStatusChange = async (item, nextStatus) => {
    if (busySlug) return;
    setBusySlug(item.slug);
    try {
      const updated = await updateNews(item.slug, {
        status: nextStatus === "published" ? "PUBLISH" : "DRAFT",
      });
      setItems((prev) =>
        prev.map((row) => (row.slug === item.slug ? updated : row))
      );
      notify.toast(
        nextStatus === "published"
          ? "Berita berhasil dipublikasikan."
          : "Berita dikembalikan ke draft."
      );
    } catch (err) {
      notify.error(err?.message || "Status berita gagal diperbarui.");
    } finally {
      setBusySlug("");
    }
  };

  const statCards = [
    {
      label: "Total Berita",
      value: items.length,
      icon: "news",
      tone: "bg-brand-50 text-brand-700",
    },
    {
      label: "Dipublikasikan",
      value: counts.published,
      icon: "checkBadge",
      tone: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Draft",
      value: counts.draft,
      icon: "eyeOff",
      tone: "bg-slate-100 text-slate-600",
    },
  ];

  const filters = [
    { id: "all", label: "Semua" },
    { id: "published", label: "Dipublikasikan" },
    { id: "draft", label: "Draft" },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand-700 ring-1 ring-brand-200">
            <Icon name="news" className="h-3.5 w-3.5" />
            Kelola Konten
          </span>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Berita &amp; Kilas Event
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? "Tulis, kelola, dan publikasikan berita yang langsung tampil di halaman utama."
              : "Tulis dan publikasikan cerita event Anda agar tampil di halaman utama."}
          </p>
        </div>
        <Button
          variant="primary"
          href={`${basePath}/tulis`}
          className="shrink-0"
        >
          <span className="text-base leading-none">+</span> Tulis Berita
        </Button>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-slate-500">
                {stat.label}
              </p>
              <span className={`rounded-lg p-1.5 ${stat.tone}`}>
                <Icon name={stat.icon} className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-black text-slate-900 tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* TOOLBAR */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {filters.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                filter === tab.id
                  ? "bg-brand-600 text-white shadow-md shadow-brand-600/20"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari judul atau slug..."
            className="h-10 pl-9 text-xs"
            aria-label="Cari berita"
          />
        </div>
      </div>

      {/* LIST */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-4 p-4 animate-pulse"
              >
                <div className="h-16 w-24 shrink-0 rounded-xl bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded-full bg-slate-200" />
                  <div className="h-4 w-2/3 rounded-md bg-slate-200" />
                  <div className="h-3 w-1/2 rounded-md bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="text-sm font-bold text-rose-700">{loadError}</p>
            <Button
              variant="outline"
              size="sm"
              rounded="xl"
              onClick={() => setReloadTick((prev) => prev + 1)}
            >
              Coba Lagi
            </Button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
            <Icon name="news" className="h-9 w-9 text-slate-400" />
            <p className="text-sm font-bold text-slate-800">Belum ada berita</p>
            <p className="text-xs text-slate-500">
              Coba ubah filter atau tulis berita baru untuk ditampilkan di
              beranda.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleItems.map((item) => {
              const status = NEWS_STATUS_META[item.status] || NEWS_STATUS_META.draft;
              const isBusy = busySlug === item.slug;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {item.photo ? (
                        <img
                          src={item.photo}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-2xl">
                          <Icon name="news" className="h-7 w-7 text-slate-400" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.className}`}
                        >
                          {status.label}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {item.readTime}
                        </span>
                      </div>
                      <ScrollText
                        as="h3"
                        className="mt-1.5 text-sm font-extrabold text-slate-900"
                      >
                        {item.title}
                      </ScrollText>
                      <ScrollText
                        as="p"
                        className="mt-0.5 text-[11px] text-slate-500"
                      >
                        /blog/{item.slug} • {item.authorName} • {item.updatedAt}
                      </ScrollText>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
                    {item.status !== "published" ? (
                      <button
                        type="button"
                        disabled={Boolean(busySlug)}
                        onClick={() => handleStatusChange(item, "published")}
                        title="Publikasikan berita"
                        aria-label="Publikasikan berita"
                        className="rounded-lg bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Icon name="check" className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(busySlug)}
                        onClick={() => handleStatusChange(item, "draft")}
                        title="Kembalikan ke draft"
                        aria-label="Kembalikan ke draft"
                        className="rounded-lg bg-amber-50 p-2 text-amber-700 transition hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Icon name="eyeOff" className="h-4 w-4" />
                      </button>
                    )}

                    <Link
                      href={`/blog/${encodeURIComponent(item.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (isBusy) e.preventDefault();
                      }}
                      title="Buka halaman artikel"
                      aria-label="Buka halaman artikel"
                      className="rounded-lg bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                    >
                      <Icon name="eye" className="h-4 w-4" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => handlePreview(item)}
                      title="Ringkasan cepat"
                      aria-label="Ringkasan cepat berita"
                      className="hidden sm:inline-flex rounded-lg bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                    >
                      <Icon name="news" className="h-4 w-4" />
                    </button>

                    <Button
                      variant="ghost"
                      size="icon"
                      rounded="lg"
                      href={`${basePath}/tulis?edit=${encodeURIComponent(item.slug)}`}
                      title="Ubah berita"
                      aria-label="Ubah berita"
                      className="text-slate-600 hover:text-slate-900"
                    >
                      <Icon name="edit" className="h-4 w-4" />
                    </Button>

                    <button
                      type="button"
                      disabled={Boolean(busySlug)}
                      onClick={() => handleDelete(item)}
                      title="Hapus berita"
                      aria-label="Hapus berita"
                      className="rounded-lg bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
