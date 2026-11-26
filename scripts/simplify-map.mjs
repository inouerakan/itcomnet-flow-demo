/**
 * Menyederhanakan assets/map/indonesia.svg (Natural Earth, Mercator, kanvas 2000×800).
 * BUILD_PLAN §2.4: target < 120 KB tanpa merusak Jawa.
 *
 * - Ramer–Douglas–Peucker: toleransi kecil di sekitar Jawa (dilihat sampai zoom kota),
 *   toleransi lebih besar di pulau jauh (hanya terlihat di overview).
 * - Pulau sangat kecil di luar area Jawa dibuang.
 * - Koordinat 1 desimal, perintah relatif.
 *
 * Output: public/map/indonesia.svg (untuk <img> overview) dan
 *         src/components/map/indonesia-path.ts (path inline untuk /offices).
 * Jalankan: node scripts/simplify-map.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "assets/map/indonesia.svg"), "utf8");
const d = source.match(/ d="([^"]+)"/)?.[1];
if (!d) throw new Error("path tidak ditemukan di indonesia.svg");

// Area Jawa (unit peta): kluster kantor cx 622.81, cy 597.62, lebar 220 — diberi margin.
const JAVA = { x0: 470, x1: 800, y0: 520, y1: 690 };
const EPS_JAVA = 0.06;
const EPS_FAR = 0.45;
const MIN_FAR_SIZE = 0.9;

function parseSubpaths(pathData) {
  return pathData
    .split(/Z/i)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) =>
      chunk
        .replace(/^M/i, "")
        .split(/L/i)
        .map((pair) => pair.split(",").map(Number))
        .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)),
    );
}

function perpendicular([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return Math.hypot(px - ax, py - ay);
  return Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
}

function rdp(points, eps) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop();
    let maxDist = 0;
    let index = -1;
    for (let i = start + 1; i < end; i++) {
      const dist = perpendicular(points[i], points[start], points[end]);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (maxDist > eps && index > 0) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function bbox(points) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

const touchesJava = (b) => b.x1 >= JAVA.x0 && b.x0 <= JAVA.x1 && b.y1 >= JAVA.y0 && b.y0 <= JAVA.y1;
const r1 = (n) => Math.round(n * 10);
const fmt = (tenths) => {
  const s = (tenths / 10).toString();
  return s.replace(/^0\./, ".").replace(/^-0\./, "-.");
};
const join2 = (a, b) => (b.startsWith("-") ? `${a}${b}` : `${a} ${b}`);

let kept = 0;
let dropped = 0;
const out = [];
for (const subpath of parseSubpaths(d)) {
  const box = bbox(subpath);
  const nearJava = touchesJava(box);
  if (!nearJava && box.x1 - box.x0 < MIN_FAR_SIZE && box.y1 - box.y0 < MIN_FAR_SIZE) {
    dropped++;
    continue;
  }
  const simplified = rdp(subpath, nearJava ? EPS_JAVA : EPS_FAR);
  if (simplified.length < 3) {
    dropped++;
    continue;
  }
  // Delta dihitung dari koordinat yang sudah dibulatkan agar tidak ada galat menumpuk.
  const rounded = simplified.map(([x, y]) => [r1(x), r1(y)]);
  let str = `M${join2(fmt(rounded[0][0]), fmt(rounded[0][1]))}l`;
  let first = true;
  for (let i = 1; i < rounded.length; i++) {
    const dx = rounded[i][0] - rounded[i - 1][0];
    const dy = rounded[i][1] - rounded[i - 1][1];
    if (dx === 0 && dy === 0) continue;
    const pair = join2(fmt(dx), fmt(dy));
    str += first || pair.startsWith("-") ? pair : ` ${pair}`;
    first = false;
  }
  out.push(`${str}z`);
  kept++;
}

const path = out.join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2000 800"><path fill="#535353" d="${path}"/></svg>\n`;

mkdirSync(join(root, "public/map"), { recursive: true });
mkdirSync(join(root, "src/components/map"), { recursive: true });
writeFileSync(join(root, "public/map/indonesia.svg"), svg);
writeFileSync(
  join(root, "src/components/map/indonesia-path.ts"),
  `// Dihasilkan oleh scripts/simplify-map.mjs dari assets/map/indonesia.svg (Natural Earth). Jangan diedit manual.\nexport const INDONESIA_PATH =\n  ${JSON.stringify(path)};\n`,
);

console.warn(
  `subpath: ${kept} dipakai, ${dropped} dibuang; ` +
    `${(d.length / 1024).toFixed(1)} KB -> ${(path.length / 1024).toFixed(1)} KB`,
);
