/**
 * Menghitung ulang x/y kantor di src/content/company.json dari lat/lon-nya.
 * Jalankan setiap kali lat/lon kantor diubah: node scripts/reproject-offices.mjs
 *
 * Proyeksi: Mercator yang dipakai assets/map/indonesia.svg
 * (d3 geoMercator().fitExtent([[40,40],[1960,760]], indonesia), kanvas 2000×800).
 * Parameter direkonstruksi dari tiga titik asli paket (residu < 0.005 unit):
 *   x = K·λ + TX,   y = −K·ln(tan(π/4 + φ/2)) + TY   (λ, φ dalam radian)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const K = 2393.2861;
const TX = -3928.8009;
const TY = 294.1415;

const rad = (deg) => (deg * Math.PI) / 180;
export function project(lat, lon) {
  return {
    x: Math.round((K * rad(lon) + TX) * 100) / 100,
    y: Math.round((-K * Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2)) + TY) * 100) / 100,
  };
}

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "src/content/company.json");
const data = JSON.parse(readFileSync(file, "utf8"));
for (const office of data.offices) {
  const { x, y } = project(office.lat, office.lon);
  console.warn(`${office.id}: (${office.x}, ${office.y}) -> (${x}, ${y})`);
  office.x = x;
  office.y = y;
}
writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
