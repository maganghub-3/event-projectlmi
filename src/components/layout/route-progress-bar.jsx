"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Global Top Progress Bar (2-3px) saat navigasi antar halaman Next.js.
 * Otomatis mulai ketika tautan internal diklik dan selesai saat rute berubah.
 */
export default function RouteProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ""}`;

  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const trickleRef = useRef(null);
  const hideRef = useRef(null);
  const prevRouteRef = useRef(routeKey);

  // Selesaikan progress bar ketika rute berhasil berubah
  useEffect(() => {
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;

    clearInterval(trickleRef.current);
    clearTimeout(hideRef.current);

    const completeTimer = setTimeout(() => {
      setProgress(100);
      hideRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 260);
    }, 0);

    return () => {
      clearTimeout(completeTimer);
      clearTimeout(hideRef.current);
    };
  }, [routeKey]);

  // Mulai progress bar saat pengguna mengklik tautan navigasi internal
  useEffect(() => {
    const start = () => {
      clearInterval(trickleRef.current);
      clearTimeout(hideRef.current);
      setVisible(true);
      setProgress(18);
      trickleRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 86) return prev;
          return prev + Math.max(2, (88 - prev) * 0.14);
        });
      }, 180);
    };

    const handleClick = (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const anchor = event.target.closest?.("a[href]");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentUrl = new URL(window.location.href);
        if (
          nextUrl.pathname === currentUrl.pathname &&
          nextUrl.search === currentUrl.search
        ) {
          return;
        }
        start();
      } catch {
        // URL tidak valid, abaikan
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      clearInterval(trickleRef.current);
      clearTimeout(hideRef.current);
    };
  }, []);

  if (!visible && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-100 h-1.5 bg-brand-100/50"
    >
      <div
        className="h-full rounded-r-full bg-linear-to-r from-brand-600 via-brand-400 to-gold shadow-[0_2px_12px_rgba(59,65,151,0.55)] transition-all duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  );
}
