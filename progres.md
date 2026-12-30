# Progres Pengembangan Frontend — LMI Event (`e:\event-lmi`)

> **Terakhir diperbarui:** 14 Desember 2026  
> **Domain Produksi / API:** `https://event.lmizakat.id`  
> **Stack:** Next.js `16.4.6` (App Router + Turbopack, `reactCompiler: true`, `cacheComponents: true`), React `19.3.0`, Tailwind CSS `4.3.3`, Prisma `7.10.1`, Node.js `v25.2.1`

---

## 1. Catatan Lingkungan & Aturan Kerja Penting

1. **Cakupan Frontend-Only:** pengerjaan difokuskan pada frontend (`src/app/**` di luar `src/app/api/**`, `src/components/**`, `src/features/**`, `src/constants/**`, `src/lib/**`, `next.config.mjs`). Backend (`src/app/api/**`, `prisma/**`, `src/lib/email.js`, `src/lib/verifikasi/**`) dikelola terpisah.
2. **Proxy Dev ke Database Server (`next.config.mjs`):**
   - Laptop frontend tidak memiliki `.env` / PostgreSQL lokal.
   - Saat `NODE_ENV === "development" && !process.env.DATABASE_URL`, semua request `/api/:path*` otomatis diteruskan (`beforeFiles` rewrite) ke `https://event.lmizakat.id/api/:path*`.
   - **Perbaikan TLS Node.js 25:** `tls.DEFAULT_ECDH_CURVE = "X25519:prime256v1"` + `https.globalAgent.keepAlive = false` + `httpAgentOptions: { keepAlive: false }` aktif khusus saat dev proxy, mengatasi `Error: read ECONNRESET` akibat paket TLS 1.3 *post-quantum* (`X25519MLKEM768`) dan socket keep-alive Nginx.
   - Semua panggilan API frontend wajib menggunakan **path relatif `/api/...`** (bukan URL absolut `https://event.lmizakat.id/api/...`).
3. **Konvensi Proyek:**
   - File `.js`/`.jsx`, warna Tailwind `brand-*`, komponen `<Button>`, notifikasi terpusat `@/lib/sweetalert` (`notify`), teks Bahasa Indonesia UTF-8 bersih (tanpa mojibake `Â`/`Ã`).
   - React 19 Hydration & Compiler: hindari `setState` sinkron di dalam `useEffect`, gunakan `useSyncExternalStore` untuk pembacaan sesi (`@/lib/session`).

---

## 2. Pekerjaan yang Sudah Selesai

### A. Autentikasi & Sesi
- `/authentication/login` (`src/app/authentication/login/page.js`): terhubung ke `POST /api/login` (path relatif `/api/login`, `credentials: "include"`) + `GET /api/me` untuk melengkapi `penyelenggaraId` bagi akun EO.
- `/authentication/register` (`src/app/authentication/register/page.js`): terhubung ke `POST /api/register` (peran `PEMBELI`).
- `src/lib/authClient.js`: memastikan `authFetch` menyertakan token + `credentials: "include"`.
- `/dashboard-eo/profil` (`src/app/dashboard-eo/profile-view.js`): tab **Keamanan Akun** terhubung ke `PATCH /api/profile` (`kataSandiLama`, `kataSandiBaru`).

### B. Pendaftaran EO, Tinjauan Admin & Perbaikan Keamanan (Tahap A–E)
- **Pendaftaran EO 2 Tahap** (`/penyelenggara/daftar` & `/penyelenggara/daftar/dokumen`):
  - `src/features/organizers/registration-service.js` (`USE_REMOTE_EO_API = true`) mengirim 1 `multipart/form-data` ke `POST /api/verifikasi-penyelenggara` (`namaPenyelenggara`, `jenisPenyelenggara` `PERUSAHAAN -> PT`, `kategoriAcaraUtama`, `kota`, `website`, `deskripsi`, `namaPic`, `emailPic`, `noWaPic`, `rekeningBank`, `ktp`, `npwp`, `dokumenLegal`).
