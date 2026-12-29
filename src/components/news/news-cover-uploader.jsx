"use client";

/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export default function NewsCoverUploader({
  value = "",
  onChange,
  onError,
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);

  const processFile = (file) => {
    if (!file || disabled) return;
    if (!ACCEPTED.includes(file.type)) {
      onError?.("Format gambar sampul harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.("Ukuran gambar sampul maksimal 5 MB.");
      return;
    }

    setProcessing(true);
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const width = 1280;
        const height = 720;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        const scale = Math.max(width / image.width, height / image.height);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        ctx.drawImage(
          image,
          (width - drawWidth) / 2,
          (height - drawHeight) / 2,
          drawWidth,
          drawHeight
        );
        onChange(canvas.toDataURL("image/jpeg", 0.85));
        setProcessing(false);
      };
      image.onerror = () => {
        onError?.("Gambar tidak dapat dibaca. Coba pilih file lain.");
        setProcessing(false);
      };
      image.src = String(reader.result);
    };
    reader.onerror = () => {
      onError?.("Gambar tidak dapat dibaca. Coba pilih file lain.");
      setProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  const handleClear = async () => {
    const confirmed = await notify.confirm({
      title: "Hapus gambar sampul?",
      text: "Gambar sampul berita akan dihapus.",
      confirmText: "Ya, hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    if (inputRef.current) inputRef.current.value = "";
    onChange("");
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const file = event.dataTransfer?.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">
          Gambar Sampul Berita (opsional)
        </span>
        <span className="text-[11px] text-slate-400">
          JPG, PNG, atau WebP • maks. 5 MB
        </span>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
          dragging
            ? "border-brand-500 bg-brand-50/70"
            : "border-slate-200 bg-slate-50/80 hover:border-brand-300"
        } ${value ? "aspect-video" : "min-h-40"}`}
      >
        {value ? (
          <img
            src={value}
            alt="Pratinjau gambar sampul berita"
            className="h-full w-full object-cover"
          />
        ) : (
          <button
            type="button"
            disabled={disabled || processing}
            onClick={() => inputRef.current?.click()}
            className="flex h-full min-h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 px-4 py-6 text-center outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-xs ring-1 ring-slate-200">
              <Icon name="camera" className="h-5 w-5" />
            </span>
            <p className="text-xs font-bold text-slate-700">
              {processing
                ? "Memproses gambar..."
                : "Klik untuk unggah gambar sampul atau seret file ke sini"}
            </p>
            <p className="text-[11px] text-slate-400">
              Disarankan rasio lanskap 16:9 agar tampil proporsional di kartu berita.
            </p>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={disabled}
          className="sr-only"
          aria-label="Unggah gambar sampul berita"
          onChange={(event) => {
            processFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>

      {value && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            rounded="lg"
            disabled={disabled || processing}
            leftIcon={<Icon name="camera" className="h-4 w-4" />}
            onClick={() => inputRef.current?.click()}
          >
            Ganti gambar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            rounded="lg"
            disabled={disabled || processing}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            leftIcon={<Icon name="trash" className="h-4 w-4" />}
            onClick={handleClear}
          >
            Hapus
          </Button>
        </div>
      )}
    </div>
  );
}
