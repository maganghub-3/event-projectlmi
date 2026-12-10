import Icon from "@/app/landing/Icon";

const STEPS = [
  "Detail Event",
  "Kategori Tiket",
  "Detail Pemesan",
  "Pembayaran",
  "E-Ticket",
];

/**
 * Indikator tahap pemesanan (responsif mobile & desktop).
 * current: 0 = detail event, 1 = kategori tiket, 2 = detail pemesan,
 * 3 = pembayaran, 4 = e-ticket.
 * Catatan: halaman Infaq Kebaikan (/checkout/infaq) bersifat opsional di antara
 * Detail Pemesan dan Pembayaran sehingga tidak ditampilkan di stepper atas.
 */
export default function BookingSteps({ current }) {
  const safeCurrent = Math.min(STEPS.length - 1, Math.max(0, Number(current) || 0));

  return (
    <div aria-label="Tahapan pemesanan">
      {/* Tampilan Mobile: ringkas 1 baris tanpa wrapping berantakan */}
      <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 sm:hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-brand-700">
            Langkah {safeCurrent + 1} dari {STEPS.length}
          </span>
          <span className="text-xs font-extrabold text-slate-900">
            {STEPS[safeCurrent]}
          </span>
        </div>

        <ol className="mt-2.5 flex items-center">
          {STEPS.map((step, index) => {
            const done = index < safeCurrent;
            const active = index === safeCurrent;
            return (
              <li
                key={step}
                aria-current={active ? "step" : undefined}
                className={`flex items-center ${index < STEPS.length - 1 ? "flex-1" : ""}`}
              >
                <span
                  title={step}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold transition-colors ${
                    active
                      ? "bg-brand-700 text-white ring-4 ring-brand-100"
                      : done
                        ? "bg-brand-600 text-white"
                        : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {done ? <Icon name="check" className="h-3 w-3" /> : index + 1}
                </span>
                {index < STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`mx-1.5 h-0.5 flex-1 rounded-full ${
                      done ? "bg-brand-600" : "bg-slate-200"
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Tampilan Tablet/Desktop: pill horizontal */}
      <ol className="hidden sm:flex sm:flex-wrap sm:items-center sm:gap-2 text-[11px] font-bold">
        {STEPS.map((step, index) => {
          const done = index < safeCurrent;
          const active = index === safeCurrent;

          return (
            <li key={step} className="flex items-center gap-2">
              {index > 0 && <span className="text-slate-300">→</span>}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${
                  active
                    ? "bg-brand-700 text-white"
                    : done
                      ? "bg-brand-50 text-brand-700"
                      : "bg-slate-200 text-slate-500"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                    active
                      ? "bg-white/20"
                      : done
                        ? "bg-brand-700 text-white"
                        : "bg-white text-slate-500"
                  }`}
                >
                  {done ? <Icon name="check" className="h-2.5 w-2.5" /> : index + 1}
                </span>
                {step}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
