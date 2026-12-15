"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getSidebarCounts } from "@/features/admin/api";
import { SIDEBAR_COUNT_POLL_INTERVAL_MS } from "@/mocks/admin-sidebar-counts";

const REFRESH_EVENT = "lmi:admin-sidebar-counts-refresh";
const FOCUS_THROTTLE_MS = 30_000;

const SidebarCountsContext = createContext({
  queues: {},
  slaTargets: {},
  refresh: () => Promise.resolve(),
});

/**
 * Fungsi global untuk menyegarkan lencana sidebar Super Admin seketika.
 * Panggil dari halaman lain setelah admin menyelesaikan suatu tugas
 * (mis. menyetujui pengajuan EO, memverifikasi dokumen/rekening, memproses refund/pencairan).
 */
export function refreshSidebarCounts() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

/**
 * Satu penyedia konteks bersama untuk seluruh sidebar Dashboard Super Admin:
 * - Memuat angka sekali saat sidebar pertama tampil.
 * - Menyegarkan tiap 60 detik HANYA saat tab terlihat (document.visibilityState === "visible").
 * - Menyegarkan langsung saat tab/jendela kembali aktif.
 * - Mempertahankan angka terakhir tanpa berkedip atau menampilkan galat bila pemuatan gagal.
 */
export function SidebarCountsProvider({ children }) {
  const [state, setState] = useState({ queues: {}, slaTargets: {} });
  const inFlightRef = useRef(false);
  const lastLoadedAtRef = useRef(0);

  const loadCounts = useCallback(async ({ force = false } = {}) => {
    if (inFlightRef.current) return;
    const now = Date.now();
    if (!force && now - lastLoadedAtRef.current < FOCUS_THROTTLE_MS) return;

    inFlightRef.current = true;
    try {
      const response = await getSidebarCounts();
      lastLoadedAtRef.current = Date.now();
      if (response && response.queues) {
        setState({
          queues: response.queues,
          slaTargets: response.slaTargets || {},
        });
      }
    } catch {
      // Pertahankan angka terakhir dan jangan menampilkan galat di sidebar.
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    let intervalId = null;

    const startPollingIfVisible = () => {
      if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
      if (document.visibilityState === "visible") {
        intervalId = setInterval(() => {
          if (document.visibilityState === "visible") {
            loadCounts({ force: true });
          }
        }, SIDEBAR_COUNT_POLL_INTERVAL_MS);
      }
    };

    // Muat pertama kali saat sidebar tampil (asinkron agar tidak memicu cascading render)
    let cancelled = false;
    const initialTimer = setTimeout(() => {
      if (!cancelled) loadCounts({ force: true });
    }, 0);
    startPollingIfVisible();

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadCounts({ force: false });
        startPollingIfVisible();
      } else if (intervalId !== null) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const onWindowFocus = () => {
      if (document.visibilityState === "visible") {
        loadCounts({ force: false });
      }
    };

    const onManualRefresh = () => {
      loadCounts({ force: true });
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onWindowFocus);
    window.addEventListener(REFRESH_EVENT, onManualRefresh);

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      if (intervalId !== null) clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onWindowFocus);
      window.removeEventListener(REFRESH_EVENT, onManualRefresh);
    };
  }, [loadCounts]);

  return (
    <SidebarCountsContext.Provider
      value={{
        queues: state.queues,
        slaTargets: state.slaTargets,
        refresh: () => loadCounts({ force: true }),
      }}
    >
      {children}
    </SidebarCountsContext.Provider>
  );
}

export function useSidebarCounts() {
  return useContext(SidebarCountsContext);
}
