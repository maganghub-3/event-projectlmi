"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Icon from "./Icon";
import { isOptimizableImageSrc } from "@/lib/image-utils";

// ============================================================================
// DATA BANNER GAMBAR FULL-HERO (UKURAN IDEAL DESAIN: 1920 x 720 px / RASIO ~8:3)
// ============================================================================
// Ganti URL gambar di bawah dengan desain kampanye / foto dokumentasi LMI Event
// (Bisa dari folder /public/images/banner/..., CDN, dll).
// ============================================================================
export const DEFAULT_BANNERS = [
  {
    id: 1,
    image: "/images/banner/lmi1.jpg",
    alt: "Jakarta Indie Music Vibes 2026",
    link: "/event/jakarta-indie-music-vibes-2026",
  },
  {
    id: 2,
    image: "/images/banner/lmi2.jpg",
    alt: "Banner Utama LMI Event 2",
    link: "#",
  },
  {
    id: 3,
    image: "/images/banner/lmi3.png",
    alt: "Banner Utama LMI Event 3",
    link: "#",
  },
  {
    id: 4,
    image: "/images/banner/lmi4.jpg",
    alt: "Banner Utama LMI Event 4",
    link: "#",
  },
  {
    id: 5,
    image: "/images/banner/pos5.jpg",
    alt: "Banner Utama LMI Event 5",
    link: "#",
  },
];

