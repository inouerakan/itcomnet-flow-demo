# Office Locations & Coordinates Data

Gunakan data terstruktur berikut untuk menampilkan daftar kantor, marker peta interaktif (Google Maps / Leaflet / Mapbox), atau tautan arah navigasi pada halaman *landing page*.

## 1. Bandung — Head Office
* **ID / Slug:** `bandung-head-office`
* **Tipe Kantor:** Head Office
* **Alamat Lengkap:** Jl. Situ Tarate I No. 1, Cibaduyut, Cangkuang Kulon, Kec. Dayeuhkolot, Kabupaten Bandung, Jawa Barat 40239
* **Telepon:** `+62 22 5441 8755`
* **Latitude:** `-6.964722`
* **Longitude:** `107.589722`
* **Koordinat (Lat, Lng):** `-6.964722, 107.589722`
* **Link Google Maps:** `https://www.google.com/maps?q=-6.964722,107.589722`
* **Catatan Akurasi:** Titik berada di area Situ Tarate / Cibaduyut (perkiraan, verifikasi ulang pin jika diperlukan).

## 2. Yogyakarta — Branch Office
* **ID / Slug:** `yogyakarta-branch-office`
* **Tipe Kantor:** Branch Office
* **Alamat Lengkap:** Jl. Madumurti No. 284, Sanggrahan, Ngestiharjo, Kec. Kasihan, Kabupaten Bantul, Daerah Istimewa Yogyakarta 55181
* **Telepon:** `+62 896 8711 3109`
* **Latitude:** `-7.810917`
* **Longitude:** `110.341833`
* **Koordinat (Lat, Lng):** `-7.810917, 110.341833`
* **Link Google Maps:** `https://www.google.com/maps?q=-7.810917,110.341833`
* **Catatan Akurasi:** Perkiraan titik pada ruas Jl. Madumurti No. 284.

## 3. Cirebon — Branch Office
* **ID / Slug:** `cirebon-branch-office`
* **Tipe Kantor:** Branch Office
* **Alamat Lengkap:** Jl. Perumahan Pilang Perdana Blok A2 No. 9 RT 01/06, Ds. Adi Dharma, Kec. Gunung Jati, Kabupaten Cirebon, Jawa Barat 45151
* **Telepon:** `+62 821 1945 9136`
* **Latitude:** `-6.700806`
* **Longitude:** `108.549222`
* **Koordinat (Lat, Lng):** `-6.700806, 108.549222`
* **Link Google Maps:** `https://www.google.com/maps?q=-6.700806,108.549222`
* **Catatan Akurasi:** Perkiraan titik di area Perumahan Pilang Perdana.

---

## Panduan Implementasi untuk Web Agent
* **Format Koordinat:** Semua nilai menggunakan urutan standar `[latitude, longitude]` (WGS84) yang kompatibel langsung dengan Leaflet (`L.marker([lat, lng])`) maupun Google Maps (`{ lat, lng }`).
* **Center & Zoom Peta (Semua Cabang):** Jika menampilkan seluruh kantor sekaligus dalam satu tampilan peta Indonesia/Jawa, gunakan titik tengah sekitar `[-7.25, 108.95]` dengan tingkat zoom `6` atau gunakan fitur `fitBounds` berdasarkan ketiga titik di atas.
* **Prioritas Visual:** Tandai `bandung-head-office` sebagai pusat utama (*Head Office*) dengan badge atau warna marker berbeda dibandingkan dua kantor cabang (*Branch Office*).