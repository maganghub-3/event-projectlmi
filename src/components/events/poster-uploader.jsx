"use client";

/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import Button from "@/components/ui/button";
import Icon from "@/app/landing/Icon";
import notify from "@/lib/sweetalert";

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export default function PosterUploader({ value = "", onChange, onError, error }) {
  const inputRef = useRef(null);
  const [processing, setProcessing] = useState(false);

  const processFile = (file) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      onError?.("Format poster harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_BYTES) {
      onError?.("Ukuran poster maksimal 2 MB.");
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
        onError?.("Poster tidak dapat dibaca.");
        setProcessing(false);
      };
      image.src = String(reader.result);
    };
    reader.onerror = () => {
      onError?.("Poster tidak dapat dibaca.");
      setProcessing(false);
    };
    reader.readAsDataURL(file);
  };

  const clear = async () => {
    const confirmed = await notify.confirm({
      title: "Hapus poster acara?",
      text: "Poster saat ini akan dihapus. Acara belum bisa dipublikasikan sampai poster baru diunggah.",
      confirmText: "Ya, hapus",
      cancelText: "Batal",
      danger: true,
    });
    if (!confirmed) return;
    if (inputRef.current) inputRef.current.value = "";
    onChange("");
    notify.toast("Poster acara dihapus.");
  };

  return (
    <div className="space-y-2">
      <div
        className={`relative aspect-video w-full overflow-hidden rounded-2xl border-2 border-dashed ${
          error ? "border-rose-400" : "border-brand-200"
        } bg-slate-50`}
      >
        {value ? (
          <img src={value} alt="Pratinjau poster acara" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <Icon name="camera" className="h-8 w-8 text-slate-300" />
            <p className="text-xs font-semibold text-slate-500">
              {processing ? "Memproses poster..." : "Belum ada poster"}
            </p>
            <p className="text-[11px] text-slate-400">
              {"JPG/PNG/WebP \u00B7 maks. 2 MB \u00B7 16:9"}
            </p>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Unggah poster acara"
          onChange={(event) => processFile(event.target.files?.[0])}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          rounded="lg"
          className="min-h-[44px]"
          leftIcon={<Icon name="camera" className="h-4 w-4" />}
          onClick={() => inputRef.current?.click()}
        >
          {value ? "Ganti poster" : "Pilih poster"}
        </Button>
        {value && (
          <Button
            variant="ghost"
            size="sm"
            rounded="lg"
            className="min-h-[44px] text-rose-600"
            leftIcon={<Icon name="trash" className="h-4 w-4" />}
            onClick={clear}
          >
            Hapus
          </Button>
        )}
      </div>
      <p className="text-[11px] text-slate-400">
        Poster wajib diunggah sebelum publikasi. Disarankan rasio 16:9.
      </p>
    </div>
  );
}

