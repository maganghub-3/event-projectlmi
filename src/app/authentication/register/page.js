"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  BarChart3,
  Lock,
  Mail,
  Phone,
  QrCode,
  ShieldCheck,
  User,
} from "lucide-react";
import { Form } from "@/components/ui/form";
import notify from "@/lib/sweetalert";
import { registerSchema } from "@/lib/schemas/auth";
import { BRAND } from "@/constants/brand";
import AuthShell, {
  AuthPillField,
  AuthSubmitButton,
} from "../_components/auth-shell";

const REGISTER_SLIDES = [
  {
    title: "Pesan Tiket Lebih Cepat",
    description:
      "Simpan riwayat pesanan dan akses semua e-ticket resmi Anda kapan saja dari satu akun.",
    icon: ShieldCheck,
  },
  {
    title: "E-Ticket & QR Instan",
    description:
      "Tiket elektronik langsung terbit setelah pembayaran dan siap dipindai di pintu masuk venue.",
    icon: QrCode,
  },
  {
    title: "Transparan & Terpercaya",
    description:
      "Dukung acara favorit sekaligus berbagi kebaikan bersama ekosistem resmi LMI Event.",
    icon: BarChart3,
  },
];

async function registerUser({ nama, email, password, noHp }) {
  let response;
  try {
    response = await fetch("http://103.145.35.158:3000/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama, email, password, noHp: noHp || null }),
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server pendaftaran. Periksa koneksi atau coba lagi.",
    );
  }

  let result = {};
  try {
    result = await response.json();
  } catch {
    /* Respons tanpa JSON */
  }

  if (!response.ok) {
    throw new Error(
      result.error || "Pendaftaran belum berhasil. Silakan periksa data Anda.",
    );
  }

  return result;
}

export default function RegisterPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [registerError, setRegisterError] = useState("");

  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      nama: "",
      email: "",
      noHp: "",
      password: "",
      confirmPassword: "",
    },
  });

  const clearError = () => {
    if (registerError) setRegisterError("");
  };

  const onSubmit = async (values) => {
    setRegisterError("");
    try {
      await registerUser({
        nama: values.nama.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        noHp: values.noHp?.trim() || "",
      });
      notify.success(
        "Akun berhasil dibuat! Silakan masuk menggunakan akun Anda.",
      );
      router.push("/authentication/login");
    } catch (err) {
      setRegisterError(
        err?.message || "Pendaftaran belum berhasil. Silakan coba lagi.",
      );
    }
  };

  return (
    <AuthShell
      slides={REGISTER_SLIDES}
      subtitle={`Buat akun untuk masuk ke ${BRAND.name}`}
      gridClassName="lg:grid-cols-[1.05fr_460px]"
      cardClassName="max-w-115"
      footer={
        <div className="mt-5 space-y-2 border-t border-slate-300/60 pt-4 text-center text-xs text-slate-600">
          <p>
            Sudah punya akun?{" "}
            <Link
              href="/authentication/login"
              className="font-bold text-brand-700 transition hover:text-brand-800 hover:underline"
            >
              Masuk ke Akun
            </Link>
          </p>
          <p className="text-[11px] text-slate-500">
            Ingin membuat event?{" "}
            <Link
              href="/penyelenggara/daftar"
              className="font-bold text-slate-700 transition hover:text-brand-700 hover:underline"
            >
              Daftar sebagai Penyelenggara (EO)
            </Link>
          </p>
        </div>
      }
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="mt-5 space-y-3 animate-fade-up"
          style={{ animationDelay: "70ms" }}
        >
          <AuthPillField
            control={form.control}
            name="nama"
            icon={User}
            autoComplete="name"
            placeholder="Nama Lengkap *"
            ariaLabel="Nama Lengkap"
            onClearError={clearError}
          />

          <AuthPillField
            control={form.control}
            name="email"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="Alamat Email *"
            ariaLabel="Alamat Email"
            onClearError={clearError}
          />

          <AuthPillField
            control={form.control}
            name="noHp"
            icon={Phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="No. Handphone"
            ariaLabel="Nomor Handphone"
            onClearError={clearError}
          />

          <AuthPillField
            control={form.control}
            name="password"
            icon={Lock}
            isPassword
            showPassword={showPassword}
            onTogglePassword={() => setShowPassword((prev) => !prev)}
            autoComplete="new-password"
            placeholder="Kata Sandi (min. 6 karakter) *"
            ariaLabel="Kata Sandi"
            onClearError={clearError}
          />

          <AuthPillField
            control={form.control}
            name="confirmPassword"
            icon={Lock}
            isPassword
            showPassword={showConfirmPassword}
            onTogglePassword={() => setShowConfirmPassword((prev) => !prev)}
            autoComplete="new-password"
            placeholder="Ulangi Kata Sandi *"
            ariaLabel="Konfirmasi Kata Sandi"
            showLabel="Lihat konfirmasi kata sandi"
            hideLabel="Sembunyikan konfirmasi kata sandi"
            onClearError={clearError}
          />

          {registerError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50/95 px-4 py-2.5 text-xs font-semibold text-rose-700"
            >
              {registerError}
            </div>
          )}

          <AuthSubmitButton isLoading={form.formState.isSubmitting}>
            Daftar Sekarang
          </AuthSubmitButton>
        </form>
      </Form>
    </AuthShell>
  );
}
