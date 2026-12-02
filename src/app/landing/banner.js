"use client";

/* eslint-disable @next/next/no-img-element */
import { useState, useEffect, useRef, useCallback } from "react";
import Icon from "./Icon";

// ============================================================================
// DATA BANNER GAMBAR FULL-HERO (UKURAN IDEAL DESAIN: 1920 x 720 px / RASIO ~8:3)
// ============================================================================
// Ganti URL gambar di bawah dengan desain kampanye / foto dokumentasi LMI Event
// (Bisa dari folder /public/images/banner/..., CDN, dll).
// ============================================================================
export const DEFAULT_BANNERS = [
  {
    id: 1,
    image:
      "/images/banner/pos1.jpg",
    alt: "Jakarta Indie Music Vibes 2026",
    link: "/event/jakarta-indie-music-vibes-2026",
  },
  {
    id: 2,
    image:
      "/images/banner/che1.jpg",
    alt: "Banner Utama LMI Event 2",
    link: "#",
  },
  {
    id: 3,
    image:
      "/images/banner/pos3.jpg",
    alt: "Banner Utama LMI Event 3",
    link: "#",
  },
  {
    id: 4,
    image: "/images/banner/pos4.jpg",
    alt: "Banner Utama LMI Event 4",
    link: "#",
  },
  {
    id: 5,
    image:
      "/images/banner/pos5.jpg",
    alt: "Banner Utama LMI Event 5",
    link: "#",
  },
];

export default function HeroBanner({
  banners = DEFAULT_BANNERS,
  autoPlayInterval = 4500,
  onSlideClick,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartXRef = useRef(0);
  const isMouseDownRef = useRef(false);
  const didSwipeRef = useRef(false);

  const total = banners.length;

  const nextSlide = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const prevSlide = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  // Auto-slide bergantian penuh seukuran Hero
  useEffect(() => {
    if (isPaused || isDragging || total <= 1) return;
    const interval = setInterval(() => {
      nextSlide();
    }, autoPlayInterval);
    return () => clearInterval(interval);
  }, [isPaused, isDragging, nextSlide, autoPlayInterval, total]);

  // Touch Swipe Handlers (Mobile)
  const handleTouchStart = (e) => {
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

  return (
    <div
      className="group relative w-full overflow-hidden bg-slate-900 select-none"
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
      {/* FULL-HERO SLIDING TRACK */}
      <div
        className="flex h-70 xs:h-[320px] sm:h-105 md:h-127.5 lg:h-147.5 xl:h-175 w-full will-change-transform"
        style={{
          transform: `translate3d(calc(${-activeIndex * 100}% + ${isDragging ? dragOffset : 0}px), 0, 0)`,
          transition: isDragging
            ? "none"
            : "transform 700ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {banners.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <div
              key={item.id}
              onClick={() => {
                if (didSwipeRef.current) return;
                if (onSlideClick) {
                  onSlideClick(item, idx);
                } else if (item.link && item.link !== "#") {
                  window.location.href = item.link;
                }
              }}
              className={`relative h-full w-full shrink-0 overflow-hidden ${
                isDragging ? "cursor-grabbing" : "cursor-pointer"
              }`}
            >
              <img
                src={item.image}
                alt={item.alt || `Banner ${idx + 1}`}
                draggable={false}
                className={`h-full w-full object-cover select-none pointer-events-none transition-transform duration-4500 ease-out ${
                  isActive ? "scale-105" : "scale-100"
                }`}
              />
              {/* Gradasi halus hanya di tepi bawah agar indikator & search bar kontras rapi */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 bg-linear-to-t from-slate-950/55 via-slate-950/15 to-transparent"
              />
            </div>
          );
        })}
      </div>

      {/* TOMBOL NAVIGASI KIRI & KANAN */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prevSlide();
            }}
            aria-label="Banner sebelumnya"
            className="absolute left-3 sm:left-6 md:left-8 top-1/2 -translate-y-1/2 z-20 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white shadow-lg backdrop-blur-md transition-all hover:scale-110 hover:bg-white hover:text-slate-900 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Icon name="arrowLeft" className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              nextSlide();
            }}
            aria-label="Banner berikutnya"
            className="absolute right-3 sm:right-6 md:right-8 top-1/2 -translate-y-1/2 z-20 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white shadow-lg backdrop-blur-md transition-all hover:scale-110 hover:bg-white hover:text-slate-900 active:scale-95 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Icon name="arrowRight" className="h-5 w-5 sm:h-6 sm:w-6" />
          </button>

          {/* INDIKATOR PROGRES SLIDE (DI ATAS FLOATING SEARCH BAR) */}
          <div className="absolute inset-x-0 bottom-12 sm:bottom-16 z-20 flex items-center justify-center px-4">
            <div className="flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/40 px-3.5 py-1.5 backdrop-blur-md">
              {banners.map((_, dotIdx) => {
                const active = dotIdx === activeIndex;
                return (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex(dotIdx);
                    }}
                    aria-label={`Pindah ke banner ke-${dotIdx + 1}`}
                    className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 ${
                      active
                        ? "w-9 bg-white/35"
                        : "w-2 bg-white/45 hover:bg-white/80"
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
