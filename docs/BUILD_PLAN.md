# Instruksi Perancangan

## 1. Peta situs
| Route | Isi | Momen animasi utama |
|---|---|---|
| `/` | Ringkasan semua bagian | Hero chevron + judul |
| `/about` | Profil, Value for Money, legalitas KBLI | Teks terbaca bertahap |
| `/services` | 8 layanan, 8 kapabilitas | Galeri horizontal |
| `/offices` | Peta dan 3 alamat | Zoom peta |
| `/experience` | Klien | Grid logo + filter lokasi PLN |
| `/partners` | Technology partner | Dua baris marquee |
| `/contact` | Kontak | Slogan bertumpuk |
| `/login`, `/login/two-factor` | Staf | Minimal |
| `/portal` | Dashboard | Tanpa animasi dekoratif |
| `/portal/account` | Ganti kata sandi, 2FA | — |
| `/portal/users` | ADMIN: kelola akun | — |

Navigasi publik: About, Services, Offices, Experience, Partners, Contact. "Staff Login" kecil di header dan footer.

## 2. Spesifikasi halaman publik
Token motion ada di DESIGN.md §8. "Mobile" = lebar < 768px.

### 2.1 Home `/`
| Seksi | Layout | Animasi | Mobile / reduced motion |
|---|---|---|---|
| Hero (100svh) | Judul display 3 baris: "ICT Solutions / & Systems / Integration", lead "Since 2009", 2 tombol, status bar | Timeline ≤1.6s: grid intro → line reveal → garis aksen → chevron masuk dari kiri | Tanpa grid intro / tampil langsung |
| 01 About | Kalimat pertama profil ukuran h2, foto interior 5 kolom | Kata berubah muted → ink mengikuti scroll; image reveal | Reveal sekali / statis |
| 02 Services | 8 baris bernomor | Hover desktop: gambar muncul mengikuti kursor (`quickTo`) | Gambar tampil di bawah nama |
| 03 Offices | Peta statis penuh + 3 nama kota, tombol ke `/offices` | Pin muncul berurutan | Sama / statis |
| 04 Experience | 8–12 logo pilihan | Stagger fade | Statis |
| 05 Partners | Satu baris logo | Marquee pelan, ada tombol jeda | Grid / grid |
| Footer | Slogan di blok orange | Baris slogan naik bergantian | Statis |

Judul harus ada di HTML server dan tidak menunggu animasi untuk menjadi LCP.

### 2.2 About `/about`
1. Judul "About us" + garis aksen.
2. Tiga paragraf profil, line reveal per paragraf.
3. Blok "Value for Money" selebar layar, latar ink, teks display bergeser horizontal ringan (scrub).
4. Foto ruang kerja: 3 gambar dengan parallax kecil (±8%).
5. Legalitas `#legal`: tabel KBLI dua kelompok; baris muncul bertahap. Tanpa pin.

### 2.3 Services `/services`
- Desktop: seksi di-pin, 8 panel bergeser horizontal (`x`, `ease: "none"`, `end` = lebar lintasan). Tiap panel: nomor, nama, foto. Gunakan `containerAnimation` untuk reveal dalam panel. Progres "03 / 08".
- Panel lebar maksimal ±620px agar foto tidak pecah.
- Fokus keyboard ke panel harus menggeser halaman ke posisi panel tersebut; urutan DOM = urutan visual.
- Mobile dan reduced motion: daftar vertikal biasa.
- Setelahnya: "Capabilities", daftar 8 butir, garis pemisah digambar saat masuk layar.
- `description` masih `null`: jangan tampilkan area kosong dan jangan mengarang.
- PDF menempatkan 8 butir kapabilitas di samping Perimeter Protection. Tampilkan terpisah sampai hubungannya dikonfirmasi.

### 2.4 Offices `/offices` — fitur utama
Acuan yang sudah diuji di Chrome headless (1200×750 dan 390×780): `reference/map-zoom-prototype.html`.

**Data:** `assets/map/indonesia.svg` (Natural Earth via `world-atlas`, proyeksi Mercator, kanvas 2000×800) dan `offices.json`.

**Teknik:** satu SVG; "kamera" `{cx, cy, w}` ditween GSAP, lalu `viewBox` dihitung tiap frame dengan tinggi mengikuti rasio stage. Pin dan label diskalakan balik `w / lebarPiksel`. Jangan memakai CSS `scale` pada SVG raksasa (buram) dan tidak perlu library peta.

**Timeline** (`pin`, `scrub: 0.6`, `end: "+=500%"`):

