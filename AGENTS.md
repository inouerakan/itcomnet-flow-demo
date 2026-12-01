# AGENTS.md — Website IT-Com Net

Aturan kerja untuk semua coding agent (Claude Code, Antigravity, dan lainnya).

## 1. Baca dulu, berurutan
1. `docs/PROJECT_CONTEXT.md` — apa yang dibangun dan mengapa.
2. `DESIGN.md` — sumber kebenaran visual dan motion.
3. `docs/BUILD_PLAN.md` — halaman, animasi, auth, fase, dan kriteria selesai.
4. `content/company.json` — sumber kebenaran isi.

Jika dokumen bertentangan: AGENTS.md > BUILD_PLAN.md > DESIGN.md untuk keamanan dan teknis; DESIGN.md menang untuk urusan tampilan. Laporkan konfliknya ke pemilik proyek.

## 2. Stack (terkunci)
| Bagian | Pilihan | Versi acuan (cek 26 Nov 2026) |
|---|---|---|
| Framework | Next.js App Router, React, TypeScript `strict` | next 16.4.6, react 19.3.1 |
| Styling | Tailwind CSS v4, token lewat `@theme` | 4.3.x |
| Animasi | `gsap` + `@gsap/react` (ScrollTrigger, SplitText, Flip) | gsap 3.15.x |
| Ikon | `@phosphor-icons/react` saja | 2.1.x |
| Auth | Better Auth (email + password, plugin `admin` dan `twoFactor`) | 1.7.x |
| Database | PostgreSQL + Drizzle ORM | drizzle-orm 0.45.x |
| Validasi | Zod | 4.x |
| Test | Vitest (unit), Playwright (end-to-end) | stable |
| Paket | pnpm | stable |

- Pasang versi stabil terbaru dalam major tersebut, ambil patch keamanan terbaru, commit lockfile.
- Sebelum memakai API library, baca dokumentasi versi yang terpasang. Jangan menulis API dari ingatan.
- Dependensi baru di luar tabel: jelaskan alasannya dan minta persetujuan. Tidak boleh menambah library animasi, smooth-scroll, atau UI kit lain tanpa persetujuan.

## 3. Skill wajib untuk pekerjaan UI
- `apple-design` untuk antarmuka mobile (sentuhan, gestur, hierarki, motion).
- `modern-web-guidance` (GoogleChrome) untuk penulisan kode web modern.
- Phosphor Icons untuk semua ikon.

Jika skill tidak tersedia di agent yang dipakai, katakan terus terang; jangan mengaku sudah memakainya.

## 4. Struktur folder
```
src/
  app/
    (public)/            # /, about, services, offices, experience, partners, contact
    (auth)/login/        # login, two-factor
    portal/              # area staf (terproteksi)
    api/auth/[...all]/
  components/{ui,layout,sections,motion,map}/
  content/company.json   # salin dari paket
  lib/{auth,db,gsap,env}/
  proxy.ts
public/{brand,photos,logos}/
scripts/seed-admin.ts
tests/
```

## 5. Aturan kode
- Server Component secara default. `"use client"` hanya pada komponen yang butuh interaksi atau GSAP, sekecil mungkin.
- Tidak ada `any`, tidak ada `@ts-ignore` tanpa komentar alasan.
- Warna, spacing, font, durasi, easing hanya dari token di `DESIGN.md`. Tidak ada hex lepas di komponen.
- Teks dan data perusahaan hanya dari `company.json`. Tidak ditulis keras di JSX.
- Gambar lewat `next/image` dengan `alt`, ukuran, dan `sizes`.
- Next.js 16: gunakan `proxy.ts` (bukan `middleware.ts`); `cookies()`, `headers()`, `params` di-await.

## 6. Aturan GSAP
1. Registrasi plugin satu kali di `lib/gsap`. Semua komponen mengimpor dari sana.
2. Semua animasi di dalam `useGSAP()` dengan `scope`; handler event memakai `contextSafe`.
3. Semua animasi dibungkus `gsap.matchMedia()` dengan cabang `prefers-reduced-motion`.
4. Konten harus terbaca tanpa JavaScript. State awal tersembunyi diset oleh GSAP, bukan oleh CSS.
5. Animasikan `transform` dan `opacity`. Pengecualian yang disetujui: `viewBox` peta, `clip-path` reveal gambar.
6. Elemen yang di-`pin` tidak ikut dianimasikan; animasikan anaknya.
7. SplitText: `autoSplit: true`, kembalikan tween di `onSplit`, jaga label aksesibel.
8. Nilai bergantung ukuran layar memakai fungsi + `invalidateOnRefresh: true`. Panggil `ScrollTrigger.refresh()` setelah font dan gambar penentu layout termuat.
9. `markers` dan log debug tidak boleh masuk production.
10. Dilarang scroll-jacking: tidak mengubah kecepatan scroll global dan tidak memaksa snap pada seluruh halaman.

## 7. Aturan keamanan (tidak bisa dinegosiasikan)
- Tidak ada pendaftaran publik. `emailAndPassword.disableSignUp: true`. Tidak ada tautan atau halaman sign-up. Akun hanya dibuat ADMIN.
- `proxy.ts` hanya redirect cepat. Otorisasi yang sebenarnya dicek di server pada **setiap** layout/page portal, server action, dan route handler (`requireSession()`, `requireAdmin()`).
- Menyembunyikan tombol bukan otorisasi.
- Rate limit aktif untuk endpoint auth, disimpan di database.
- 2FA TOTP wajib untuk ADMIN, dianjurkan untuk STAFF.
- Pesan gagal login generik; tidak membocorkan apakah email terdaftar.
- Cookie sesi `HttpOnly`, `Secure`, `SameSite=Lax`.
- Semua input divalidasi Zod di server.
- Rahasia hanya di environment variable. `.env*` di-gitignore; sediakan `.env.example` tanpa nilai asli. Jangan membuat kata sandi default di kode.
- Header keamanan: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`.
- Halaman `/login` dan `/portal` diberi `noindex`, tidak masuk sitemap, respons portal tidak di-cache publik.
- Jangan mencatat kata sandi, token, atau kode 2FA ke log.

## 8. Batasan konten
- Jangan mengarang: deskripsi layanan, angka proyek, testimoni, sertifikasi, nama karyawan, kategori klien, atau klaim kemitraan resmi.
- Data yang belum ada: tampilkan layout tanpa teks tersebut, catat di `docs/OPEN_ITEMS.md`. Tidak ada lorem ipsum di production.
- Logo klien dan partner tidak diwarnai ulang, didistorsi, atau dipotong.
- Referensi moisez.com hanya untuk prinsip desain. Dilarang menyalin kode, ilustrasi, teks, font, atau asetnya.

## 9. Definisi selesai (setiap tugas)
```
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```
- Playwright lulus untuk alur yang disentuh.
- Dicek pada 360, 768, 1280, dan 1920 px.
- Dicek dengan keyboard saja dan dengan reduced motion.
- Tidak ada error di console.
- Laporkan apa yang diverifikasi dan apa yang belum. Jangan menyatakan selesai jika ada perintah yang gagal.

## 10. Cara kerja
- Kerjakan satu fase `BUILD_PLAN.md` dalam satu waktu; berhenti untuk review di akhir fase.
- Commit kecil, format Conventional Commits. Push, deploy, dan migrasi database production hanya atas perintah pemilik proyek.
- Tanya dulu sebelum: mengubah skema yang merusak data, menghapus file buatan manusia, menambah layanan berbayar, atau mengubah aturan di bagian 7.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
