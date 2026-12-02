import { Suspense } from "react";
import EventWizard from "./event-wizard";

async function WizardLoader({ paramsPromise, searchParamsPromise }) {
  const { id } = await paramsPromise;
  const { step } = await searchParamsPromise;
  return <EventWizard eventId={id} initialStep={Number(step) || 1} />;
}

// params/searchParams dibaca di server dan disampulkan ke Suspense supaya
// halaman tetap bisa di-prerender.
export default function EditEventPage({ params, searchParams }) {
  return (
    <Suspense
      fallback={
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat wizard acara...
        </div>
      }
    >
      <WizardLoader paramsPromise={params} searchParamsPromise={searchParams} />
    </Suspense>
  );
}
