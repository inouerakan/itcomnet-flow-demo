/**
 * Memotong ruang kosong di sekitar tanda logo (assets/logos/ITCom_logos.jpeg) tanpa memotong
 * tandanya, lalu menyimpan:
 *   public/brand/itcom-logo-mark.png  — logo (tinggi 480 px), latar TRANSPARAN (dipakai di latar terang dan gelap)
 *   src/app/icon.png             — favicon (persegi 192 px)
 * Memakai Chromium Playwright (canvas) agar tidak perlu dependensi pengolah gambar.
 * Jalankan: node scripts/crop-logo.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "assets/logos/ITCom_logos.jpeg")).toString("base64");

const browser = await chromium.launch();
const page = await browser.newPage();
const result = await page.evaluate(async (b64) => {
  const img = new Image();
  img.src = `data:image/jpeg;base64,${b64}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  // Latar = putih keabu-abuan foto; piksel "tanda" = cukup gelap atau cukup berwarna.
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const isMark = max < 200 || max - min > 40;
      if (isMark) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.06);
  const crop = {
    x: Math.max(0, x0 - pad),
    y: Math.max(0, y0 - pad),
    w: Math.min(width, x1 + pad) - Math.max(0, x0 - pad),
    h: Math.min(height, y1 + pad) - Math.max(0, y0 - pad),
  };

  const render = (w, h, square, transparent = false) => {
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const o = out.getContext("2d");
    o.fillStyle = "#ffffff";
    o.fillRect(0, 0, w, h);
    const scale = Math.min(w / crop.w, h / crop.h);
    const dw = crop.w * scale, dh = crop.h * scale;
    o.imageSmoothingQuality = "high";
    o.drawImage(img, crop.x, crop.y, crop.w, crop.h, square ? (w - dw) / 2 : 0, square ? (h - dh) / 2 : 0, dw, dh);

    if (transparent) {
      // Hapus latar putih foto: warna latar diambil dari rata-rata sudut, alpha dari jarak warna
      // piksel ke latar (tepi lembut), lalu warna di-"unpremultiply" agar tidak ada pinggiran putih.
      const px = o.getImageData(0, 0, w, h);
      const d = px.data;
      const corners = [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]];
      const bg = [0, 1, 2].map((c) => corners.reduce((s, [x, y]) => s + d[(y * w + x) * 4 + c], 0) / corners.length);
      const T0 = 14, T1 = 70;
      // Bayangan foto = abu-abu netral yang terang; angka "0" = abu-abu netral lebih gelap (±150).
      const SHADOW_LUM = 190, GLYPH_LUM = 165;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2]));
        const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        let a = Math.min(1, Math.max(0, (dist - T0) / (T1 - T0)));
        if (sat < 28) a = Math.min(a, Math.max(0, (SHADOW_LUM - lum) / (SHADOW_LUM - GLYPH_LUM)));
        if (a === 0) {
          d[i + 3] = 0;
          continue;
        }
        for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, Math.max(0, Math.round((d[i + c] - bg[c] * (1 - a)) / a)));
        d[i + 3] = Math.round(a * 255);
      }
      o.putImageData(px, 0, 0);
    }
    return out.toDataURL("image/png").split(",")[1];
  };

  const headerH = 480;
  const headerW = Math.round((crop.w / crop.h) * headerH);
  return {
    crop,
    headerW,
    headerH,
    header: render(headerW, headerH, false, true),
    icon: render(192, 192, true),
  };
}, source);
await browser.close();

writeFileSync(join(root, "public/brand/itcom-logo-mark.png"), Buffer.from(result.header, "base64"));
writeFileSync(join(root, "src/app/icon.png"), Buffer.from(result.icon, "base64"));
console.warn(`crop ${JSON.stringify(result.crop)} -> header ${result.headerW}x${result.headerH}, icon 192x192`);
