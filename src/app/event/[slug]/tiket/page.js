import { Suspense } from "react";
import Navbar from "@/app/landing/Navbar";
import SiteFooter from "@/components/layout/site-footer";
import { BRAND } from "@/constants/brand";
import TicketResolver from "./ticket-resolver";

export const metadata = {
  title: `Pilih Tiket - ${BRAND.name}`,
  description: `Pilih kategori tiket dan paket bundling resmi di ${BRAND.name}.`,
};

async function Resolver({ paramsPromise }) {
  const { slug } = await paramsPromise;
  return <TicketResolver slug={slug} />;
}

export default function TicketTypesPage({ params }) {
  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800 flex flex-col font-sans">
      <Navbar />

      {/* Event hasil EO diresolusi di browser, shell tetap statis. */}
      <Suspense fallback={<TicketTypesSkeleton />}>
        <Resolver paramsPromise={params} />
      </Suspense>

      <SiteFooter />
    </div>
  );
}

function TicketTypesSkeleton() {
  return (
    <main role="status" aria-live="polite" className="max-w-5xl mx-auto w-full px-4 py-10 animate-pulse">
      <div className="h-3 w-40 rounded bg-slate-200" />
      <div className="mt-5 h-8 w-2/3 rounded-xl bg-slate-200" />
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <div className="h-40 rounded-3xl bg-slate-200" />
          <div className="h-40 rounded-3xl bg-slate-200" />
        </div>
        <div className="lg:col-span-4 h-64 rounded-3xl bg-slate-200" />
      </div>
      <span className="sr-only">Memuat kategori tiket</span>
    </main>
  );
}
