import Link from "next/link";
import Button from "@/components/ui/button";

export const metadata = { title: "Pendaftaran Penyelenggara - LMI Event" };

export default function OrganizerRegistrationPage() {
  return <main className="mx-auto max-w-2xl px-4 py-16">
    <p className="text-sm font-bold text-brand-700">Mitra LMI Event</p>
    <h1 className="mt-2 text-3xl font-black text-slate-950">Daftar sebagai penyelenggara</h1>
    <p className="mt-4 text-slate-600">Hubungi tim kami untuk memulai pendaftaran dan pemeriksaan data penyelenggara.</p>
    <div className="mt-7 flex flex-wrap gap-3">
      <Button href="/hubungi-kami">Hubungi tim pendaftaran</Button>
      <Link href="/dashboard-user" className="inline-flex items-center rounded-full border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700">Kembali ke akun</Link>
    </div>
  </main>;
}
