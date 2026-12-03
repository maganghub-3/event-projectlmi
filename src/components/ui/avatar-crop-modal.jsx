"use client";

import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";

const VIEW_SIZE = 260;
const OUTPUT_SIZE = 256;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export default function AvatarCropModal({
  imageSrc,
  onCancel,
  onConfirm,
  title = "Sesuaikan Foto Profil",
}) {
  const imgRef = useRef(null);
  const dragRef = useRef(null);
  const [naturalSize, setNaturalSize] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);

  const baseScale = naturalSize
    ? Math.max(VIEW_SIZE / naturalSize.w, VIEW_SIZE / naturalSize.h)
    : 1;
  const dispW = naturalSize ? naturalSize.w * baseScale * zoom : VIEW_SIZE;
  const dispH = naturalSize ? naturalSize.h * baseScale * zoom : VIEW_SIZE;
  const maxX = Math.max(0, (dispW - VIEW_SIZE) / 2);
  const maxY = Math.max(0, (dispH - VIEW_SIZE) / 2);
  const clampedOffset = {
    x: clamp(offset.x, -maxX, maxX),
    y: clamp(offset.y, -maxY, maxY),
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onCancel?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const handleImageLoad = (e) => {
    const el = e.currentTarget;
    setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: clampedOffset.x,
      originY: clampedOffset.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: clamp(dragRef.current.originX + dx, -maxX, maxX),
      y: clamp(dragRef.current.originY + dy, -maxY, maxY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleZoomChange = (nextZoom) => {
    const z = clamp(Number(nextZoom) || 1, 1, 3);
    setZoom(z);
    if (naturalSize) {
      const nextW = naturalSize.w * baseScale * z;
      const nextH = naturalSize.h * baseScale * z;
      const nextMaxX = Math.max(0, (nextW - VIEW_SIZE) / 2);
      const nextMaxY = Math.max(0, (nextH - VIEW_SIZE) / 2);
      setOffset((prev) => ({
        x: clamp(prev.x, -nextMaxX, nextMaxX),
        y: clamp(prev.y, -nextMaxY, nextMaxY),
      }));
    }
  };

  const handleSave = () => {
    const img = imgRef.current;
    if (!img || !naturalSize) return;
    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const ratio = OUTPUT_SIZE / VIEW_SIZE;
        const drawW = dispW * ratio;
        const drawH = dispH * ratio;
        const drawX = (OUTPUT_SIZE - drawW) / 2 + clampedOffset.x * ratio;
        const drawY = (OUTPUT_SIZE - drawH) / 2 + clampedOffset.y * ratio;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        onConfirm?.(canvas.toDataURL("image/jpeg", 0.88));
      }
    } finally {
      setSaving(false);
    }
  };

  if (!imageSrc) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Geser foto untuk mengatur posisi dan gunakan slider untuk memperbesar.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>

        {/* Area Crop Interaktif */}
        <div className="flex flex-col items-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
            className="relative overflow-hidden rounded-2xl bg-slate-900 touch-none select-none cursor-grab active:cursor-grabbing ring-1 ring-slate-200"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Pratinjau potong foto"
              onLoad={handleImageLoad}
              draggable={false}
              style={{
                width: dispW,
                height: dispH,
                transform: `translate(calc(-50% + ${clampedOffset.x}px), calc(-50% + ${clampedOffset.y}px))`,
              }}
              className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            />

            {/* Bingkai Lingkaran + Vignette Gelap di Luar Lingkaran */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.52)]"
            />
          </div>

          {/* Kontrol Zoom */}
          <div className="mt-5 w-full space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
              <span>Perbesar ({Math.round(zoom * 100)}%)</span>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="text-[11px] font-bold text-brand-600 hover:underline"
              >
                Reset Posisi
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.15)}
                aria-label="Perkecil"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                -
              </button>
              <input
                type="range"
                min="1"
                max="3"
                step="0.02"
                value={zoom}
                onChange={(e) => handleZoomChange(e.target.value)}
                aria-label="Skala perbesaran foto"
                className="h-2 flex-1 cursor-pointer accent-brand-600"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.15)}
                aria-label="Perbesar"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Tombol Aksi */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100"
          >
            Batal
          </button>
          <Button
            type="button"
            size="sm"
            rounded="xl"
            isLoading={saving}
            onClick={handleSave}
          >
            Simpan Foto
          </Button>
        </div>
      </div>
    </div>
  );
}