- **Direktori & Antrean EO di Dashboard Super Admin** (`/dashboard-admin/eo/pendaftaran`, `/dashboard-admin/eo/semua`, `/dashboard-admin/eo/semua/[id]`):
  - Data dummy di `src/data/admin-dashboard-store.js` dan mock skenario review EO (`src/mocks/eo-review-scenarios.js`, `src/mocks/eo-activation-mock.js`, `src/mocks/eo-applications.js`) **sudah dihapus semua**.
  - Terhubung langsung ke `/api/verifikasi-penyelenggara/*` dan `/api/penyelenggara/*` melalui `src/features/organizers/api.js`.
  - Pembacaan catatan admin sudah diselaraskan ke field backend `catatanAdmin`.
  - Optimasi `getEoApplications`: memakai ulang `meta.total` tab aktif + cache hitungan tab 20 detik + `try/catch` agar pindah tab hanya 1 request.
  - Optimasi `src/features/admin/sidebar-counts-context.js`: `FOCUS_THROTTLE_MS` dinaikkan menjadi 30 detik.
- **Perbaikan Keamanan & Kejelasan Halaman `/dashboard-admin/eo/pendaftaran/[id]`:**
  - **Tahap A:** Menghapus seluruh tampilan kata sandi sementara (`kataSandiSementara`) & tombol *Salin Pesan Kredensial*; diganti panel **Undangan Aktivasi** (`eo-activation-invite-panel.js`) dengan status `TERKIRIM`, `GAGAL_KIRIM`, `KEDALUWARSA`, `MENUNGGU_AKTIVASI`, serta aksi *Kirim ulang undangan*.
  - **Tahap B:** Membersihkan semua kode peran internal (`ADMIN_EVENT`) dan variabel konfigurasi (`RESEND_API_KEY`) dari UI; status pascapersetujuan menjadi **Menunggu aktivasi**; tombol keputusan diganti **Ringkasan Hasil Keputusan** setelah diputuskan.
  - **Tahap C:** Modal alasan terstruktur (`eo-decision-reason-modal.js`) wajib untuk *Minta Perbaikan*, *Tolak Pengajuan*, dan *Cabut Persetujuan*; konfirmasi `notify.confirm` menyebut akibat; proteksi klik ganda (`busyRef`); validasi prasyarat berkas; titik sambung verifikasi ulang 2FA (`verifyAdminReauthStep` + TODO).
  - **Tahap D:** Pratinjau dokumen (`src/components/eo/document-preview-modal.js`) memuat berkas via `getDocumentPreview` (Blob URL sementara), berwatermark tipis *"Hanya untuk verifikasi LMI Event"*, tanpa tombol unduh, dan `URL.revokeObjectURL` otomatis saat modal ditutup.
  - **Tahap E:** Kartu rekening pencairan (`eo-bank-account-card.js`) tampil tersamar bawaan (`•••• •••• XXXX`), tombol *Tampilkan nomor* membuka nomor penuh 30 detik dengan hitungan mundur (maksimal 1 terbuka serentak), jejak pembukaan *"Dibuka oleh [admin], [waktu]"*, penanda kecocokan nama, dan tombol *Salin* berizin.

### C. Dashboard Pembeli (`/dashboard-user/*`) — Terintegrasi API Riil
- `src/app/dashboard-user/_data/orders.js`:
  - Menghapus data contoh dummy dan mengganti `/api/dashboard-user` (404) dengan `GET /api/pesanan/me`, `GET /api/pesanan/[id]`, `PATCH /api/pesanan/[id]` (batal pesanan `MENUNGGU`), `GET /api/tiket/[id]`, dan `POST /api/tiket/me`.
  - Dioptimalkan: Beranda & Pesanan hanya 1 request (`includeDetails: false`), Tiket Saya hanya melengkapi detail untuk pesanan `DIBAYAR`, dilengkapi cache memori 15 detik + deduplikasi request in-flight.
- `src/app/dashboard-user/profil/page.js`:
  - Form profil + keamanan digabung dalam 1 kartu 2 tab (*Informasi Profil* & *Keamanan & Kata Sandi*), tombol ubah email rapi sejajar, ditambah input **Kota Domisili**.
  - Terhubung penuh ke `GET`/`PATCH /api/profile` dan `POST /api/logout`.
