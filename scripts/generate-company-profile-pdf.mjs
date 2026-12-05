import http from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const PUBLIC_DIR = join(ROOT, "public");
const OUTPUT_PDF = join(ROOT, "IT-Com-Net-Company-Profile.pdf");
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const MIME_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".css": "text/css",
  ".js": "application/javascript",
  ".woff2": "font/woff2",
};

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function readPngSize(assetPath) {
  const filePath = join(PUBLIC_DIR, assetPath.replace(/^\/+/, ""));
  const buf = readFileSync(filePath);
  if (buf.length >= 24 && buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  return { width: 400, height: 200 };
}

function toTelHref(phone) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function formatCoordinate(office) {
  const lat = `${Math.abs(office.lat).toFixed(3)}° ${office.lat < 0 ? "S" : "N"}`;
  const lon = `${Math.abs(office.lon).toFixed(3)}° ${office.lon < 0 ? "W" : "E"}`;
  return `${lat}, ${lon}`;
}

function mapsHref(office) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.address)}`;
}

function startStaticServer() {
  return new Promise((resolveServer, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0];
      const safeRel = reqPath.replace(/^\/+/, "").replace(/\.\./g, "");
      const filePath = join(PUBLIC_DIR, safeRel);
      if (!existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      res.end(readFileSync(filePath));
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolveServer({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function extractLandPath() {
  const svg = readFileSync(join(PUBLIC_DIR, "map", "indonesia.svg"), "utf8");
  const match = svg.match(/<path[^>]*id="land"[^>]*d="([^"]+)"/);
  return match ? match[1] : "";
}

function splitClosingHeadline(headline) {
  const upper = headline.toUpperCase();
  const idx = upper.indexOf(" AND ");
  if (idx !== -1) {
    return [upper.slice(0, idx), upper.slice(idx + 1)];
  }
  return [upper];
}

function renderGridLines() {
  return `
    <div class="grid-overlay" aria-hidden="true">
      <div class="grid-cols">
        ${Array.from({ length: 12 }, () => '<span class="grid-col"></span>').join("")}
      </div>
    </div>
  `;
}

function renderSectionHeader(number, label, title, compact = false) {
  return `
    <header class="sec-head ${compact ? "sec-head-compact" : ""}">
      <div class="label-row">
        <span class="label-num">${esc(number)}</span>
        <span class="label-txt">${esc(label)}</span>
      </div>
      <h2 class="sec-title">${esc(title)}</h2>
      <span class="accent-rule"></span>
    </header>
  `;
}

function renderPageFooterMeta(company, pageNum, totalPages) {
  return `
    <footer class="page-meta">
      <span>${esc(company.legalName)} · ${esc(company.brand)}</span>
      <span>${String(pageNum).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}</span>
    </footer>
  `;
}

const ICONS = {
  caretRight:
    '<svg viewBox="0 0 256 256" width="16" height="16" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="96 48 176 128 96 208"/></svg>',
  phoneSolid:
    '<svg viewBox="0 0 256 256" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M222.37,158.46l-47.11-21.11-.13-.06a16,16,0,0,0-15.17,1.4,8.12,8.12,0,0,0-.75.56L134.87,160c-15.42-7.49-31.34-23.29-38.83-38.51l20.78-24.71c.2-.25.39-.5.57-.77a16,16,0,0,0,1.32-15.06l0-.12L97.54,33.64a16,16,0,0,0-16.62-9.52A56.26,56.26,0,0,0,32,80c0,79.4,64.6,144,144,144a56.26,56.26,0,0,0,55.88-48.92A16,16,0,0,0,222.37,158.46Z"/></svg>',
  phoneLine:
    '<svg viewBox="0 0 256 256" width="15" height="15" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M92.48,124.21a84.17,84.17,0,0,0,39.46,39.29,7.92,7.92,0,0,0,7.82-.59l25-16.69a8,8,0,0,1,7.58-.69l46.84,20.07a7.93,7.93,0,0,1,4.8,8.3,48.33,48.33,0,0,1-47.87,42,136,136,0,0,1-136-136A48.33,48.33,0,0,1,82,32a7.93,7.93,0,0,1,8.3,4.8L110.4,83.64a8,8,0,0,1-.68,7.57l-16.69,25A7.92,7.92,0,0,0,92.48,124.21Z"/></svg>',
  userLine:
    '<svg viewBox="0 0 256 256" width="15" height="15" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="128" cy="96" r="64"/><path d="M31,216a112,112,0,0,1,194,0"/></svg>',
  mailSolid:
    '<svg viewBox="0 0 256 256" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM128,133.15,52.64,64H203.36ZM98.71,128,40,181.81V74.19Zm11.84,10.85,12,11.05a8,8,0,0,0,10.82,0l12-11.05,58,53.15H52.64ZM157.29,128,216,74.19V181.81Z"/></svg>',
  arrowOut:
    '<svg viewBox="0 0 256 256" width="13" height="13" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="216 100 216 40 156 40"/><line x1="144" y1="112" x2="216" y2="40"/><path d="M184,144v64a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8h64"/></svg>',
};

function buildDocumentHtml({ data, baseUrl, landPath }) {
  const { company, offices, capabilities, services, clients, technologyPartners } = data;
  const totalPages = 8;

  const highlightedClient = clients.find((c) => Array.isArray(c.sites) && c.sites.length > 0);
  const otherClients = clients.filter((c) => !c.sites || c.sites.length === 0);

  const clientLogos = otherClients.map((c) => ({ ...c, ...readPngSize(c.logo) }));
  const partnerLogos = technologyPartners.map((p) => ({ ...p, ...readPngSize(p.logo) }));
  const highlightDims = highlightedClient ? readPngSize(highlightedClient.logo) : null;

  // Geometri peta Jawa (sama dengan OfficesMapExperience desktop; sedikit ruang bawah untuk pin Yogyakarta)
  const stageW = 1010;
  const stageH = 325;
  const vbW = 290;
  const vbH = vbW * (stageH / stageW);
  const vbX = 622.81 - vbW / 2;
  const vbY = 588 - vbH / 2;
  const headOffice = offices.find((o) => o.type === "Head Office") || offices[0];

  // Posisi kartu Bandung, Cirebon, Yogyakarta bersih di dalam stage tanpa tumpang tindih atau terpotong
  const mapCardOffset = {
    bandung: "right: 16px; top: -54px;",
    cirebon: "left: 18px; top: -88px;",
    yogyakarta: "left: 18px; bottom: -16px;",
  };

  const roundedServices = new Set([
    "/photos/service-solar-power.jpg",
    "/photos/service-technical-survey.jpg",
    "/photos/service-procurement-materials.jpg",
    "/photos/service-fiber-optic.jpg",
    "/photos/service-it-infrastructure.jpg",
    "/photos/service-telecom-infrastructure.jpg",
    "/photos/service-network-security.jpg",
  ]);

  const closingHeadlineLines = splitClosingHeadline(company.closing.headline);
  const currentYear = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(company.brand)} — Company Profile</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
<style>
  @page {
    size: 297mm 210mm;
    margin: 0;
  }
  :root {
    --paper: #F5F5F4;
    --surface: #FFFFFF;
    --ink: #1D1C1A;
    --charcoal: #535353;
    --muted: #6B6A66;
    --line: rgba(29, 28, 26, 0.12);
    --line-soft: rgba(29, 28, 26, 0.055);
    --line-strong: #85837E;
    --orange: #E39121;
    --orange-ink: #9A5B0A;
    --pin: #C21827;
    --sans: 'Archivo', ui-sans-serif, system-ui, sans-serif;
    --mono: 'IBM Plex Mono', ui-monospace, monospace;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  html, body {
    background: var(--paper);
    color: var(--ink);
    font-family: var(--sans);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    -webkit-font-smoothing: antialiased;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  .pdf-page {
    position: relative;
    width: 297mm;
    height: 210mm;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background: var(--paper);
    padding: 36px 56px 32px;
    display: flex;
    flex-direction: column;
  }
  .pdf-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .pdf-page.footer-page {
    padding: 0;
    background: #F4F4F2;
  }

  /* Grid 12 kolom lembut ala landing page */
  .grid-overlay {
    position: absolute;
    inset: 0;
    padding: 0 56px;
    pointer-events: none;
    z-index: 0;
  }
  .grid-cols {
    height: 100%;
    display: grid;
    grid-template-columns: repeat(12, 1fr);
  }
  .grid-col {
    border-right: 1px solid var(--line-soft);
  }
  .grid-col:first-child {
    border-left: 1px solid var(--line-soft);
  }
  .content-layer {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }

  /* Tipografi & komponen umum */
  .label-mono {
    font-family: var(--mono);
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .sec-head {
    margin-bottom: 24px;
  }
  .sec-head-compact {
    margin-bottom: 16px;
  }
  .label-row {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-family: var(--mono);
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .label-num {
    color: var(--orange-ink);
  }
  .label-txt {
    color: var(--muted);
  }
  .sec-title {
    margin-top: 8px;
    font-size: 42px;
    font-weight: 600;
    line-height: 1.06;
    letter-spacing: -0.025em;
    color: var(--ink);
  }
  .accent-rule {
    display: block;
    width: 64px;
    height: 3px;
    background: var(--orange);
    margin-top: 12px;
  }

  .page-meta {
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--line);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }

  /* Page 1: Cover / Hero (tanpa navbar) */
  .cover-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--line);
  }
  .cover-brand {
    display: inline-flex;
    align-items: center;
    gap: 12px;
  }
  .cover-brand img {
    height: 34px;
    width: auto;
  }
  .cover-brand-name {
    font-family: var(--mono);
    font-size: 11.5px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink);
  }
  .cover-main {
    flex: 1;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    position: relative;
    padding: 36px 0 32px;
  }
  .cover-copy {
    max-width: 720px;
  }
  .cover-display {
    font-size: 74px;
    font-weight: 600;
    line-height: 1.02;
    letter-spacing: -0.032em;
    color: var(--ink);
  }
  .cover-since {
    margin-top: 20px;
    font-size: 20px;
    color: var(--charcoal);
  }
  .cover-sub {
    margin-top: 8px;
    font-size: 15px;
    color: var(--muted);
  }
  .cover-mark-wrap {
    align-self: center;
    padding-right: 16px;
  }
  .cover-mark-wrap img {
    width: 225px;
    height: auto;
    display: block;
  }
  .cover-index {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
    font-family: var(--mono);
    font-size: 10.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .cover-index strong {
    color: var(--orange-ink);
    font-weight: 500;
    margin-right: 6px;
  }

  /* Page 2: About */
  .about-grid {
    display: grid;
    grid-template-columns: 7fr 5fr;
    gap: 44px;
    align-items: stretch;
    flex: 1;
    min-height: 0;
    padding-bottom: 18px;
  }
  .about-text {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 20px;
  }
  .about-lead {
    font-size: 23px;
    font-weight: 600;
    line-height: 1.32;
    letter-spacing: -0.015em;
    color: var(--ink);
  }
  .about-body {
    font-size: 16px;
    line-height: 1.62;
    color: var(--charcoal);
  }
  .about-facts {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-top: 12px;
    padding-top: 18px;
    border-top: 1px solid var(--ink);
  }
  .fact-val {
    font-size: 26px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--ink);
  }
  .fact-lbl {
    margin-top: 3px;
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .about-photo {
    overflow: hidden;
    background: var(--line);
    height: 100%;
    max-height: 515px;
  }
  .about-photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top;
    display: block;
  }

  /* Page 3: Services + Capabilities */
  .services-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px 18px;
    border-top: 1px solid var(--ink);
    padding-top: 14px;
  }
  .service-card {
    display: flex;
    flex-direction: column;
    border-bottom: 1px solid var(--line);
    padding-bottom: 10px;
  }
  .service-name {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.01em;
    color: var(--ink);
    margin-bottom: 5px;
  }
  .service-desc {
    font-size: 10.5px;
    line-height: 1.4;
    color: var(--charcoal);
    margin-bottom: 8px;
    flex: 1;
  }
  .service-thumb {
    width: 100%;
    aspect-ratio: 16 / 8.5;
    overflow: hidden;
    background: var(--line);
  }
  .service-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .service-thumb img.crop-corners {
    transform: scale(1.08);
  }
  .cap-block {
    margin-top: 16px;
  }
  .cap-heading {
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--ink);
    margin-bottom: 8px;
  }
  .cap-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0 20px;
  }
  .cap-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 0;
    border-bottom: 1px solid var(--line);
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
  }
  .cap-item svg {
    color: var(--orange-ink);
    flex-shrink: 0;
  }

  /* Page 4: Offices Map + Workplace */
  .map-stage {
    position: relative;
    width: 100%;
    height: 325px;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    overflow: hidden;
  }
  .map-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .pin-wrap {
    position: absolute;
    transform: translate(-50%, -50%);
  }
  .pin-dot {
    display: block;
    width: 13px;
    height: 13px;
    border-radius: 9999px;
    background: var(--pin);
    border: 2px solid var(--surface);
  }
  .map-card {
    position: absolute;
    width: 245px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-left: 5px solid var(--orange);
    padding: 9px 11px;
    color: var(--ink);
  }
  .map-card-type {
    font-family: var(--mono);
    font-size: 9px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--charcoal);
  }
  .map-card-city {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.2;
    margin-top: 2px;
  }
  .map-card-addr {
    font-size: 10px;
    line-height: 1.38;
    color: var(--charcoal);
    margin-top: 4px;
  }
  .map-card-meta {
    margin-top: 5px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    font-size: 10px;
    font-weight: 500;
  }
  .map-card-coord {
    font-family: var(--mono);
    font-size: 8.5px;
    color: var(--muted);
  }
  .map-note {
    margin-top: 6px;
    font-family: var(--mono);
    font-size: 9.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .workplace-wrap {
    margin-top: 14px;
  }
  .workplace-grid {
    margin-top: 8px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
  }
  .workplace-card {
    aspect-ratio: 624 / 370;
    overflow: hidden;
    background: var(--line);
  }
  .workplace-card img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  /* Page 5 & 6: Static Experiences & Partners (tanpa latar putih / border stroke) */
  .highlight-row {
    display: flex;
    align-items: center;
    gap: 28px;
    border-top: 1px solid var(--ink);
    border-bottom: 1px solid var(--ink);
    padding: 12px 0;
  }
  .highlight-logo-box {
    width: 148px;
    height: 68px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .highlight-logo-box img {
    object-fit: contain;
    display: block;
  }
  .highlight-name {
    font-size: 20px;
    font-weight: 600;
    color: var(--ink);
  }
  .chip-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 7px;
  }
  .chip {
    display: inline-block;
    border: 1px solid var(--line-strong);
    border-radius: 2px;
    padding: 3px 9px;
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink);
    background: transparent;
  }
  .clients-static-grid {
    margin-top: 14px;
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 10px 12px;
    flex: 1;
    align-content: center;
  }
  .partners-static-grid {
    margin-top: 20px;
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 24px 20px;
    flex: 1;
    align-content: center;
  }
  .static-logo-cell {
    display: flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: none;
  }
  .clients-static-grid .static-logo-cell {
    height: 68px;
  }
  .partners-static-grid .static-logo-cell {
    height: 98px;
  }
  .static-logo-cell img {
    object-fit: contain;
    display: block;
    max-width: 100%;
    max-height: 100%;
  }

  /* Page 7: Contact */
  .contact-sub {
    font-size: 22px;
    font-weight: 600;
    color: var(--ink);
    padding-top: 18px;
    border-top: 1px solid var(--ink);
  }
  .contact-grid {
    margin-top: 22px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
  }
  .contact-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-left: 6px solid var(--orange);
    padding: 24px 22px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .contact-city {
    font-size: 26px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--ink);
  }
  .contact-addr {
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--charcoal);
    flex: 1;
  }
  .contact-row {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    font-weight: 500;
    color: var(--ink);
  }
  .contact-pic {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13.5px;
    color: var(--charcoal);
  }
  .contact-direct-bar {
    margin-top: 28px;
    border-top: 1px solid var(--line);
    padding-top: 20px;
    display: flex;
    gap: 48px;
    align-items: center;
  }

  /* Page 8: Closing Footer — Referensi Layout Company Profile Lama */
  .ref-footer {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: stretch;
    background: radial-gradient(circle at 52% 48%, #FFFFFF 0%, #F3F3F1 68%, #EAEAE7 100%);
    overflow: hidden;
  }
  .ref-ribbon-top,
  .ref-ribbon-bottom {
    position: absolute;
    left: 0;
    pointer-events: none;
    z-index: 0;
  }
  .ref-ribbon-top {
    top: 0;
    width: 380px;
    height: 260px;
  }
  .ref-ribbon-bottom {
    bottom: 0;
    width: 440px;
    height: 290px;
  }
  .ref-top-lockup {
    position: relative;
    z-index: 2;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 36px 56px 24px;
  }
  .ref-brand-inner {
    display: inline-flex;
    align-items: center;
    gap: 20px;
  }
  .ref-brand-inner img {
    height: 92px;
    width: auto;
    display: block;
  }
  .ref-brand-title {
    font-size: 46px;
    font-weight: 700;
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #3E3C39;
  }
  .ref-brand-legal {
    margin-top: 4px;
    font-size: 17px;
    font-weight: 500;
    letter-spacing: 0.03em;
    color: #535353;
  }
  .ref-orange-band {
    position: relative;
    z-index: 2;
    background: var(--orange);
    color: #FFFFFF;
    padding: 46px 56px;
    text-align: center;
  }
  .ref-headline {
    font-size: 56px;
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: 0.015em;
    color: #FFFFFF;
    text-transform: uppercase;
  }
  .ref-subline {
    margin-top: 12px;
    font-size: 20px;
    font-weight: 400;
    letter-spacing: 0.24em;
    color: #FFFFFF;
    text-transform: uppercase;
  }
  .ref-bottom-contact {
    position: relative;
    z-index: 2;
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 20px 56px 28px;
  }
  .ref-contact-cols {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 64px;
  }
  .ref-contact-item {
    display: inline-flex;
    align-items: center;
    gap: 14px;
    color: #3E3C39;
  }
  .ref-contact-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #3E3C39;
  }
  .ref-contact-text {
    border-left: 2px solid #3E3C39;
    padding-left: 14px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ref-contact-lbl {
    font-size: 13px;
    font-weight: 500;
    color: #535353;
  }
  .ref-contact-val {
    font-size: 15px;
    font-weight: 600;
    color: #2A2825;
  }
  .ref-copyright {
    position: absolute;
    bottom: 18px;
    right: 36px;
    font-family: var(--mono);
    font-size: 9.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--muted);
  }
</style>
</head>
<body>

  <!-- PAGE 1: COVER / HERO (tanpa navbar) -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      <div class="cover-top">
        <div class="cover-brand">
          <img src="${baseUrl}/brand/itcom-logo-mark.png" alt="${esc(company.legalName)}" />
          <span class="cover-brand-name">${esc(company.legalName)}</span>
        </div>
        <span class="label-mono">Company Profile · Bandung · Cirebon · Yogyakarta</span>
      </div>

      <div class="cover-main">
        <div class="cover-copy">
          <h1 class="cover-display">ICT Solutions<br />&amp; Systems<br />Integration</h1>
          <span class="accent-rule"></span>
          <p class="cover-since">Since ${esc(company.established)}</p>
          <p class="cover-sub">${esc(company.brand)} — ${esc(company.legalName)}</p>
        </div>
        <div class="cover-mark-wrap">
          <img src="${baseUrl}/brand/itcom-logo-mark.png" alt="" />
        </div>
      </div>

      <div class="cover-index">
        <span><strong>01</strong>About us</span>
        <span><strong>02</strong>Services</span>
        <span><strong>03</strong>Our Offices</span>
        <span><strong>04</strong>Experiences</span>
        <span><strong>05</strong>Technology Partners</span>
        <span><strong>06</strong>Contact us</span>
      </div>
    </div>
  </section>

  <!-- PAGE 2: 01 ABOUT -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      ${renderSectionHeader("01", "About", "About us")}
      <div class="about-grid">
        <div class="about-text">
          <p class="about-lead">${esc(company.about[0])}</p>
          ${company.about
            .slice(1)
            .map((p) => `<p class="about-body">${esc(p)}</p>`)
            .join("")}
          <div class="about-facts">
            <div>
              <div class="fact-val">${esc(company.established)}</div>
              <div class="fact-lbl">Established</div>
            </div>
            <div>
              <div class="fact-val">${offices.length}</div>
              <div class="fact-lbl">Offices</div>
            </div>
            <div>
              <div class="fact-val">${clients.length}</div>
              <div class="fact-lbl">Clients</div>
            </div>
            <div>
              <div class="fact-val">${technologyPartners.length}</div>
              <div class="fact-lbl">Tech Partners</div>
            </div>
          </div>
        </div>
        <div class="about-photo">
          <img src="${baseUrl}/photos/office-interior.jpg" alt="Office reception area with a green plant wall" />
        </div>
      </div>
      ${renderPageFooterMeta(company, 2, totalPages)}
    </div>
  </section>

  <!-- PAGE 3: 02 SERVICES + CAPABILITIES -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      ${renderSectionHeader("02", "Services", "Services", true)}
      <ol class="services-grid">
        ${services
          .map(
            (service) => `
          <li class="service-card">
            <h3 class="service-name">${esc(service.name)}</h3>
            <p class="service-desc">${esc(service.description || "")}</p>
            <div class="service-thumb">
              <img
                src="${baseUrl}${service.image}"
                alt="${esc(service.name)}"
                class="${roundedServices.has(service.image) ? "crop-corners" : ""}"
              />
            </div>
          </li>`,
          )
          .join("")}
      </ol>

      <div class="cap-block">
        <h3 class="cap-heading">Capabilities</h3>
        <ul class="cap-grid">
          ${capabilities
            .map(
              (cap) => `
            <li class="cap-item">
              ${ICONS.caretRight}
              <span>${esc(cap)}</span>
            </li>`,
            )
            .join("")}
        </ul>
      </div>
      ${renderPageFooterMeta(company, 3, totalPages)}
    </div>
  </section>

  <!-- PAGE 4: 03 OFFICES MAP + WORKPLACE -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      ${renderSectionHeader("03", "Offices", "Our Offices", true)}
      <div class="map-stage">
        <svg class="map-svg" viewBox="${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <path d="${landPath}" fill="#535353" stroke="#F5F5F4" stroke-width="0.6" vector-effect="non-scaling-stroke" />
          ${offices
            .filter((o) => o.id !== headOffice.id)
            .map(
              (o) =>
                `<line x1="${headOffice.x}" y1="${headOffice.y}" x2="${o.x}" y2="${o.y}" stroke="#E39121" stroke-width="2" vector-effect="non-scaling-stroke" />`,
            )
            .join("")}
        </svg>

        ${offices
          .map((o) => {
            const leftPct = ((o.x - vbX) / vbW) * 100;
            const topPct = ((o.y - vbY) / vbH) * 100;
            return `
            <div class="pin-wrap" style="left: ${leftPct.toFixed(2)}%; top: ${topPct.toFixed(2)}%;">
              <span class="pin-dot"></span>
              <div class="map-card" style="${mapCardOffset[o.id] || ""}">
                <p class="map-card-type">${esc(o.type)}</p>
                <p class="map-card-city">${esc(o.city)}</p>
                <p class="map-card-addr">${esc(o.address)}</p>
                <div class="map-card-meta">
                  <a href="${esc(toTelHref(o.phone))}">${esc(o.phone)}</a>
                  <a href="${esc(mapsHref(o))}" style="color: var(--orange-ink); display: inline-flex; align-items: center; gap: 3px;">
                    Maps ${ICONS.arrowOut}
                  </a>
                </div>
                <p class="map-card-coord">${esc(formatCoordinate(o))} · approx.</p>
              </div>
            </div>`;
          })
          .join("")}
      </div>
      <p class="map-note">Map positions are approximate.</p>

      <div class="workplace-wrap">
        <span class="label-mono">Workplace</span>
        <ul class="workplace-grid">
          <li class="workplace-card"><img src="${baseUrl}/photos/office-workspace-1.jpg" alt="Open-plan office desk" /></li>
          <li class="workplace-card"><img src="${baseUrl}/photos/office-workspace-2.jpg" alt="Office workroom" /></li>
          <li class="workplace-card"><img src="${baseUrl}/photos/office-workspace-3.jpg" alt="Team workspace" /></li>
        </ul>
      </div>
      ${renderPageFooterMeta(company, 4, totalPages)}
    </div>
  </section>

  <!-- PAGE 5: 04 EXPERIENCES (STATIS) -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      ${renderSectionHeader("04", "Experiences", "Experiences", true)}
      ${
        highlightedClient
          ? `
        <div class="highlight-row">
          <div class="highlight-logo-box">
            <img
              src="${baseUrl}${highlightedClient.logo}"
              alt="${esc(highlightedClient.name)}"
              style="width: ${Math.round(highlightDims.width * 0.24)}px; height: ${Math.round(highlightDims.height * 0.24)}px;"
            />
          </div>
          <div>
            <h3 class="highlight-name">${esc(highlightedClient.name)}</h3>
            <div class="chip-row">
              <span class="label-mono" style="margin-right: 4px;">Sites:</span>
              ${highlightedClient.sites.map((site) => `<span class="chip">${esc(site)}</span>`).join("")}
            </div>
          </div>
        </div>`
          : ""
      }

      <ul class="clients-static-grid">
        ${clientLogos
          .map((c) => {
            const w = Math.round(c.width * 0.19);
            const h = Math.round(c.height * 0.19);
            return `
            <li class="static-logo-cell">
              <img src="${baseUrl}${c.logo}" alt="${esc(c.name)}" style="width: ${w}px; height: ${h}px;" />
            </li>`;
          })
          .join("")}
      </ul>
      ${renderPageFooterMeta(company, 5, totalPages)}
    </div>
  </section>

  <!-- PAGE 6: 05 TECHNOLOGY PARTNERS (STATIS) -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      ${renderSectionHeader("05", "Partners", "Technology Partners")}
      <ul class="partners-static-grid">
        ${partnerLogos
          .map((p) => {
            const w = Math.round(p.width * 0.235);
            const h = Math.round(p.height * 0.235);
            return `
            <li class="static-logo-cell">
              <img src="${baseUrl}${p.logo}" alt="${esc(p.name)}" style="width: ${w}px; height: ${h}px;" />
            </li>`;
          })
          .join("")}
      </ul>
      ${renderPageFooterMeta(company, 6, totalPages)}
    </div>
  </section>

  <!-- PAGE 7: 06 CONTACT -->
  <section class="pdf-page">
    ${renderGridLines()}
    <div class="content-layer">
      ${renderSectionHeader("06", "Contact", "Contact us")}
      <h3 class="contact-sub">Office phones</h3>
      <ul class="contact-grid">
        ${offices
          .map(
            (office) => `
          <li class="contact-card">
            <span class="label-mono">${esc(office.type)}</span>
            <h4 class="contact-city">${esc(office.city)}</h4>
            <p class="contact-addr">${esc(office.address)}</p>
            <a class="contact-row" href="${esc(toTelHref(office.phone))}">
              ${ICONS.phoneLine}
              <span>${esc(office.phone)}</span>
            </a>
            ${
              office.contactPerson
                ? `<p class="contact-pic">${ICONS.userLine}<span>${esc(office.contactPerson)}</span></p>`
                : ""
            }
          </li>`,
          )
          .join("")}
      </ul>

      <div class="contact-direct-bar">
        <div>
          <span class="label-mono">Main Phone</span>
          <p style="margin-top: 4px; font-size: 18px; font-weight: 600;">
            <a href="${esc(toTelHref(company.contact.phone))}">${esc(company.contact.phone)}</a>
          </p>
        </div>
        <div>
          <span class="label-mono">Email</span>
          <p style="margin-top: 4px; font-size: 18px; font-weight: 600;">
            <a href="mailto:${esc(company.contact.email)}">${esc(company.contact.email)}</a>
          </p>
        </div>
      </div>
      ${renderPageFooterMeta(company, 7, totalPages)}
    </div>
  </section>

  <!-- PAGE 8: FOOTER REFERENSI COMPANY PROFILE LAMA -->
  <section class="pdf-page footer-page">
    <div class="ref-footer">
      <!-- Ornamen geometris sudut kiri atas & bawah ala sampul penutup company profile lama -->
      <svg class="ref-ribbon-top" viewBox="0 0 400 260" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="ribTop" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#D8D8D5" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.2" />
          </linearGradient>
        </defs>
        <polygon points="0,0 195,0 92,165 0,125" fill="url(#ribTop)" />
        <polygon points="52,0 270,0 142,135 0,84" fill="#FFFFFF" opacity="0.72" />
        <polyline points="-12,92 108,26 238,88" stroke="#E0E0DD" stroke-width="24" fill="none" opacity="0.85" />
      </svg>
      <svg class="ref-ribbon-bottom" viewBox="0 0 460 290" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="ribBot" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#D8D8D5" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.25" />
          </linearGradient>
        </defs>
        <polygon points="0,125 160,218 275,290 0,290" fill="url(#ribBot)" />
        <polygon points="0,188 112,138 330,290 0,290" fill="#FFFFFF" opacity="0.78" />
        <polyline points="-15,178 134,240 302,192" stroke="#E0E0DD" stroke-width="22" fill="none" opacity="0.85" />
      </svg>

      <div class="ref-top-lockup">
        <div class="ref-brand-inner">
          <img src="${baseUrl}/brand/itcom-logo-mark.png" alt="${esc(company.brand)}" />
          <div>
            <div class="ref-brand-title">${esc(company.brand)}</div>
            <div class="ref-brand-legal">${esc(company.legalName)}</div>
          </div>
        </div>
      </div>

      <div class="ref-orange-band">
        <h2 class="ref-headline">
          ${closingHeadlineLines.map((line) => esc(line)).join("<br />")}
        </h2>
        <p class="ref-subline">${esc(company.closing.subline.toUpperCase())}</p>
      </div>

      <div class="ref-bottom-contact">
        <div class="ref-contact-cols">
          <a class="ref-contact-item" href="${esc(toTelHref(company.contact.phone))}">
            <span class="ref-contact-icon">${ICONS.phoneSolid}</span>
            <span class="ref-contact-text">
              <span class="ref-contact-lbl">Phone:</span>
              <span class="ref-contact-val">${esc(company.contact.phone)}</span>
            </span>
          </a>
          <a class="ref-contact-item" href="mailto:${esc(company.contact.email)}">
            <span class="ref-contact-icon">${ICONS.mailSolid}</span>
            <span class="ref-contact-text">
              <span class="ref-contact-lbl">Email:</span>
              <span class="ref-contact-val">${esc(company.contact.email)}</span>
            </span>
          </a>
        </div>
        <span class="ref-copyright">© ${currentYear} ${esc(company.legalName)}</span>
      </div>
    </div>
  </section>

</body>
</html>`;
}

function parseArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
}

async function main() {
  const outputPath = resolve(parseArg("--out") || OUTPUT_PDF);
  const previewDir = parseArg("--preview-dir");

  const data = JSON.parse(readFileSync(join(ROOT, "src", "content", "company.json"), "utf8"));
  const landPath = extractLandPath();
  const { server, baseUrl } = await startStaticServer();

  try {
    const html = buildDocumentHtml({ data, baseUrl, landPath });
    const browser = await chromium.launch({ channel: "chrome", headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: 1123, height: 794 },
        deviceScaleFactor: 2,
      });
      await page.setContent(html, { waitUntil: "networkidle" });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images).map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise((r) => {
                  img.addEventListener("load", r, { once: true });
                  img.addEventListener("error", r, { once: true });
                }),
          ),
        );
      });

      await page.pdf({
        path: outputPath,
        width: "297mm",
        height: "210mm",
        printBackground: true,
        margin: { top: "0", right: "0", bottom: "0", left: "0" },
        preferCSSPageSize: true,
      });

      if (previewDir) {
        const resolvedPreview = resolve(previewDir);
        mkdirSync(resolvedPreview, { recursive: true });
        const pages = await page.locator(".pdf-page").all();
        for (let i = 0; i < pages.length; i++) {
          await pages[i].screenshot({ path: join(resolvedPreview, `page-${i + 1}.png`) });
        }
      }

      process.stdout.write(`Generated PDF: ${outputPath}\n`);
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }
}

void main();
