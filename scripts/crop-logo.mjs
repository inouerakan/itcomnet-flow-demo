/**
 * Memotong ruang kosong di sekitar tanda logo (assets/logos/ITCom_logos.jpeg) tanpa memotong
 * tandanya, lalu menyimpan:
 *   public/brand/itcom-logo.png  — logo header (tinggi 480 px)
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

  const render = (w, h, square) => {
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
    return out.toDataURL("image/png").split(",")[1];
  };

  const headerH = 480;
  const headerW = Math.round((crop.w / crop.h) * headerH);
  return { crop, headerW, headerH, header: render(headerW, headerH, false), icon: render(192, 192, true) };
}, source);
await browser.close();

writeFileSync(join(root, "public/brand/itcom-logo.png"), Buffer.from(result.header, "base64"));
writeFileSync(join(root, "src/app/icon.png"), Buffer.from(result.icon, "base64"));
console.warn(`crop ${JSON.stringify(result.crop)} -> header ${result.headerW}x${result.headerH}, icon 192x192`);
