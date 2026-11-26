# Konteks Proyek

## Ringkasan
Website resmi **PT. ITCOM NET INDOHADETAMA** (merek **IT-Com Net.**), *ICT Solutions & Systems Integration*, berdiri 2009. Pengembangan dari company profile PDF 10 halaman menjadi landing page multi-halaman yang modern, ditambah area login khusus staf kantor.

## Tujuan
1. Calon klien memahami layanan, jangkauan kantor, pengalaman, dan partner dalam beberapa menit.
2. Calon klien mudah menghubungi perusahaan.
3. Staf kantor punya area tertutup sebagai fondasi pengembangan berikutnya.

## Pengguna
| Pengguna | Kebutuhan | Akses |
|---|---|---|
| Calon klien (BUMN, instansi, swasta) | Bukti pengalaman, cakupan layanan, kontak | Publik |
| Mitra / vendor | Profil dan legalitas | Publik |
| STAFF | Masuk portal, kelola akunnya | Login |
| ADMIN | Kelola akun staf | Login + 2FA |

## Asumsi (ubah di sini bila keliru, sebelum implementasi)
| # | Asumsi |
|---|---|
| A1 | Halaman company profile **publik**; hanya `/portal` yang butuh login. "Login hanya staf kantor" dibaca sebagai area staf, bukan seluruh situs dikunci |
| A2 | Rilis pertama portal: login, 2FA, dashboard sederhana, manajemen akun staf. Pengelolaan konten (CMS) fase opsional |
| A3 | Bahasa situs Inggris |
| A4 | Akun dibuat admin; tidak ada self-register; tidak ada login Google |
| A5 | Hosting belum ditentukan; kode harus jalan di server Node biasa maupun platform terkelola |

Bila A1 salah (seluruh situs harus terkunci): semua route masuk ke grup terproteksi, `noindex` global, dan SEO di BUILD_PLAN dibatalkan.

## Di luar cakupan
Absensi, HR, tiket, keuangan, portal klien, pembayaran, chat, blog, aplikasi mobile.

## Isi yang tersedia
| Halaman PDF | Isi |
|---|---|
| 1 | Sampul, logo, tagline |
| 2 | Profil perusahaan, Value for Money |
| 3 | Peta Indonesia: Bandung (head office), Cirebon, Yogyakarta |
| 4 | Alamat, telepon, foto ruang kerja |
| 5 | 8 ubin layanan dan 8 butir kapabilitas |
| 6–7 | Pengalaman: 35 logo (PLN Nusantara Power mencakup 5 lokasi) |
| 8 | 17 logo technology partner |
| 9 | KBLI: 2 sebelum UU Cipta Kerja, 12 berbasis risiko |
| 10 | Slogan penutup, telepon, email |

## Perbaikan teks dari PDF
Sudah diterapkan di `content/company.json`; perlu persetujuan perusahaan.

| PDF | Menjadi |
|---|---|
| Consultans | consulting (kalimat disusun ulang) |
| belive | believe |
| "team that has high competence" | "highly competent team" |
| "partner satisfaction is everything regardless of the main purpose…" | "partner satisfaction comes before the business activity itself". **Penafsiran; konfirmasi maksudnya** |
| Cibaduyuut, bandung | Cibaduyut, Bandung |
| Telcom Infrastructure | Telecom Infrastructure |
| "Together will find new posibility" | "Together we will find new possibilities" |
