"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BarChart3, Lock, Mail, QrCode, ShieldCheck } from "lucide-react";
import Button from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import notify from "@/lib/sweetalert";
import { getHomePath, safeRedirect } from "@/lib/auth-utils";
import { saveSession } from "@/lib/session";
import { clearToken, setToken } from "@/lib/authClient";
import { loginSchema } from "@/lib/schemas/auth";
import { BRAND } from "@/constants/brand";
import { isInternalAdminRole } from "@/constants/admin-roles";
import { readAdminStore } from "@/data/admin-dashboard-store";
import AuthShell, {
  AuthPillField,
  AuthSubmitButton,
} from "../_components/auth-shell";

const LOGIN_SLIDES = [
  {
    title: "Tiket Resmi Terenkripsi",
    description:
      "Setiap e-ticket dilengkapi kode QR unik anti-duplikasi yang langsung terhubung ke akun pembeli.",
    icon: ShieldCheck,
  },
  {
    title: "Gate Check-in Instan",
    description:
      "Validasi kehadiran peserta cepat di pintu masuk acara tanpa antrean panjang.",
    icon: QrCode,
  },
  {
    title: "Pantauan Penjualan Real-Time",
    description:
      "Kelola kuota tiket, transaksi pembayaran, dan laporan performa acara dalam satu panel.",
    icon: BarChart3,
  },
];

function mapPeranToRole(peran) {
  if (isInternalAdminRole(peran)) return "super_admin";
  if (peran === "ADMIN_EVENT") return "organizer";
  return "buyer";
}

function loginWithLocalManagedAccount(email, password) {
  const store = readAdminStore();
  const matched = (store.users || []).find(
    (item) =>
      (isInternalAdminRole(item.role) || item.role === "ADMIN_EVENT") &&
      String(item.email || "")
        .trim()
        .toLowerCase() === email &&
      typeof item.password === "string" &&
      item.password.length > 0,
  );
  if (!matched) return null;
  if (matched.password !== password) {
    throw new Error(
      "Email atau kata sandi tidak cocok. Silakan periksa kembali.",
    );
  }
  if (matched.status === "DIBLOKIR") {
    throw new Error("Akun ini sedang diblokir oleh Super Admin.");
  }
  return {
    token: null,
    user: {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      penyelenggaraId: matched.penyelenggaraId ?? null,
      peran: matched.role,
      roles: [mapPeranToRole(matched.role)],
      mustChangePassword: Boolean(matched.mustChangePassword),
      demo: true,
    },
  };
}

