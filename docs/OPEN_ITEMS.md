# Yang perlu dikonfirmasi perusahaan

## Sebelum Fase 0
- [ ] Asumsi A1–A5 di PROJECT_CONTEXT.md, terutama A1 (cakupan login).
- [ ] Fitur apa yang staf butuhkan di portal setelah login?

## Catatan dari Fase 0 (26 Nov 2026)
- [ ] Header memakai `public/brand/logo-lockup-from-pdf.png` sebagai **pengganti sementara** (masih membawa latar abu PDF, disamarkan dengan `mix-blend-multiply`). Ganti dengan SVG resmi begitu tersedia.
- [x] Koordinat dari `office_lokasi.md` **sudah diterapkan** ke `src/content/company.json` (26 Nov 2026) dan `x`/`y` diproyeksikan ulang dengan `scripts/reproject-offices.mjs` (parameter Mercator direkonstruksi dari titik asli, residu < 0.005 unit). Status tetap `approximate-area`. File paket `content/company.json` tidak diubah.
- [ ] Konfirmasi apakah titik itu sudah dari Google Maps perusahaan (lihat `docs/KONFIRMASI_PERUSAHAAN.md` C4).
- [ ] Folder `PKL/Project ITComnet/logos/logos` berisi logo partner/klien yang dibuat ulang oleh AI (nama file `Gemini_Generated_Image_*`). **Tidak dipakai**: AGENTS.md §8 melarang logo diubah/digambar ulang. Situs tetap memakai `assets/logos/`.
- [ ] Tautan "Staff Login" (`/login`) masih 404 sampai Fase 3.

## Keputusan Fase 1 yang perlu dikonfirmasi (26 Nov 2026)
- [ ] Home menampilkan **12 logo klien pertama** sesuai urutan di `company.json` (urutan PDF). Pilih sendiri bila ingin logo tertentu.
- [ ] Halaman Contact tidak mengulang blok orange "We create benefit…" karena footer (blok yang sama) langsung mengikuti kontennya.
- [ ] Label kecil "Principle" di atas "Value for Money" (About) adalah teks UI, bukan dari PDF. Ganti/hapus bila tidak sesuai.
- [ ] Foto layanan dari PDF bersudut membulat; dipotong ±4% (skala 1.08) agar sudut tidak terlihat. File asli tanpa sudut membulat lebih baik.
- [ ] Teks alt foto kantor hanya menggambarkan isi gambar, karena belum jelas foto milik kantor mana.
- [ ] Peta disederhanakan dengan `scripts/simplify-map.mjs` (270 KB → 52 KB; Jawa tetap sama secara visual).

## Catatan Fase 2 — Motion (26 Nov 2026)
- [ ] **Kedipan saat muat pertama.** AGENTS.md §6.4 mewajibkan state tersembunyi diset GSAP (bukan CSS), jadi teks yang dianimasikan (judul hero, paragraf About, slogan footer) tampil penuh di HTML server, lalu disembunyikan sesaat setelah hydration dan dianimasikan masuk. Di perangkat lambat ini bisa terlihat sebagai kedipan singkat. Navigasi antarhalaman tidak terkena. Alternatifnya (skrip inline + CSS) melanggar §6.4 — perlu keputusan pemilik bila ingin diubah.
- [ ] Peta `/offices`: "garis penunjuk ke kartu" (DESIGN.md §9) belum dibuat; yang sudah ada: koordinat mono bertanda "approx.", dua cincin satu denyut, garis penghubung dari Head Office, ringkasan akhir, tombol kota, Skip map, tampilan reduced motion.
- [ ] Grid tipis di peta memakai garis kolom halaman (pattern SVG ikut menebal saat zoom).
- [ ] Animasi diuji di Chromium headless (360/768/1280/1920) dan dengan reduced motion. **Belum diuji di HP nyata** (Chrome Android, Safari iOS) — wajib sebelum Fase 2 dinyatakan "mulus di HP nyata".

## Persiapan rilis landing page (26 Nov 2026)
Daftar pertanyaan untuk perusahaan disatukan di **`docs/KONFIRMASI_PERUSAHAAN.md`** (siap dikirim).

**Sudah dikerjakan**
- [x] Header keamanan: CSP, X-Content-Type-Options, Referrer-Policy, X-Frame-Options, Permissions-Policy; HSTS dan `upgrade-insecure-requests` otomatis aktif bila `NEXT_PUBLIC_SITE_URL` memakai `https://`. `/login` dan `/portal`: `X-Robots-Tag: noindex`, `/portal`: `Cache-Control: private, no-store`.
- [x] SEO: metadata + canonical per halaman, Open Graph + gambar OG, `sitemap.xml`, `robots.txt` (blok /login, /portal), JSON-LD `Organization` + 3 kantor (tanpa koordinat perkiraan).
- [x] Uji emulasi WebKit (iPhone 14, engine Safari) dan Pixel 7 (Chromium sentuh) ditambahkan ke Playwright.