- `src/app/dashboard-user/pesanan/[id]/page.js`: menampilkan rincian lengkap (termasuk **Infaq Kebaikan** `donasi`) dan tombol **Batalkan pesanan** untuk status `MENUNGGU`.
- `src/app/dashboard-user/tiket/page.js` & `tiket/[code]/page.js`: pembaruan nama pemegang tiket via `POST /api/tiket/me` dan tampilan detail QR via `GET /api/tiket/[id]`.
- `src/app/dashboard-user/buyer-dashboard-shell.js`: tombol aksi rata kanan.

### D. Modul Berita & Blog — Terintegrasi API Riil
- `src/features/news/api.js`: lapisan API terpusat untuk `GET`/`POST /api/berita` dan `GET`/`PATCH`/`DELETE /api/berita/[slug]`.
- `src/app/landing/blog.js`: menampilkan berita `PUBLISH` publik via `GET /api/berita` (`credentials: "omit"` agar tetap tampil publik meski sedang login sebagai Admin/EO).
- `src/app/blog/[slug]/BlogArticleClient.js`: halaman detail berita via `GET /api/berita/[slug]` (mendukung pratinjau draft bagi pemilik) + rekomendasi berita lainnya.
- `src/components/news/news-manager.jsx` & `src/components/news/news-editor.jsx` (dipakai di `/dashboard-admin/berita` dan `/dashboard-eo/berita`):
  - Terhubung ke CRUD `/api/berita` & `/api/berita/[slug]`, status `DRAFT`/`PUBLISH`, dan input URL gambar sampul (maks. 255 karakter sesuai `GAMBAR_MAX` backend).

### E. Halaman Publik Baru, Navigasi & Footer
- **`/syarat-dan-ketentuan`** (`src/app/syarat-dan-ketentuan/page.js`, `terms-view.js`): template 10 pasal, latar putih (`bg-white`), teks rata kanan-kiri (`text-justify`), Daftar Isi sticky dengan *scroll-spy* biru aktif.
- **`/kebijakan-privasi`** (`src/app/kebijakan-privasi/page.js`, `privacy-view.js`): template 10 bagian, latar putih, rata kanan-kiri, Daftar Isi sticky dengan *scroll-spy* biru aktif.
- **`/faq`** (`src/app/faq/page.js`, `faq-view.js`): dipindahkan dari landing ke halaman mandiri, latar putih, kotak pencarian cepat, 1 daftar akordeon utuh tanpa pembagian kategori, animasi vertikal halus tanpa melebar. File lama `src/app/landing/bantuan.js` sudah dihapus.
- **`/validasi-tiket`** (`src/app/validasi-tiket/page.js`, `ticket-validation-view.js`, `src/features/tickets/validation-api.js`): halaman publik cek keaslian tiket dengan form **ID Pesanan** & **Email Pemesan**, siap memanggil `POST /api/tiket/cek-keaslian` dengan fallback ke pesanan lokal.
- `src/lib/useActiveSection.js`: hook *scroll-spy* untuk Daftar Isi halaman legal.
- `src/app/landing/Navbar.js`: menu **Bantuan** diganti menjadi **Hubungi Kami** (`/hubungi-kami`), tombol duplikat **Hubungi Kami** di kanan desktop & bawah mobile dihapus.
- `src/components/layout/site-footer.jsx`: tautan **Syarat & Ketentuan**, **Kebijakan Privasi**, **FAQ**, dan **Validasi Tiket** sudah diarahkan ke rute barunya masing-masing.

### F. Perbaikan UI/UX & Mobile
- **Hero Banner Carousel** (`src/app/landing/banner.js`): diubah menjadi *seamless infinite loop* (kloning tepi) sehingga setelah banner terakhir langsung meluncur maju ke banner pertama tanpa memutar balik.
- **Layout Mobile Infaq Kebaikan:**
  - `/checkout/infaq` (`src/app/checkout/infaq/infaq-view.js` & `src/components/booking/mobile-bottom-bar.js`): menambahkan `grid-cols-1`, `min-w-0`, `overflow-x-clip`, dan merapikan bar bawah mobile agar tidak kepotong.
  - `/dashboard-admin/infaq` (`src/app/dashboard-admin/infaq/infaq-programs-view.js`): menambahkan tampilan kartu khusus mobile (`md:hidden`) agar tidak terpotong tabel lebar, merapikan tab mobile & form preset.
