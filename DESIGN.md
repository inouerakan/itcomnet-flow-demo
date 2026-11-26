# DESIGN.md — IT-Com Net

## 1. Arah desain
**"Peta teknik yang hidup."** Warna dan karakter dari company profile (abu terang, abu arang, oranye, chevron) dipadukan dengan disiplin editorial ala moisez.com (kertas off-white, grid terlihat, tipografi besar, label monospace, satu aksen).

Tiga kata: **presisi, terhubung, dapat diandalkan.**

| Dari company profile (identitas) | Dari referensi (cara menyusun) |
|---|---|
| Oranye + abu arang | Latar off-white hangat, grid 12 kolom terlihat |
| Chevron `>` dan batang pada logo | Heading besar, tracking rapat |
| Garis oranye pendek di bawah judul | Label seksi bernomor, monospace, huruf besar |
| Pin merah peta | Header status: kota + jam lokal |
| Foto kantor dan lapangan | Gambar selebar grid, banyak ruang kosong |
| Blok oranye "We create benefit" | Footer slogan bertumpuk |

Hindari: gradien ungu/biru generik, glassmorphism, kartu bersudut sangat bulat, bayangan tebal, ilustrasi stok 3D, latar poligon putih dari PDF.

## 2. Warna
Oranye dan abu arang diambil dari render PDF; merah pin disamakan mendekati sampel. Minta kode warna resmi bila ada.

| Token | Hex | Pakai |
|---|---|---|
| `--paper` | `#F5F5F4` | latar utama |
| `--surface` | `#FFFFFF` | kartu, petak logo |
| `--ink` | `#1D1C1A` | teks utama, section gelap |
| `--charcoal` | `#535353` | daratan peta, teks sekunder |
| `--muted` | `#6B6A66` | keterangan kecil |
| `--line` | `#1D1C1A1F` | garis grid dan pemisah (dekoratif) |
| `--line-strong` | `#85837E` | border input dan kontrol |
| `--orange` | `#E39121` | aksen merek, blok CTA, garis, chevron |
| `--orange-ink` | `#9A5B0A` | teks/tautan oranye di latar terang |
| `--pin` | `#C21827` | hanya pin peta |
| `--danger` | `#B42318` | pesan error (selalu dengan ikon + teks) |

### Kontras (dihitung, WCAG)
| Pasangan | Rasio | Aturan |
|---|---|---|
| ink / paper | 15.61 | aman |
| charcoal / paper | 7.05 | aman |
| muted / paper | 4.96 | aman |
| orange-ink / paper | 4.97 | aman |
| ink / orange | 6.76 | **teks tombol oranye selalu ink** |
| orange / ink | 6.76 | aman di section gelap |
| orange / paper | 2.31 | **dilarang untuk teks dan ikon bermakna** |
| putih / orange | 2.52 | **dilarang** (PDF memakainya; web tidak) |
| line-strong / paper | 3.47 | aman untuk border kontrol |

Proporsi: ±75% paper/surface, 18% ink/charcoal, 7% oranye. Tidak ada dark mode pada rilis pertama.

## 3. Tipografi
- **Archivo** (variable, `next/font`) untuk display dan body. Dekat dengan karakter Arial pada PDF, lebih berkarakter di ukuran besar.
- **IBM Plex Mono** untuk label, nomor seksi, koordinat, jam, kode KBLI.
- Logo memakai file logo, tidak diketik ulang.

| Gaya | Ukuran | Berat | Line-height | Tracking |
|---|---|---|---|---|
| display | `clamp(2.75rem, 9vw, 9rem)` | 600 | 0.95 | -0.035em |
| h1 | `clamp(2.25rem, 6vw, 5rem)` | 600 | 1.0 | -0.03em |
| h2 | `clamp(1.75rem, 3.6vw, 3rem)` | 600 | 1.08 | -0.02em |
| h3 | `clamp(1.25rem, 2vw, 1.75rem)` | 600 | 1.2 | -0.01em |
| lead | `clamp(1.125rem, 1.6vw, 1.5rem)` | 400 | 1.4 | -0.005em |
| body | `1rem`–`1.0625rem` | 400 | 1.6 | 0 |
| label (mono) | `0.75rem` | 500 | 1.4 | 0.08em, uppercase |

Panjang baris maksimal 65ch. Judul rata kiri.

## 4. Grid, ruang, bentuk
- Kolom: 4 (<768), 8 (768–1023), 12 (≥1024). Gutter 0 dengan garis kolom 1px `--line`; padding teks 8–12px. Margin tepi 16 / 24 px. Lebar maksimum 1600px.
- Garis grid dekoratif: `aria-hidden`, `pointer-events: none`.
- Skala ruang: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192.
- Jarak antar seksi: `clamp(5rem, 14vh, 12rem)`.
- Radius: 0 untuk gambar dan blok; 2px untuk tombol dan input.
- Elevasi dengan garis 1px, bukan bayangan.
- Grain: tekstur noise statis opacity ≤ 0.04, tidak dianimasikan.

