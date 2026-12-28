"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, CircleAlert } from "lucide-react";
import Icon from "@/app/landing/Icon";
import Button from "@/components/ui/button";
import { PROFILE_TABS } from "@/lib/organizer-profile-config";

export default function ProfileCompletenessCard({
  checklist = [],
  activeTab,
  publicHref,
  onSelectItem,
}) {
  const [open, setOpen] = useState(false);

  const completedCount = checklist.filter((item) => item.done).length;
  const missingItems = checklist.filter((item) => !item.done);
  const completeness = checklist.length
    ? Math.round((completedCount / checklist.length) * 100)
    : 0;

  const handleSelect = async (item) => {
    setOpen(false);
    await onSelectItem?.(item);
  };

  return (
    <section className="rounded-3xl border border-brand-200 bg-brand-50/60 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="profile-completeness-list"
          className="group flex flex-1 min-w-52 items-center justify-between gap-3 rounded-2xl text-left transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
        >
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700">
              <span>Kelengkapan profil</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200/80 transition group-hover:bg-white">
                {missingItems.length > 0
                  ? `${missingItems.length} belum lengkap`
                  : "Lengkap"}
                <ChevronDown
                  className={`h-3 w-3 transition-transform duration-200 ${
                    open ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {missingItems.length > 0
                ? `${completeness}% data organisasi sudah terisi. Klik untuk lihat item yang masih kurang.`
                : "100% data profil organisasi sudah lengkap."}
            </p>
          </div>
          <span className="text-2xl font-black text-brand-700 tabular-nums">
            {completeness}%
          </span>
        </button>

        <Button
          variant="outline"
          size="sm"
          rounded="lg"
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          leftIcon={<Icon name="eye" className="h-4 w-4" />}
        >
          Lihat tampilan publik
        </Button>
      </div>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="profile-completeness-list"
        aria-label={
          open
            ? "Sembunyikan daftar kelengkapan profil"
            : "Tampilkan daftar item profil yang belum lengkap"
        }
        className="mt-3 block w-full rounded-full py-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <span className="block h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-brand-200/70">
          <span
            className="block h-full rounded-full bg-brand-600 transition-all duration-300"
            style={{ width: `${completeness}%` }}
          />
        </span>
      </button>

      {open && (
        <div
          id="profile-completeness-list"
          className="mt-4 rounded-2xl border border-brand-200/80 bg-white p-4 shadow-xs"
        >
          {missingItems.length > 0 ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-900">
                  Yang masih perlu dilengkapi ({missingItems.length} item)
                </p>
                <span className="text-[11px] text-slate-500">
                  {completedCount} dari {checklist.length} item sudah terisi
                </span>
              </div>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {missingItems.map((item) => {
                  const tabLabel =
                    PROFILE_TABS.find((t) => t.id === item.tab)?.label || "";
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item)}
                        className="group flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left text-xs transition hover:border-brand-300 hover:bg-brand-50/60 cursor-pointer"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <CircleAlert
                            className="h-4 w-4 shrink-0 text-amber-500"
                            aria-hidden="true"
                          />
                          <span className="truncate font-semibold text-slate-800 group-hover:text-brand-800">
                            {item.label}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-brand-700">
                          {item.tab !== activeTab && tabLabel ? tabLabel : "Lengkapi"}
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Seluruh {checklist.length} item kelengkapan profil organisasi sudah terpenuhi.
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