- **Sidebar Footer** (`src/components/layout/sidebar.jsx`): menyembunyikan label peran `user.caption` jika teksnya sama dengan `user.name` (mengatasi tampilan dobel `superadmin` / `Super Admin`).
- **Chrome Mobile Pull-to-Refresh:** perbaikan agar halaman bisa ditarik ke bawah untuk refresh.

---

## 3. Matriks Status Integrasi API Backend (41 Endpoint)

### Sudah Terintegrasi di Frontend
| Endpoint | Dipakai di |
| --- | --- |
| `POST /api/login`, `POST /api/logout`, `GET /api/me` | Login, Navbar, Sidebar, Dashboard Profil |
| `POST /api/register` | `/authentication/register` |
| `POST /api/auth/forgot-password` | Lupa kata sandi |
| `GET` / `PATCH /api/profile` | `/dashboard-user/profil` & `/dashboard-eo/profil` |
| `GET` / `POST /api/verifikasi-penyelenggara` | `/penyelenggara/daftar/dokumen`, `/dashboard-admin/eo/pendaftaran`, Sidebar |
| `GET` / `PATCH /api/verifikasi-penyelenggara/[id]` | `/dashboard-admin/eo/pendaftaran/[id]` |
| `GET /api/verifikasi-penyelenggara/[id]/dokumen` | Modal pratinjau dokumen berwatermark |
| `GET` / `PATCH /api/penyelenggara` & `/api/penyelenggara/[id]` | `/dashboard-admin/eo/semua` & detail |
| `GET /api/pesanan/me`, `GET` / `PATCH /api/pesanan/[id]` | `/dashboard-user`, `/dashboard-user/pesanan` & detail |
| `GET` / `POST /api/tiket/me`, `GET /api/tiket/[id]` | `/dashboard-user/tiket` & detail QR |
| `GET` / `POST /api/berita`, `GET` / `PATCH` / `DELETE /api/berita/[slug]` | `/landing` (Blog), `/blog/[slug]`, `/dashboard-admin/berita`, `/dashboard-eo/berita` |

### Siap Diintegrasikan Berikutnya (Prioritas)
1. **Event, Kategori Tiket, Paket Bundling & Kode Promo:**
   - `/api/events`, `/api/events/[id]` → Landing, `/explore`, `/event/[slug]`, `/dashboard-eo/events`, `/dashboard-admin/events`.
   - `/api/kategori-tiket`, `/api/kategori-tiket/[id]` & `/api/paket-bundling`, `/api/paket-bundling/[id]` → Kelola tiket EO & halaman beli tiket.
   - `/api/kode-promo`, `/api/kode-promo/[id]`, `POST /api/kode-promo/validate` → Kelola promo EO & validasi kupon checkout.
2. **Checkout & Pembayaran Midtrans:**
   - `POST /api/pesanan` (sudah mendukung `donasi`) & `GET`/`POST /api/payment/midtrans` → `/checkout`.
3. **Check-in / Validasi Scan QR (Dashboard EO & Admin):**
   - `POST` & `GET /api/validasi-tiket` → Scanner peserta hari-H & riwayat validasi.
4. **Keuangan, Biaya Platform & Pencairan Dana:**
   - `/api/biaya-platform`, `/api/biaya-platform/[id]` → `/dashboard-admin/pengaturan`.
   - `/api/penarikan-dana`, `/api/penarikan-dana/[id]` → `/dashboard-eo/pencairan` & `/dashboard-admin/keuangan`.
   - `/api/penarikan-donasi`, `/api/penarikan-donasi/[id]` → Pencairan dana infaq di Dashboard Admin.
5. **Manajemen Pengguna & Reset Password:**
   - `GET /api/register` *(Super Admin)* & `/api/admin-event`, `/api/admin-event/[id]` → `/dashboard-admin/pengguna`.
   - `POST /api/auth/reset-password` → Halaman reset password publik.