async function loginWithPassword(email, password) {
  const managedAccount = loginWithLocalManagedAccount(email, password);
  if (managedAccount) return managedAccount;

  let response;
  try {
    response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server login. Periksa koneksi atau coba lagi.",
    );
  }

  let result = {};
  try {
    result = await response.json();
  } catch {
    /* Respons tanpa JSON: gunakan pesan umum. */
  }

  if (response.status === 503) {
    throw new Error(
      result.error ||
        "Layanan sedang tidak tersedia. Silakan coba beberapa saat lagi.",
    );
  }

  if (!response.ok) {
    throw new Error(
      result.error ||
        "Email atau kata sandi tidak cocok. Silakan periksa kembali.",
    );
  }

  let penyelenggaraId = result.penyelenggaraId ?? null;
  let accountStatus = result.status ?? "AKTIF";
  let accountPhone = result.noHp ?? result.phone ?? "";
  if (result.token) {
    try {
      const meRes = await fetch("/api/me", {
        headers: { Authorization: `Bearer ${result.token}` },
        credentials: "include",
        cache: "no-store",
      });
      if (meRes.ok) {
        const meJson = await meRes.json().catch(() => ({}));
        if (meJson.penyelenggaraId != null) {
          penyelenggaraId = meJson.penyelenggaraId;
        }
        if (meJson.status) {
          accountStatus = meJson.status;
        }
        if (meJson.noHp) {
          accountPhone = meJson.noHp;
        }
      }
    } catch {
      /* Abaikan jika /api/me gagal; gunakan data login utama. */
    }
  }

  const normalizedRole = mapPeranToRole(result.peran);
  const organizer =
    normalizedRole === "organizer"
      ? {
          status:
            String(accountStatus || "").toUpperCase() === "NONAKTIF"
              ? "suspended"
              : "approved",
        }
      : undefined;

  return {
    token: result.token || null,
    user: {
      id: result.id,
      name: result.nama,
      email: result.email,
      phone: accountPhone || "",
      status: accountStatus,
      penyelenggaraId,
      peran: result.peran,
      roles: [normalizedRole],
      ...(organizer ? { organizer } : {}),
    },
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", rememberMe: false },
  });

  const clearError = () => {
    if (authError) setAuthError("");
  };

  const onSubmit = async (values) => {
    setAuthError("");
    try {
      const { user, token } = await loginWithPassword(
        values.email.trim().toLowerCase(),
        values.password,
      );
      saveSession(user, { remember: values.rememberMe });
      if (token) setToken(token, { remember: values.rememberMe });
      else clearToken();
      notify.toast("Login berhasil!");
      const redirect = new URLSearchParams(window.location.search).get(
        "redirect",
      );
      router.push(safeRedirect(redirect, getHomePath(user)));
    } catch (err) {
      setAuthError(
        err?.message ||
          "Email atau kata sandi tidak cocok. Silakan periksa kembali.",
      );
    }
  };

  const handleForgotPassword = () => {
    setForgotEmail(form.getValues("email")?.trim() || "");
    setForgotOpen(true);
  };

  const handleSubmitForgotPassword = async (e) => {
    e.preventDefault();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail) {
      notify.error("Masukkan alamat email akun Anda terlebih dahulu.");
      return;
    }

    setForgotSubmitting(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          result.error || "Gagal memproses permintaan reset kata sandi.",
        );
      }
      setForgotOpen(false);
      notify.success(
        result.message ||
          "Jika email terdaftar, instruksi reset kata sandi telah dikirim.",
      );
    } catch (err) {
      notify.error(
        err?.message || "Gagal memproses permintaan reset kata sandi.",
      );
    } finally {
      setForgotSubmitting(false);
    }
  };

  const forgotModal = forgotOpen && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={() => setForgotOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-extrabold text-slate-900">
          Reset Kata Sandi
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Masukkan email akun Anda. Sistem akan membuat token reset kata sandi
          jika email terdaftar.
        </p>

        <form onSubmit={handleSubmitForgotPassword} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Alamat Email
            </label>
            <Input
              id="forgot-email"
              type="email"
              required
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="nama@email.com"
              className="h-11 rounded-full border-slate-200 bg-slate-50/60 px-4 text-base sm:text-sm focus-visible:border-brand-500 focus-visible:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <Button
              type="submit"
              size="sm"
              rounded="full"
              isLoading={forgotSubmitting}
            >
              Kirim Permintaan Reset
            </Button>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <AuthShell
      slides={LOGIN_SLIDES}
      title="Selamat Datang Kembali"
      subtitle={`Masuk ke akun ${BRAND.name} Anda`}
      extra={forgotModal}
      footer={
        <div className="mt-6 space-y-2 border-t border-slate-300/60 pt-4 text-center text-xs text-slate-600">
          <p>
            Belum punya akun?{" "}
            <Link
              href="/authentication/register"
              className="font-bold text-brand-700 transition hover:text-brand-800 hover:underline"
            >
              Daftar Sekarang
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
          className="mt-6 space-y-3.5 animate-fade-up"
          style={{ animationDelay: "70ms" }}
        >
          <AuthPillField
            control={form.control}
            name="email"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="Alamat Email"
            onClearError={clearError}
          />

          <AuthPillField
            control={form.control}
            name="password"
            icon={Lock}
            isPassword
            showPassword={showPassword}
            onTogglePassword={() => setShowPassword((prev) => !prev)}
            autoComplete="current-password"
            placeholder="Kata Sandi"
            onClearError={clearError}
          />

          <div className="flex items-center justify-between px-1 pt-0.5">
            <FormField
              control={form.control}
              name="rememberMe"
              render={({ field }) => (
                <FormItem className="flex items-center space-y-0">
                  <FormControl>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                      <input
                        type="checkbox"
                        checked={field.value}
                        onChange={field.onChange}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-brand-600 focus:ring-brand-500"
                      />
                      <span>Ingat saya</span>
                    </label>
                  </FormControl>
                </FormItem>
              )}
            />

            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-xs font-bold text-brand-700 transition hover:text-brand-800 hover:underline cursor-pointer"
            >
              Lupa kata sandi?
            </button>
          </div>

          {authError && (
            <div
              id="form-error"
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50/95 px-4 py-2.5 text-xs font-semibold text-rose-700"
            >
              {authError}
            </div>
          )}

          <AuthSubmitButton isLoading={form.formState.isSubmitting}>
            Masuk ke Akun
          </AuthSubmitButton>
        </form>
      </Form>
    </AuthShell>
  );
}
