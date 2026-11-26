# Paket Implementasi — Website IT-Com Net

| File | Fungsi |
|---|---|
| `AGENTS.md` (`CLAUDE.md` mengimpornya) | Aturan dan batasan agent |
| `DESIGN.md` | Sistem visual dan motion |
| `docs/PROJECT_CONTEXT.md` | Konteks proyek, asumsi, isi PDF |
| `docs/BUILD_PLAN.md` | Instruksi perancangan, fase, kriteria selesai, prompt awal |
| `docs/OPEN_ITEMS.md` | Hal yang menunggu konfirmasi |
| `content/company.json` | Isi situs (path aset relatif ke root paket) |
| `assets/` | Logo, foto, peta hasil olahan |
| `reference/map-zoom-prototype.html` | Prototype zoom peta; buka di browser (perlu internet untuk GSAP) |

## Cara pakai
1. Ekstrak ke folder repo kosong.
2. Baca `docs/PROJECT_CONTEXT.md` bagian Asumsi.
3. Buka repo di Claude Code atau Antigravity.
4. Tempel prompt awal di `docs/BUILD_PLAN.md` §6.

Saat Fase 0, agent memindahkan `content/company.json` ke `src/content/`, aset ke `public/`, dan menyesuaikan path.

## Pengembangan
Butuh Node ≥ 24 dan pnpm 12 (`npm i -g pnpm@12`).

```
pnpm install
pnpm dev                      # http://localhost:3000
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm exec playwright install chromium   # sekali saja
pnpm test:e2e                 # memakai build production, viewport 360/768/1280/1920
```

**Uji di HP nyata (Wi-Fi yang sama):** `pnpm build && pnpm start -H 0.0.0.0`, lalu buka `http://<IP-komputer>:3000` dari HP (cek IP dengan `ipconfig`; izinkan Node.js di Windows Firewall bila diminta).

**Skrip data:** `node scripts/simplify-map.mjs` (peta), `node scripts/reproject-offices.mjs` (jalankan setelah mengubah lat/lon kantor).

`assets/` dan `content/` adalah bahan asli paket. Salinan yang dipakai aplikasi ada di `public/` dan `src/content/company.json` (path aset berawalan `/`).

Data peta: Natural Earth (domain publik) melalui paket `world-atlas`.