### Fitur Frontend yang Masih Menunggu Endpoint Backend
- **Upload file logo & banner Penyelenggara (EO) — lihat detail spesifikasi di [`docs/backend-eo-logo-upload.md`](docs/backend-eo-logo-upload.md):**
  - Kolom `Penyelenggara.logo` di `prisma/schema.prisma` bertipe `VarChar(255)` sehingga file unggahan base64 tidak bisa disimpan via `PUT /api/penyelenggara/[id]`, dan di database server nilainya masih `null` sehingga logo EO tidak tampil di halaman Event maupun Detail EO (`/penyelenggara/[slug]`).
  - Disarankan menambah `POST /api/penyelenggara/[id]/logo` (`multipart/form-data`, JPG/PNG/WEBP maks. 2 MB) & `GET /api/penyelenggara/[id]/logo/file?name=...` (publik), meniru pola `POST /api/events/[id]/poster` + `GET /api/events/[id]/poster/file`.
  - *(Opsional untuk banner EO)*: tambah kolom `banner String? @db.VarChar(255)` pada model `Penyelenggara` + endpoint `/banner` & `/banner/file`.
  - *(Workaround sementara di frontend)*: form Profil Organisasi EO sudah mendukung input **URL Logo Publik** (≤ 255 karakter) yang langsung tersimpan ke server, disertai keterangan jelas untuk unggahan file lokal.
- **Upload gambar berita/event dari lokal:** butuh `POST /api/upload` (mengembalikan URL < 255 karakter) atau dukungan `multipart/form-data` di `/api/berita`.
- **Undangan aktivasi EO & aksi lanjutan review EO:**
  - `PATCH /api/verifikasi-penyelenggara/[id]` masih membuat `kataSandiSementara` di backend (`src/app/api/verifikasi-penyelenggara/[id]/route.js:111,215` — frontend sudah sengaja mengabaikannya). Perlu diubah ke token undangan aktivasi sekali pakai (72 jam).
  - Endpoint belum ada: `POST /api/verifikasi-penyelenggara/[id]/kirim-ulang-undangan`, `POST /api/verifikasi-penyelenggara/[id]/cabut-persetujuan`, status `MENUNGGU_EO` (minta perbaikan + tautan revisi bertoken), dan endpoint audit buka nomor rekening + 2FA admin.
- **Validasi keaslian tiket publik tanpa login:** butuh `POST /api/tiket/cek-keaslian` (`{ nomorPesanan, email }`).
- **Refund pembeli (`/dashboard-user/bantuan`):** masih menunggu endpoint refund pembeli di backend.
- **Katalog program Infaq Kebaikan (`/dashboard-admin/infaq` & `/checkout/infaq`):** masih menggunakan store lokal browser (`infaq-catalog-store`).
- **Tautan Kebijakan Cookie di footer:** saat ini masih mengarah ke `/#bantuan` (bisa diarahkan ke `/kebijakan-privasi#cookie-penyimpanan` atau dibuatkan halaman sendiri).

---

## 4. Keputusan Produk & Keamanan Final (Jangan Regresi)
- Admin **tidak pernah** melihat, menyalin, atau mengirim kata sandi EO.
- Status akun EO setelah disetujui adalah **Menunggu aktivasi** (tanpa kode peran internal `ADMIN_EVENT` atau nama env `RESEND_API_KEY` di layar).
- Dokumen identitas (KTP/NPWP/legal) hanya tampil di modal berwatermark tanpa tombol unduh, Blob URL langsung di-revoke saat ditutup, dan tidak pernah disimpan di URL/storage/console.
- Nomor rekening tampil tersamar bawaan, terbuka maksimal 30 detik (1 nomor per waktu) dengan jejak pembukaan.

---

## 5. Status Verifikasi Terakhir
- `npx eslint`: **0 error, 0 warning** pada seluruh file `src/` yang diubah/dibuat.
- `npm test`: **37/37 unit test lolos**.
- `npm run build`: **lolos** (98/98 halaman terkompilasi — catatan: di lingkungan tanpa jaringan, `next/font/google` butuh akses internet saat build).
- **Catatan Git:** perubahan di working tree saat ini belum di-commit (termasuk edit manual user pada `src/app/api/register/route.js`). Disarankan review `git diff` dan commit sebelum memulai integrasi modul berikutnya (**Event + Tiket + Promo + Checkout Midtrans**).
