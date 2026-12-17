"use client";

import { useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import Button from "@/components/ui/button";
import notify from "@/lib/sweetalert";

export default function ShareButton({ title }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        notify.toast("Tautan berita berhasil disalin!");
        window.setTimeout(() => setCopied(false), 2000);
        return;
      } catch {
        // fallback ke alert jika clipboard tidak tersedia
      }
    }

    notify.alert({
      title: "Bagikan Berita Ini",
      text: `Salin tautan berikut: ${url}`,
      icon: "info",
    });
  };

  const handleShareWhatsApp = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = encodeURIComponent(
      `Baca berita terbaru dari LMI Event: ${title}\n${url}`
    );
    window.open(
      `https://api.whatsapp.com/send?text=${text}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        rounded="full"
        onClick={handleShare}
        leftIcon={
          copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          ) : (
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          )
        }
        className="text-xs font-bold"
      >
        {copied ? "Tersalin" : "Salin Tautan"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        rounded="full"
        onClick={handleShareWhatsApp}
        leftIcon={<MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />}
        className="text-xs font-bold text-emerald-700 hover:bg-emerald-50 border-emerald-200"
      >
        WhatsApp
      </Button>
    </div>
  );
}
