# Yang perlu dikonfirmasi perusahaan

## Sebelum Fase 0
- [ ] Asumsi A1–A5 di PROJECT_CONTEXT.md, terutama A1 (cakupan login).
- [ ] Fitur apa yang staf butuhkan di portal setelah login?

## Catatan dari Fase 0 (26 Nov 2026)
- [ ] Header memakai `public/brand/logo-lockup-from-pdf.png` sebagai **pengganti sementara** (masih membawa latar abu PDF, disamarkan dengan `mix-blend-multiply`). Ganti dengan SVG resmi begitu tersedia.
- [ ] `office_lokasi.md` memuat koordinat baru (Bandung −6.964722, 107.589722; Cirebon −6.700806, 108.549222; Yogyakarta −7.810917, 110.341833), masih bertanda "perkiraan". Belum diterapkan ke `company.json` karena `x`/`y` peta harus diproyeksikan ulang dengan `fitExtent([[40,40],[1960,760]], indonesia)` — dikerjakan bersama peta di Fase 2. Konfirmasi apakah titik ini sudah dari Google Maps perusahaan.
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

## Sebelum rilis
- [ ] Logo vektor (SVG/AI) dan kode warna resmi.
- [ ] Foto asli resolusi tinggi **dan hak pakainya**. Beberapa gambar menampilkan merek lain (mis. "SHARP" pada foto panel surya, "Step Forward & Joy" pada foto laptop) sehingga mungkin foto stok atau milik pihak lain. Konfirmasi juga foto mana yang menunjukkan kantor mana.
- [ ] Izin menampilkan logo klien dan partner di web publik.
- [ ] Titik koordinat tiga kantor dari Google Maps.
- [ ] Nomor telepon: kontak umum `+62 821 200 222 42` dan telepon Bandung `+62 22 5441 8755` sudah benar?
- [ ] Email publik: tetap `ardian@indohadetama.co.id` atau alamat umum (info@…)?
- [ ] Persetujuan perbaikan teks (PROJECT_CONTEXT.md).
- [ ] Deskripsi singkat tiap layanan.
- [ ] Hubungan 8 kapabilitas dengan Perimeter Protection.
- [ ] Ejaan nama klien yang dibaca dari logo (mis. Emerald, Sari Ater Kamboti).
- [ ] Judul KBLI dicocokkan dengan NIB terbaru.
- [ ] Domain dan hosting.