## 5. Elemen khas
1. **Chevron**: penanda tautan, bullet daftar, mask transisi, indikator scroll. Gambar ulang sebagai SVG hanya setelah ada logo vektor resmi; sebelum itu pakai ikon `CaretRight` Phosphor.
2. **Garis aksen**: 64×3px oranye di bawah judul halaman.
3. **Label seksi**: `01  ABOUT`.
4. **Status bar**: `BANDUNG · 09:52 WIB` (jam `Asia/Jakarta`, dirender di klien tanpa menggeser layout).
5. **Rail progres**: garis tipis di kanan, desktop saja.

## 6. Komponen
| Komponen | Spesifikasi |
|---|---|
| Header | Logo kiri, status bar tengah, tombol Menu kanan, tautan kecil "Staff Login". Latar paper solid setelah scroll |
| Menu overlay | Layar penuh ink; tautan h1 bernomor; fokus terkunci; Esc menutup; fokus kembali ke tombol |
| Tombol primer | Latar orange, teks ink, tinggi ≥ 48px, ikon `ArrowRight`; hover: isian ink naik dari bawah, teks paper |
| Tombol sekunder | Border 1px ink, latar transparan |
| Baris layanan | Nomor mono, nama h2, gambar reveal; seluruh baris bisa diklik hanya jika ada tujuan |
| Petak logo | Surface, rasio 3:2, `object-contain`, padding 16%; warna asli; border `--line` |
| Kartu kantor | Surface, garis kiri 6px orange, tipe kantor (mono), kota (h3), alamat, telepon `tel:`, tombol "Open in Maps" |
| Input | Label selalu terlihat, tinggi 48px, border `--line-strong`, error dengan teks + ikon |
| Tabel KBLI | Kode mono, baris dipisah garis; pada mobile menjadi daftar |
| Footer | Slogan bertumpuk ukuran display di blok orange (teks ink), kontak, navigasi, © tahun |

Ikon: Phosphor, weight `regular` (20/24px); `fill` hanya untuk state aktif. Fokus: outline 2px `--ink` offset 2px (di latar gelap `--orange`). Target sentuh ≥ 44×44px.

## 7. Portal staf
Sistem token sama, tanpa efek pamer: tanpa grain, pin, atau SplitText. Hanya transisi 150–200ms. Prioritas: terbaca, cepat, jelas. Desktop: sidebar; mobile: bar bawah. Setiap tampilan data punya state loading, kosong, error, dan berhasil.

## 8. Motion
**Prinsip:** gerak menjelaskan hubungan (letak, urutan, sambungan). Satu momen utama per halaman; sisanya tenang.

| Token | Nilai |
|---|---|
| `dur-fast` | 0.18s |
| `dur-base` | 0.45s |
| `dur-slow` | 0.9s |
| `ease-out` | `power3.out` |
| `ease-move` | `power2.inOut` |
| `ease-scrub` | `none` (translasi linear pada scrub) |
| `stagger` | 0.06s, total ≤ 0.6s |

| Pola | Definisi |
|---|---|
| Line reveal | SplitText per baris, `yPercent: 110 → 0`, mask, sekali jalan |
| Image reveal | `clip-path: inset(100% 0 0 0) → inset(0)`, skala gambar 1.12 → 1 |
| Line draw | `scaleX: 0 → 1`, origin kiri |
| Grid intro | garis kolom `scaleY: 0 → 1`, hanya muat pertama di Home |
| Page enter | opacity + `y: 16 → 0`, 0.45s |

**Reduced motion:** tanpa pin, scrub, parallax, marquee, atau SplitText. Konten langsung tampil; perubahan state boleh crossfade ≤ 0.18s.

## 9. Peta "Our Office"
- Daratan `--charcoal`, laut `--paper`, garis grid tipis, pin `--pin` berlingkar putih.
- Pin dan label berukuran tetap di layar pada semua level zoom.
- Tingkat kota akan tampak polos karena hanya ada garis pantai. Isi dengan: koordinat mono (diberi tanda perkiraan sampai diverifikasi), dua cincin radius di sekitar pin aktif (satu denyut, tidak berulang terus), garis penunjuk ke kartu, dan foto kantor **hanya jika** sudah dipastikan foto kantor tersebut.
- Pada overview layar sempit sembunyikan label (pin berdekatan); tampilkan mulai level Jawa.

## 10. Foto dan aset
- Perlakuan: warna asli, kontras sedikit dinaikkan; tanpa duotone pada foto kantor.
- Aset dalam paket hasil ekstraksi PDF dan beresolusi rendah (foto layanan sekitar 620×220px). Jangan ditampilkan lebih besar dari ±1× lebar aslinya; minta file asli untuk gambar selebar layar.
- `logo-lockup-from-pdf.png` masih membawa latar PDF: hanya untuk acuan. Production butuh SVG resmi.

## 11. Nada tulisan
Lugas, profesional, berbasis kemitraan. Kalimat pendek. Bahasa situs: Inggris (mengikuti company profile). Judul KBLI tetap bahasa Indonesia. Tombol memakai kata kerja: "View services", "See our offices", "Contact us".