**Keputusan / tindak lanjut**
- [ ] **CSP halaman publik memakai `script-src 'unsafe-inline'`** (pola resmi Next 16 untuk halaman statis; nonce memaksa semua halaman dinamis). Halaman publik tidak menerima input pengguna. `/login` dan `/portal` (Fase 3) akan memakai CSP ketat berbasis nonce.
- [ ] **Isi `NEXT_PUBLIC_SITE_URL`** dengan domain produksi sebelum rilis; tanpa itu canonical/sitemap/OG menunjuk `http://localhost:3000`.
- [ ] HSTS tanpa `preload` — tambahkan hanya bila pemilik domain setuju (sulit dibatalkan).
- [ ] **LCP `/offices` ±2.5s** pada emulasi HP lambat (CPU 4×, Slow 4G, server lokal HTTP/1.1): judul tampil di ±0.8s, tetapi frame setelah font Archivo dimuat baru tergambar setelah JS selesai dieksekusi. Halaman lain 0.8–1.9s. Kemungkinan membaik di hosting HTTP/2. Opsi bila masih di atas target saat diukur di hosting nyata: `font-display: optional` untuk Archivo (kunjungan pertama memakai font cadangan) — perlu keputusan desain.
- [ ] **Lighthouse belum dijalankan** (unduhan alat lewat `npx` ditolak izin sesi). Jalankan manual: `npx lighthouse http://localhost:3000 --preset=perf` atau Chrome DevTools › Lighthouse.
- [ ] **Uji di HP nyata** (Chrome Android, Safari iOS) belum dilakukan — emulasi WebKit bukan pengganti.
- [ ] Catatan emulasi WebKit: tautan tidak masuk urutan Tab secara default (perilaku Safari, perlu Option+Tab); test skip link dilewati khusus WebKit.

## Perubahan: situs satu halaman (permintaan pemilik, 26 Nov 2026)
- [x] Semua seksi publik digabung di `/` (urutan: Hero, 01 About, 02 Services, 03 Offices, 04 Experience, 05 Partners, 06 Contact, footer). Menu dan footer menggulir ke seksi (`/#about`, dst.); route lama `/about` … `/contact` dialihkan permanen (308) ke `/#id`. Sitemap kini hanya `/`. Ini menggantikan peta situs multi-halaman di BUILD_PLAN §1–2.
- [x] Ringkasan yang dulu ada di Home (12 logo klien pilihan, peta overview, daftar layanan dengan pratinjau kursor) dihapus agar konten tidak tampil dua kali; isi lengkap tiap seksi yang dipakai.
- [x] Logo header memakai `assets/logos/ITCom_logos.jpeg` (dipotong ruang kosongnya oleh `scripts/crop-logo.mjs`, juga jadi favicon). Logo berupa tanda saja; nama resmi perusahaan ditampilkan sebagai teks di sebelahnya.
- [ ] File logo ini berupa **foto JPEG** (bertekstur, latar putih), bukan vektor; masih dibutuhkan versi SVG/PNG transparan. Konfirmasi juga bentuk tandanya: di file ini chevron diikuti angka **"0"**, sedangkan di company profile PDF chevron diikuti **garis tegak**.

## Sebelum rilis
- [ ] Logo vektor (SVG/AI) dan kode warna resmi.
- [ ] Foto asli resolusi tinggi **dan hak pakainya**. Beberapa gambar menampilkan merek lain (mis. "SHARP" pada foto panel surya, "Step Forward & Joy" pada foto laptop) sehingga mungkin foto stok atau milik pihak lain. Konfirmasi juga foto mana yang menunjukkan kantor mana.
- [ ] Izin menampilkan logo klien dan partner di web publik.
- [ ] Titik koordinat tiga kantor dari Google Maps.
- [x] Nomor telepon kantor (`+62 821-2002-2242`, `+62 812-6655-4263`, `+62 856-2420-5868`) dan nama PIC (`Ardian`, `Luthfi`, `Azhar`) sudah diperbarui sesuai arahan pemilik proyek (3 Des 2026). Konfirmasi apakah telepon kantor tetap Bandung (`+62 22 5441 8755`) masih diperlukan di tempat terpisah.
- [ ] Email publik: tetap `ardian@indohadetama.co.id` atau alamat umum (info@…)?
- [ ] Persetujuan perbaikan teks (PROJECT_CONTEXT.md).
- [ ] Deskripsi singkat tiap layanan (saat ini memakai draf penjelasan umum di `src/content/company.json` atas persetujuan sementara; perlu konfirmasi final dari klien).
- [ ] Hubungan 8 kapabilitas dengan Perimeter Protection.

## Catatan Portal Sales Recap (27 Nov 2026)
- [ ] Komponen **Cash Out** pada `/portal` saat ini baru bersumber dari biaya operasional Armada & Pajak (`Sheet5` di `ITCOM_-_SALES_RECAP_11_november.xlsx`, Rp 97.048.374 Jan–Jul 2026, lintas-regional belum dipetakan per divisi). Rekap pengeluaran operasional umum (OPEX, gaji, pengadaan/COGS proyek) perlu dilengkapi dari keuangan internal.
- [ ] **NPWP & Rekening Bank di dokumen cetak FAKTUR (`/portal`)** masih dikosongkan (`—`) sesuai instruksi pemilik proyek; konfirmasi NPWP resmi dan nomor rekening bank resmi PT. ITCOM NET INDOHADETAMA sebelum dokumen cetak dipakai operasional.
- [ ] Kolom **Due Date (Tanggal Jatuh Tempo)** belum tersedia di sumber Excel `ITCOM_-_SALES_RECAP_11_november.xlsx`; tampilan *Jatuh Tempo Terdekat* pada dasbor memprioritaskan invoice yang memiliki `Due Date` tercatat, lalu menampilkan invoice belum lunas lainnya (ditandai `Jatuh tempo —`).
- [ ] Ejaan nama klien yang dibaca dari logo (mis. Emerald, Sari Ater Kamboti).
- [ ] Judul KBLI dicocokkan dengan NIB terbaru.
- [ ] Domain dan hosting.
- [ ] **Domain portal (3 Des 2026):** login publik di `itcomnet.id/login`, portal di `portal.itcomnet.id`. Konfirmasi pilihan cara berbagi sesi (lihat BUILD_PLAN §3 "Domain"). Konfirmasi juga platform hosting landing dan siapa yang mengelola DNS.