| Tahap | Kamera (`w`) | Yang tampil |
|---|---|---|
| 0 Indonesia | 2000 | Judul "Our Office", garis pantai fade-in, pin jatuh berurutan |
| 1 Jawa | 220 | Tiga pin + garis penghubung digambar dari Bandung |
| 2 Bandung | 90 | Kartu Head Office |
| 3 Cirebon | 90 | Kartu Branch Office |
| 4 Yogyakarta | 90 | Kartu Branch Office |
| 5 Kembali | 2000 | Ringkasan 3 kantor |

Prototype sudah memuat gerak kamera dan kartu. Judul, pin jatuh, garis penghubung, cincin, ringkasan akhir, tombol kota, daftar alamat, dan tampilan reduced motion (prototype hanya menampilkan overview statis) masih harus dibuat.

**Wajib:**
- Tombol "Bandung / Cirebon / Yogyakarta" yang memindahkan scroll ke label timeline (`scrollTrigger.labelToScroll`), bisa dengan keyboard, dengan `aria-current`. Sediakan juga "Skip map".
- Daftar ketiga alamat sebagai HTML biasa di bawah peta (SEO, pembaca layar, tanpa JS).
- Mobile: kartu di bawah, kamera digeser agar pin tidak tertutup; `end` boleh `+=400%`; label overview disembunyikan.
- Reduced motion: tanpa pin; peta statis level Jawa + tiga kartu; tombol kota mengganti tampilan tanpa gerak.
- Kartu mengikuti posisi playhead sehingga benar saat scroll mundur.
- Path peta ±277 KB: sederhanakan (misalnya presisi lebih rendah atau topologi disederhanakan untuk pulau jauh) dengan target < 120 KB tanpa merusak Jawa; muat hanya di route yang butuh.
- Koordinat saat ini **perkiraan area**, bukan titik gedung. Sebelum rilis, ganti `lat`/`lon` dengan titik dari Google Maps perusahaan lalu proyeksikan ulang dengan parameter yang sama (`fitExtent([[40,40],[1960,760]], indonesia)`).

### 2.5 Experience `/experience`
- Judul, lalu grid petak logo (2 / 4 / 6 kolom) masuk dengan `ScrollTrigger.batch`.
- Sorot PLN Nusantara Power dengan 5 lokasi sebagai chip; pilih chip memperbarui keterangan (Flip untuk perubahan layout).
- Filter per sektor **tidak dibuat** sampai perusahaan memberi kategorinya.
- Setiap logo punya `alt` berisi nama.

### 2.6 Partners `/partners`
- Dua baris marquee berlawanan arah; tombol jeda terlihat; berhenti saat hover/fokus.
- Di bawahnya grid statis semua 17 logo (duplikat marquee `aria-hidden`).
- Reduced motion: grid saja.

### 2.7 Contact `/contact`
- Blok orange: "We create benefit and benefit is yours..." per baris.
- Telepon (`tel:+6282120022242`), email (`mailto:`), tiga kantor ringkas.
- Tanpa formulir kontak pada rilis pertama.

### 2.8 Global
- Header sembunyi saat scroll turun, muncul saat naik; tidak sembunyi bila fokus ada di dalamnya.
- Transisi halaman: animasi masuk lewat `template.tsx`. Tidak ada preloader yang menahan konten.
- Scroll native.
- Halaman 404 dengan chevron dan tautan Home.

## 3. Login dan portal

### Alur
1. `/login`: email, kata sandi, tombol tampilkan sandi. Dukung autofill dan password manager (`autocomplete`).
2. Jika 2FA aktif → `/login/two-factor` (TOTP atau backup code).
3. ADMIN tanpa 2FA dipaksa mendaftarkan 2FA sebelum bisa membuka halaman lain.
4. Akun baru wajib ganti kata sandi sementara saat login pertama.
5. Parameter redirect hanya menerima path internal di bawah `/portal`.

### Domain (rencana, keputusan 3 Des 2026 — belum final)
- Login publik: `https://itcomnet.id/login` (dapat diakses siapa saja, `noindex`, tidak masuk sitemap).
- Portal: `https://portal.itcomnet.id/portal`, hanya bisa dibuka dengan sesi yang valid. Tanpa sesi, redirect ke login.
- Konsekuensi yang harus diputuskan:
  - Sesi dari `itcomnet.id` harus terbaca di `portal.itcomnet.id`. Pilihan: (a) cookie lintas-subdomain `Domain=.itcomnet.id`, atau (b) login di `itcomnet.id`, lalu redirect ke portal dengan token satu kali yang ditukar menjadi cookie di `portal.itcomnet.id`. Opsi (b) lebih aman karena cookie tetap host-only. Rekomendasi: (b).
  - `safePortalRedirect` saat ini hanya menerima path internal `/portal`. Perlu diperluas agar menerima tepat `https://portal.itcomnet.id/` dan menolak domain lain.
  - `ENABLE_PORTAL` harus dikendalikan per host, bukan hanya flag global, agar `itcomnet.id/portal` tidak terbuka.
  - `BETTER_AUTH_URL` mengarah ke domain login yang dipilih; origin portal masuk `trustedOrigins`.
  - Tautan "Staff Login" di header dan footer landing tetap menuju `itcomnet.id/login`.
  - `robots.txt` dan `X-Robots-Tag: noindex` berlaku di kedua host.

