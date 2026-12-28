"use client";

import { useEffect, useState } from "react";

/**
 * Mengembalikan timestamp klien (Date.now()) setelah mount di browser.
 * Mengembalikan 0 saat SSR/prerender agar aman terhadap cacheComponents Next.js 16.
 */
export function useClientNow() {
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setNowMs(Date.now());
    });
    return () => {
      active = false;
    };
  }, []);

  return nowMs;
}
