"use client";

import { useEffect, useState } from "react";

/**
 * Melacak ID bagian (section) yang sedang dibaca pengguna berdasarkan posisi gulir,
 * termasuk penanganan akurat saat pengguna mencapai bagian paling bawah halaman.
 */
export function useActiveSection(sectionIds = [], offsetTop = 140) {
  const [activeId, setActiveId] = useState(sectionIds[0] || "");
  const idsKey = sectionIds.join("|");

  useEffect(() => {
    const ids = idsKey ? idsKey.split("|") : [];
    if (ids.length === 0) return undefined;

    let rafId = 0;

    const updateActive = () => {
      rafId = 0;

      // Jika sudah mencapai bagian paling bawah halaman, aktifkan bagian terakhir
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24;
      if (atBottom) {
        setActiveId(ids[ids.length - 1]);
        return;
      }

      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offsetTop) {
          current = id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActive);
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [idsKey, offsetTop]);

  return [activeId, setActiveId];
}