### Peran dan izin
| Aksi | STAFF | ADMIN |
|---|---|---|
| Dashboard, akun sendiri | ya | ya |
| Buat, nonaktifkan, ubah peran, reset sandi akun lain | tidak | ya |
| Lihat log audit | tidak | ya |

Aturan: admin tidak bisa menonaktifkan atau menurunkan dirinya sendiri; minimal selalu ada satu admin aktif; menonaktifkan akun mencabut semua sesinya. Sesi 8 jam, diperpanjang saat aktif.

### Implementasi
- Better Auth: `disableSignUp: true`, plugin `admin`, `twoFactor`, `nextCookies` (paling akhir), rate limit tersimpan di database. Verifikasi perilaku tiap opsi pada versi terpasang dengan test.
- Skema dibuat lewat CLI Better Auth lalu dikelola migrasi Drizzle. Tambahan: kolom `mustChangePassword` dan tabel `audit_log(id, actorId, action, targetId, createdAt, ip)`.
- Admin pertama: `scripts/seed-admin.ts` membaca email dan sandi dari environment sekali jalan.
- Reset sandi pada rilis pertama dilakukan admin (belum ada SMTP).
- Pemulihan 2FA yang hilang: backup code; prosedur darurat dicatat di runbook.
- Opsional (konfirmasi dulu): batasi email ke domain `@indohadetama.co.id`.
- `.env.example`: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`.

### Dashboard rilis pertama
Salam dengan nama, status 2FA, sesi aktif, dan untuk admin ringkasan jumlah akun aktif/nonaktif. Tidak ada angka bisnis palsu.

## 4. Fase
| Fase | Pekerjaan | Selesai jika |
|---|---|---|
| 0 Fondasi | Proyek, token, font, layout, header/menu/footer, salin aset dan JSON, CI | Perintah di AGENTS §9 lulus |
| 1 Halaman statis | Semua halaman publik tanpa animasi | Isi lengkap, responsif, terbaca tanpa JS |
| 2 Motion | Pola motion global, lalu `/offices`, `/services`, sisanya | Mulus desktop dan HP nyata; reduced motion benar |
| 3 Auth + portal | Database, Better Auth, portal, audit | Semua test keamanan di bawah lulus |
| 4 Rilis | SEO, header keamanan, performa, backup database, runbook | Kriteria §5 terpenuhi |
| 5 Opsional | CMS untuk kantor, klien, partner | Disetujui terpisah |

Berhenti untuk review pemilik di akhir tiap fase.

## 5. Kriteria penerimaan
**Keamanan (test otomatis)**
- [ ] Request sign-up langsung ke API ditolak.
- [ ] `/portal/*` tanpa sesi → redirect, tanpa kebocoran data di respons.
- [ ] STAFF memanggil aksi admin langsung → ditolak server.
- [ ] Akun nonaktif tidak bisa login dan sesi lamanya mati.
- [ ] Percobaan login berulang dibatasi.
- [ ] Redirect ke domain luar ditolak.
- [ ] ADMIN tanpa 2FA tidak bisa memakai halaman admin.

**Kualitas (halaman publik, mobile, build production)**
- [ ] LCP ≤ 2.5s, CLS ≤ 0.1, INP ≤ 200ms.
- [ ] Lighthouse Accessibility ≥ 95, SEO ≥ 95, Performance ≥ 85.
- [ ] WCAG 2.2 AA; semua fungsi bisa dengan keyboard.
- [ ] Diuji di Chrome Android dan Safari iOS asli.
- [ ] Metadata per halaman, Open Graph, sitemap, robots, JSON-LD `Organization` dan alamat 3 kantor.

## 6. Prompt awal untuk agent
```
Baca AGENTS.md, docs/PROJECT_CONTEXT.md, DESIGN.md, docs/BUILD_PLAN.md, dan content/company.json.
Kerjakan Fase 0 saja. Sebelum menulis kode, tampilkan rencana file dan versi dependensi.
Setelah selesai, jalankan semua pemeriksaan AGENTS.md §9, laporkan hasilnya, lalu berhenti.
```
Ganti nomor fase untuk langkah berikutnya.