export default function HeroBanner({
  banners = DEFAULT_BANNERS,
  autoPlayInterval = 4500,
  onSlideClick,
}) {
  const total = banners.length;
  const isLoopable = total > 1;

  // Susunan slide dengan kloning tepi: [klon-terakhir, ...asli, klon-pertama]
  // agar perpindahan dari banner terakhir ke pertama (maupun sebaliknya)
  // terus meluncur searah tanpa efek mundur/kembali ke awal.
  const extendedBanners = isLoopable
    ? [
        { ...banners[total - 1], _slideKey: `clone-last-${banners[total - 1].id}`, _realIdx: total - 1 },
        ...banners.map((item, idx) => ({
          ...item,
          _slideKey: `slide-${item.id ?? idx}`,
          _realIdx: idx,
        })),
        { ...banners[0], _slideKey: `clone-first-${banners[0].id}`, _realIdx: 0 },
      ]
    : banners.map((item, idx) => ({
        ...item,
        _slideKey: `slide-${item.id ?? idx}`,
        _realIdx: idx,
      }));

  // Mulai di indeks 1 (banner pertama asli) saat mode loop aktif
  const [trackIndex, setTrackIndex] = useState(isLoopable ? 1 : 0);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartXRef = useRef(0);
  const isMouseDownRef = useRef(false);
  const didSwipeRef = useRef(false);

  // Indeks asli (0..total-1) untuk indikator titik & sinkronisasi efek zoom
  const activeIndex = !isLoopable
    ? 0
    : trackIndex === 0
    ? total - 1
    : trackIndex === total + 1
    ? 0
    : Math.max(0, Math.min(total - 1, trackIndex - 1));

  // Kembalikan indeks dari posisi klon tepi ke posisi asli secara senyap (tanpa animasi)
  const snapFromCloneIfNeeded = useCallback(() => {
    if (!isLoopable) return;
    if (trackIndex === total + 1) {
      setTransitionEnabled(false);
      setTrackIndex(1);
    } else if (trackIndex === 0) {
      setTransitionEnabled(false);
      setTrackIndex(total);
    }
  }, [isLoopable, trackIndex, total]);

  const nextSlide = useCallback(() => {
    if (!isLoopable) return;
    setTransitionEnabled(true);
    setTrackIndex((prev) => (prev >= total + 1 ? prev : prev + 1));
  }, [isLoopable, total]);

  const prevSlide = useCallback(() => {
    if (!isLoopable) return;
    setTransitionEnabled(true);
    setTrackIndex((prev) => (prev <= 0 ? prev : prev - 1));
  }, [isLoopable]);

  const goToSlide = useCallback(
    (realIdx) => {
      if (!isLoopable) return;
      setTransitionEnabled(true);
      setTrackIndex(realIdx + 1);
    },
    [isLoopable]
  );

  // Aktifkan kembali transisi halus setelah perpindahan senyap selesai dirender browser
  useEffect(() => {
    if (transitionEnabled || isDragging) return undefined;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setTransitionEnabled(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [transitionEnabled, isDragging]);

  // Pengaman cadangan bila tab browser sedang tidak aktif (transitionend tidak terpicu)
  useEffect(() => {
    if (!isLoopable) return undefined;
    if (trackIndex !== 0 && trackIndex !== total + 1) return undefined;
    const timer = setTimeout(() => {
      snapFromCloneIfNeeded();
    }, 760);
    return () => clearTimeout(timer);
  }, [isLoopable, trackIndex, total, snapFromCloneIfNeeded]);

  // Auto-slide berkelanjutan penuh seukuran Hero
  useEffect(() => {
    if (isPaused || isDragging || !isLoopable) return undefined;
    const interval = setInterval(() => {
      nextSlide();
    }, autoPlayInterval);
    return () => clearInterval(interval);
  }, [isPaused, isDragging, nextSlide, autoPlayInterval, isLoopable]);

  const handleTrackTransitionEnd = (e) => {
    if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
    snapFromCloneIfNeeded();
  };

  // Touch Swipe Handlers (Mobile)
  const handleTouchStart = (e) => {
    snapFromCloneIfNeeded();
    dragStartXRef.current = e.touches[0].clientX;
    didSwipeRef.current = false;
    setIsDragging(true);
    setDragOffset(0);
  };

  const handleTouchMove = (e) => {
    if (!isDragging) return;
    const diff = e.touches[0].clientX - dragStartXRef.current;
    if (Math.abs(diff) > 8) didSwipeRef.current = true;
    setDragOffset(diff);
  };

  const handleTouchEnd = () => {
    if (!isDragging) return;
    if (dragOffset < -50) {
      nextSlide();
    } else if (dragOffset > 50) {
      prevSlide();
    }
    setIsDragging(false);
    setDragOffset(0);
  };

  // Mouse Drag Handlers (Desktop)
  const handleMouseDown = (e) => {
    snapFromCloneIfNeeded();
    dragStartXRef.current = e.clientX;
    isMouseDownRef.current = true;
    didSwipeRef.current = false;
    setIsDragging(true);
    setDragOffset(0);
  };

  const handleMouseMove = (e) => {
    if (!isMouseDownRef.current) return;
    const diff = e.clientX - dragStartXRef.current;
    if (Math.abs(diff) > 8) didSwipeRef.current = true;
    setDragOffset(diff);
  };

  const handleMouseUp = () => {
    if (!isMouseDownRef.current) return;
    isMouseDownRef.current = false;
    if (dragOffset < -60) {
      nextSlide();
    } else if (dragOffset > 60) {
      prevSlide();
    }
    setIsDragging(false);
    setDragOffset(0);
  };

  if (total === 0) return null;

  return (
    <div
      className="group relative w-full aspect-[1920/877] max-h-175 overflow-hidden bg-slate-900 select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        setIsPaused(false);
        handleMouseUp();
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* FULL-HERO SLIDING TRACK (INFINITE LOOP) */}
      <div
        onTransitionEnd={handleTrackTransitionEnd}
        className="flex h-full w-full will-change-transform"
        style={{
          transform: `translate3d(calc(${-trackIndex * 100}% + ${isDragging ? dragOffset : 0}px), 0, 0)`,
          transition:
            isDragging || !transitionEnabled
              ? "none"
              : "transform 700ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {extendedBanners.map((item, slidePosition) => {
          const realIdx = item._realIdx;
          const isInitialLcp = slidePosition === (isLoopable ? 1 : 0);
          const unoptimized = !isOptimizableImageSrc(item.image);
          return (
            <div
              key={item._slideKey}
              onClick={() => {
                if (didSwipeRef.current) return;
                if (onSlideClick) {
                  onSlideClick(item, realIdx);
                } else if (item.link && item.link !== "#") {
                  window.location.href = item.link;
                }
              }}
              className={`relative h-full w-full shrink-0 overflow-hidden ${
                isDragging ? "cursor-grabbing" : "cursor-pointer"
              }`}
            >
              <Image
                src={item.image}
                alt={item.alt || `Banner ${realIdx + 1}`}
                fill
                sizes="100vw"
                preload={isInitialLcp || undefined}
                loading={isInitialLcp ? undefined : "lazy"}
                fetchPriority={isInitialLcp ? undefined : "low"}
                unoptimized={unoptimized}
                draggable={false}
                className="object-cover object-center select-none pointer-events-none"
              />
              {/* Gradasi halus hanya di tepi bawah agar indikator & search bar kontras rapi */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-14 sm:h-24 md:h-32 bg-linear-to-t from-slate-950/55 via-slate-950/15 to-transparent"
              />
            </div>
          );
        })}
      </div>

      {/* TOMBOL NAVIGASI KIRI & KANAN */}
      {isLoopable && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prevSlide();
            }}
            aria-label="Banner sebelumnya"
            className="absolute left-2 sm:left-6 md:left-8 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 sm:h-11 sm:w-11 md:h-12 md:w-12 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white shadow-lg backdrop-blur-md transition-all hover:scale-110 hover:bg-white hover:text-slate-900 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Icon name="arrowLeft" className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              nextSlide();
            }}
            aria-label="Banner berikutnya"
            className="absolute right-2 sm:right-6 md:right-8 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 sm:h-11 sm:w-11 md:h-12 md:w-12 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white shadow-lg backdrop-blur-md transition-all hover:scale-110 hover:bg-white hover:text-slate-900 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Icon name="arrowRight" className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" />
          </button>

          {/* INDIKATOR PROGRES SLIDE (DI ATAS FLOATING SEARCH BAR) */}
          <div className="absolute inset-x-0 bottom-2 sm:bottom-3 md:bottom-12 lg:bottom-16 z-20 flex items-center justify-center px-4">
            <div className="flex items-center gap-0.5 rounded-full border border-white/20 bg-slate-950/50 px-2 py-0.5 backdrop-blur-md">
              {banners.map((_, dotIdx) => {
                const active = dotIdx === activeIndex;
                return (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      goToSlide(dotIdx);
                    }}
                    aria-label={`Pindah ke banner ke-${dotIdx + 1}`}
                    aria-current={active ? "true" : undefined}
                    className="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span
                      className={`relative block h-1.5 overflow-hidden rounded-full transition-all duration-300 ${
                        active
                          ? "w-9 bg-white/35"
                          : "w-2 bg-white/55 hover:bg-white/85"
                      }`}
                    >
                      {active && !isPaused && !isDragging && (
                        <span
                          key={`progress-${activeIndex}`}
                          className="block h-full w-full rounded-full bg-white animate-slide-progress"
                        />
                      )}
                      {active && (isPaused || isDragging) && (
                        <span className="block h-full w-full rounded-full bg-white" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
