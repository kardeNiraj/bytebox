// Icon Generator — Client-side multi-platform icon, ICO, AppIcon.appiconset, manifest, and ZIP generator

const PLATFORM_DEFS = [
  {
    id: "web",
    label: "Web & PWA",
    files: [
      { path: "web/favicon-16x16.png", w: 16, h: 16, ico: true },
      { path: "web/favicon-32x32.png", w: 32, h: 32, ico: true },
      { path: "web/favicon-48x48.png", w: 48, h: 48, ico: true },
      { path: "web/favicon-96x96.png", w: 96, h: 96 },
      { path: "web/icon-192x192.png", w: 192, h: 192 },
      { path: "web/icon-512x512.png", w: 512, h: 512 },
      { path: "web/maskable-icon-192x192.png", w: 192, h: 192 },
      { path: "web/maskable-icon-512x512.png", w: 512, h: 512 },
    ],
  },
  {
    id: "apple",
    label: "Apple (iOS / iPadOS)",
    files: [
      // Xcode AppIcon.appiconset (all iPhone, iPad, and App Store Marketing sizes)
      { path: "apple/AppIcon.appiconset/Icon-20.png", w: 20, h: 20 },
      { path: "apple/AppIcon.appiconset/Icon-20@2x.png", w: 40, h: 40 },
      { path: "apple/AppIcon.appiconset/Icon-20@3x.png", w: 60, h: 60 },
      { path: "apple/AppIcon.appiconset/Icon-29.png", w: 29, h: 29 },
      { path: "apple/AppIcon.appiconset/Icon-29@2x.png", w: 58, h: 58 },
      { path: "apple/AppIcon.appiconset/Icon-29@3x.png", w: 87, h: 87 },
      { path: "apple/AppIcon.appiconset/Icon-40.png", w: 40, h: 40 },
      { path: "apple/AppIcon.appiconset/Icon-40@2x.png", w: 80, h: 80 },
      { path: "apple/AppIcon.appiconset/Icon-40@3x.png", w: 120, h: 120 },
      { path: "apple/AppIcon.appiconset/Icon-60@2x.png", w: 120, h: 120 },
      { path: "apple/AppIcon.appiconset/Icon-60@3x.png", w: 180, h: 180 },
      { path: "apple/AppIcon.appiconset/Icon-76.png", w: 76, h: 76 },
      { path: "apple/AppIcon.appiconset/Icon-76@2x.png", w: 152, h: 152 },
      { path: "apple/AppIcon.appiconset/Icon-83.5@2x.png", w: 167, h: 167 },
      { path: "apple/AppIcon.appiconset/Icon-1024.png", w: 1024, h: 1024 },
      // Safari / Web Apple Touch Icons
      { path: "apple/touch/apple-touch-icon.png", w: 180, h: 180 },
      { path: "apple/touch/apple-touch-icon-167x167.png", w: 167, h: 167 },
      { path: "apple/touch/apple-touch-icon-152x152.png", w: 152, h: 152 },
      { path: "apple/touch/apple-touch-icon-120x120.png", w: 120, h: 120 },
      { path: "apple/touch/apple-touch-icon-76x76.png", w: 76, h: 76 },
      { path: "apple/touch/apple-touch-icon-60x60.png", w: 60, h: 60 },
    ],
  },
  {
    id: "macos",
    label: "macOS (.iconset)",
    files: [
      { path: "macos/AppIcon.iconset/icon_16x16.png", w: 16, h: 16 },
      { path: "macos/AppIcon.iconset/icon_16x16@2x.png", w: 32, h: 32 },
      { path: "macos/AppIcon.iconset/icon_32x32.png", w: 32, h: 32 },
      { path: "macos/AppIcon.iconset/icon_32x32@2x.png", w: 64, h: 64 },
      { path: "macos/AppIcon.iconset/icon_128x128.png", w: 128, h: 128 },
      { path: "macos/AppIcon.iconset/icon_128x128@2x.png", w: 256, h: 256 },
      { path: "macos/AppIcon.iconset/icon_256x256.png", w: 256, h: 256 },
      { path: "macos/AppIcon.iconset/icon_256x256@2x.png", w: 512, h: 512 },
      { path: "macos/AppIcon.iconset/icon_512x512.png", w: 512, h: 512 },
      { path: "macos/AppIcon.iconset/icon_512x512@2x.png", w: 1024, h: 1024 },
    ],
  },
  {
    id: "android",
    label: "Android & Play Store",
    files: [
      // Legacy mipmap launcher icons (48dp baseline)
      { path: "android/res/mipmap-mdpi/ic_launcher.png", w: 48, h: 48 },
      { path: "android/res/mipmap-hdpi/ic_launcher.png", w: 72, h: 72 },
      { path: "android/res/mipmap-xhdpi/ic_launcher.png", w: 96, h: 96 },
      { path: "android/res/mipmap-xxhdpi/ic_launcher.png", w: 144, h: 144 },
      { path: "android/res/mipmap-xxxhdpi/ic_launcher.png", w: 192, h: 192 },
      // Adaptive foreground layers (108dp baseline)
      { path: "android/res/mipmap-mdpi/ic_launcher_foreground.png", w: 108, h: 108 },
      { path: "android/res/mipmap-hdpi/ic_launcher_foreground.png", w: 162, h: 162 },
      { path: "android/res/mipmap-xhdpi/ic_launcher_foreground.png", w: 216, h: 216 },
      { path: "android/res/mipmap-xxhdpi/ic_launcher_foreground.png", w: 324, h: 324 },
      { path: "android/res/mipmap-xxxhdpi/ic_launcher_foreground.png", w: 432, h: 432 },
      // Google Play Store listing icon
      { path: "android/playstore-icon.png", w: 512, h: 512 },
    ],
  },
  {
    id: "windows",
    label: "Windows (MSIX & Tiles)",
    files: [
      // MSIX / UWP Square44x44Logo
      { path: "windows/msix/Square44x44Logo.scale-100.png", w: 44, h: 44 },
      { path: "windows/msix/Square44x44Logo.scale-125.png", w: 55, h: 55 },
      { path: "windows/msix/Square44x44Logo.scale-150.png", w: 66, h: 66 },
      { path: "windows/msix/Square44x44Logo.scale-200.png", w: 88, h: 88 },
      { path: "windows/msix/Square44x44Logo.scale-400.png", w: 176, h: 176 },
      // MSIX / UWP Square150x150Logo
      { path: "windows/msix/Square150x150Logo.scale-100.png", w: 150, h: 150 },
      { path: "windows/msix/Square150x150Logo.scale-125.png", w: 188, h: 188 },
      { path: "windows/msix/Square150x150Logo.scale-150.png", w: 225, h: 225 },
      { path: "windows/msix/Square150x150Logo.scale-200.png", w: 300, h: 300 },
      { path: "windows/msix/Square150x150Logo.scale-400.png", w: 600, h: 600 },
      // MSIX / UWP StoreLogo
      { path: "windows/msix/StoreLogo.scale-100.png", w: 50, h: 50 },
      { path: "windows/msix/StoreLogo.scale-200.png", w: 100, h: 100 },
      { path: "windows/msix/StoreLogo.scale-400.png", w: 200, h: 200 },
      // Web / Pinned site tiles
      { path: "windows/mstile-70x70.png", w: 70, h: 70 },
      { path: "windows/mstile-144x144.png", w: 144, h: 144 },
      { path: "windows/mstile-150x150.png", w: 150, h: 150 },
      { path: "windows/mstile-310x150.png", w: 310, h: 150 },
      { path: "windows/mstile-310x310.png", w: 310, h: 310 },
    ],
    winIcoSizes: [16, 20, 24, 32, 40, 48, 64, 256],
  },
];

const PREVIEW_SIZES = [16, 32, 48, 64, 120];

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <rect x="24" y="24" width="208" height="208" rx="44" fill="#171D23" stroke="#8BAFCB" stroke-width="10"/>
  <rect x="64" y="64" width="56" height="56" rx="12" fill="#8BAFCB"/>
  <rect x="136" y="64" width="56" height="56" rx="12" fill="#2A343E" stroke="#8BAFCB" stroke-width="6"/>
  <rect x="64" y="136" width="56" height="56" rx="12" fill="#2A343E" stroke="#8BAFCB" stroke-width="6"/>
  <rect x="136" y="136" width="56" height="56" rx="12" fill="#82B9A0"/>
</svg>`;

let crcTable = null;
function getCrcTable() {
  if (crcTable) return crcTable;
  crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[i] = c >>> 0;
  }
  return crcTable;
}

function crc32(bytes) {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Build an uncompressed (Store) PKZIP archive from `{ path, data: Uint8Array }[]`. */
function buildZip(entries) {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const data = entry.data;
    const crc = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // Store
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    localChunks.push(local, data);
    centralChunks.push(central);
    offset += local.length + data.length;
  }

  let centralSize = 0;
  for (const c of centralChunks) centralSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localChunks, ...centralChunks, eocd], { type: "application/zip" });
}

/** Build a multi-resolution ICO file from PNG-encoded icon entries. */
function buildIco(pngEntries) {
  const count = pngEntries.length;
  const headerSize = 6 + count * 16;
  let totalSize = headerSize;
  for (const item of pngEntries) totalSize += item.pngBytes.length;

  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type 1 = ICO
  view.setUint16(4, count, true);

  let dataOffset = headerSize;
  for (let i = 0; i < count; i++) {
    const { size, pngBytes } = pngEntries[i];
    const dirOffset = 6 + i * 16;
    out[dirOffset] = size >= 256 ? 0 : size;
    out[dirOffset + 1] = size >= 256 ? 0 : size;
    out[dirOffset + 2] = 0;
    out[dirOffset + 3] = 0;
    view.setUint16(dirOffset + 4, 1, true);
    view.setUint16(dirOffset + 6, 32, true);
    view.setUint32(dirOffset + 8, pngBytes.length, true);
    view.setUint32(dirOffset + 12, dataOffset, true);
    out.set(pngBytes, dataOffset);
    dataOffset += pngBytes.length;
  }
  return out;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
  }
  ctx.closePath();
}

function renderIconToCanvas(canvas, img, width, height, opts) {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);

  const minSide = Math.min(width, height);

  ctx.save();
  if (opts.cornerRadius > 0) {
    drawRoundedRectPath(ctx, 0, 0, width, height, (opts.cornerRadius / 100) * minSide);
    ctx.clip();
  }

  if (!opts.transparent) {
    ctx.fillStyle = opts.bgColor;
    ctx.fillRect(0, 0, width, height);
  }

  if (img) {
    const srcW = img.naturalWidth || 512;
    const srcH = img.naturalHeight || 512;
    const padPx = (opts.padding / 100) * minSide;
    const avail = Math.max(1, minSide - padPx * 2);
    const fitScale = Math.min(avail / srcW, avail / srcH) * (opts.scale / 100);
    const drawW = srcW * fitScale;
    const drawH = srcH * fitScale;
    const dx = (width - drawW) / 2 + (opts.offsetX / 100) * minSide;
    const dy = (height - drawH) / 2 + (opts.offsetY / 100) * minSide;

    let source = img;
    if (srcW > drawW * 2 && srcH > drawH * 2 && drawW >= 8 && drawH >= 8) {
      const stepW = Math.max(Math.round(drawW * 2), Math.floor(srcW / 2));
      const stepH = Math.max(Math.round(drawH * 2), Math.floor(srcH / 2));
      const off = document.createElement("canvas");
      off.width = stepW;
      off.height = stepH;
      const octx = off.getContext("2d");
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";
      octx.drawImage(img, 0, 0, stepW, stepH);
      source = off;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, dx, dy, drawW, drawH);
  }
  ctx.restore();
}

function canvasToPngBytes(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) return reject(new Error("Canvas export failed"));
      const buf = await blob.arrayBuffer();
      resolve(new Uint8Array(buf));
    }, "image/png");
  });
}

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeHex(raw) {
  const s = raw.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) {
    return `#${s.split("").map((c) => c + c).join("").toUpperCase()}`;
  }
  if (/^[0-9a-f]{6}$/i.test(s)) {
    return `#${s.toUpperCase()}`;
  }
  return null;
}

function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image file."));
    img.src = url;
  });
}

function buildAppleContentsJson() {
  return JSON.stringify(
    {
      images: [
        { filename: "Icon-20@2x.png", idiom: "iphone", scale: "2x", size: "20x20" },
        { filename: "Icon-20@3x.png", idiom: "iphone", scale: "3x", size: "20x20" },
        { filename: "Icon-29@2x.png", idiom: "iphone", scale: "2x", size: "29x29" },
        { filename: "Icon-29@3x.png", idiom: "iphone", scale: "3x", size: "29x29" },
        { filename: "Icon-40@2x.png", idiom: "iphone", scale: "2x", size: "40x40" },
        { filename: "Icon-40@3x.png", idiom: "iphone", scale: "3x", size: "40x40" },
        { filename: "Icon-60@2x.png", idiom: "iphone", scale: "2x", size: "60x60" },
        { filename: "Icon-60@3x.png", idiom: "iphone", scale: "3x", size: "60x60" },
        { filename: "Icon-20.png", idiom: "ipad", scale: "1x", size: "20x20" },
        { filename: "Icon-20@2x.png", idiom: "ipad", scale: "2x", size: "20x20" },
        { filename: "Icon-29.png", idiom: "ipad", scale: "1x", size: "29x29" },
        { filename: "Icon-29@2x.png", idiom: "ipad", scale: "2x", size: "29x29" },
        { filename: "Icon-40.png", idiom: "ipad", scale: "1x", size: "40x40" },
        { filename: "Icon-40@2x.png", idiom: "ipad", scale: "2x", size: "40x40" },
        { filename: "Icon-76.png", idiom: "ipad", scale: "1x", size: "76x76" },
        { filename: "Icon-76@2x.png", idiom: "ipad", scale: "2x", size: "76x76" },
        { filename: "Icon-83.5@2x.png", idiom: "ipad", scale: "2x", size: "83.5x83.5" },
        { filename: "Icon-1024.png", idiom: "ios-marketing", scale: "1x", size: "1024x1024" },
      ],
      info: { author: "xcode", version: 1 },
    },
    null,
    2
  );
}

function buildAndroidAdaptiveXml(bgHex) {
  return [
    `<?xml version="1.0" encoding="utf-8"?>`,
    `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">`,
    `    <background android:drawable="@color/ic_launcher_background"/>`,
    `    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>`,
    `</adaptive-icon>`,
    `<!-- Suggested res/values/colors.xml: <color name="ic_launcher_background">${bgHex}</color> -->`,
  ].join("\n");
}

export function renderIconGenerator({ tool, container, escapeHtml, copyToClipboard }) {
  const state = {
    img: null,
    fileName: "",
    sourceDims: null,
    scale: 100,
    padding: 10,
    offsetX: 0,
    offsetY: 0,
    transparent: true,
    bgColor: "#101418",
    cornerRadius: 0,
    appName: "Bytebox App",
    shortName: "Bytebox",
    themeColor: "#101418",
    platforms: {
      web: true,
      apple: true,
      macos: true,
      android: true,
      windows: true,
    },
    activeTab: "html",
    generatedFiles: [],
    lastZipBytes: null,
    isBusy: false,
    feedback: null,
  };

  function buildManifestJson() {
    const icons = state.platforms.web
      ? [
          { src: "/web/icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/web/icon-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "/web/maskable-icon-192x192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/web/maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ]
      : [];

    return JSON.stringify(
      {
        name: state.appName || "Bytebox App",
        short_name: state.shortName || state.appName || "Bytebox",
        start_url: "/",
        display: "standalone",
        theme_color: state.themeColor,
        background_color: state.transparent ? state.themeColor : state.bgColor,
        icons,
      },
      null,
      2
    );
  }

  function buildBrowserConfigXml() {
    const tileColor = state.transparent ? state.themeColor : state.bgColor;
    return [
      `<?xml version="1.0" encoding="utf-8"?>`,
      `<browserconfig>`,
      `  <msapplication>`,
      `    <tile>`,
      `      <square70x70logo src="/windows/mstile-70x70.png"/>`,
      `      <square150x150logo src="/windows/mstile-150x150.png"/>`,
      `      <wide310x150logo src="/windows/mstile-310x150.png"/>`,
      `      <square310x310logo src="/windows/mstile-310x310.png"/>`,
      `      <TileColor>${escapeHtml(tileColor)}</TileColor>`,
      `    </tile>`,
      `  </msapplication>`,
      `</browserconfig>`,
    ].join("\n");
  }

  function buildHtmlSnippet() {
    const lines = [];
    if (state.platforms.web) {
      lines.push(
        `<link rel="icon" href="/favicon.ico" sizes="any" />`,
        `<link rel="icon" type="image/png" sizes="96x96" href="/web/favicon-96x96.png" />`,
        `<link rel="icon" type="image/png" sizes="32x32" href="/web/favicon-32x32.png" />`,
        `<link rel="icon" type="image/png" sizes="16x16" href="/web/favicon-16x16.png" />`,
        `<link rel="manifest" href="/manifest.json" />`
      );
    }
    if (state.platforms.apple) {
      lines.push(
        `<link rel="apple-touch-icon" sizes="180x180" href="/apple/touch/apple-touch-icon.png" />`,
        `<link rel="apple-touch-icon" sizes="167x167" href="/apple/touch/apple-touch-icon-167x167.png" />`,
        `<link rel="apple-touch-icon" sizes="152x152" href="/apple/touch/apple-touch-icon-152x152.png" />`,
        `<link rel="apple-touch-icon" sizes="120x120" href="/apple/touch/apple-touch-icon-120x120.png" />`
      );
    }
    if (state.platforms.windows) {
      lines.push(
        `<meta name="msapplication-TileColor" content="${state.transparent ? state.themeColor : state.bgColor}" />`,
        `<meta name="msapplication-TileImage" content="/windows/mstile-144x144.png" />`,
        `<meta name="msapplication-config" content="/browserconfig.xml" />`
      );
    }
    lines.push(`<meta name="theme-color" content="${state.themeColor}" />`);
    return lines.join("\n");
  }

  function countPlannedFiles() {
    let count = 2; // head-snippet.html + README.txt
    for (const plat of PLATFORM_DEFS) {
      if (!state.platforms[plat.id]) continue;
      count += plat.files.length;
      if (plat.id === "web") count += 2; // favicon.ico + manifest.json
      if (plat.id === "apple") count += 1; // Contents.json
      if (plat.id === "android") count += 1; // ic_launcher.xml
      if (plat.id === "windows") count += 2; // app.ico + browserconfig.xml
    }
    return count;
  }

  async function handleFileLoad(file) {
    if (!file) return;
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
    const extOk = /\.(png|jpe?g|webp|svg)$/i.test(file.name);
    if (!allowed.includes(file.type) && !extOk) {
      state.feedback = { ok: false, message: "Unsupported format. Upload PNG, JPG, WebP, or SVG." };
      render();
      return;
    }

    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(url);
      state.img = img;
      state.fileName = file.name;
      state.sourceDims = {
        width: img.naturalWidth || 512,
        height: img.naturalHeight || 512,
      };
      state.generatedFiles = [];
      state.lastZipBytes = null;
      state.feedback = null;
      render();
    } catch (err) {
      state.feedback = { ok: false, message: err.message || "Failed to load image." };
      render();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function loadSampleSvg() {
    const blob = new Blob([SAMPLE_SVG], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImageFromUrl(url);
      state.img = img;
      state.fileName = "bytebox-sample.svg";
      state.sourceDims = { width: 256, height: 256 };
      state.generatedFiles = [];
      state.lastZipBytes = null;
      state.feedback = null;
      render();
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function updatePreviewsOnly() {
    const opts = {
      scale: state.scale,
      padding: state.padding,
      offsetX: state.offsetX,
      offsetY: state.offsetY,
      transparent: state.transparent,
      bgColor: state.bgColor,
      cornerRadius: state.cornerRadius,
    };

    const mainCanvas = container.querySelector("#ig-main-canvas");
    if (mainCanvas) renderIconToCanvas(mainCanvas, state.img, 160, 160, opts);

    for (const sz of PREVIEW_SIZES) {
      const c = container.querySelector(`#ig-prev-${sz}`);
      if (c) renderIconToCanvas(c, state.img, sz, sz, opts);
    }
  }

  async function generateAndDownloadZip() {
    if (!state.img || state.isBusy) return;
    const enabledCount = Object.values(state.platforms).filter(Boolean).length;
    if (enabledCount === 0) {
      state.feedback = { ok: false, message: "Select at least one target platform." };
      render();
      return;
    }

    state.isBusy = true;
    state.feedback = null;
    render();

    try {
      const encoder = new TextEncoder();
      const opts = {
        scale: state.scale,
        padding: state.padding,
        offsetX: state.offsetX,
        offsetY: state.offsetY,
        transparent: state.transparent,
        bgColor: state.bgColor,
        cornerRadius: state.cornerRadius,
      };

      const entries = [];
      const icoSources = [];
      const pngCache = new Map();
      const offscreen = document.createElement("canvas");

      async function getPng(w, h) {
        const key = `${w}x${h}`;
        if (pngCache.has(key)) return pngCache.get(key);
        renderIconToCanvas(offscreen, state.img, w, h, opts);
        const bytes = await canvasToPngBytes(offscreen);
        pngCache.set(key, bytes);
        return bytes;
      }

      for (const plat of PLATFORM_DEFS) {
        if (!state.platforms[plat.id]) continue;

        for (const spec of plat.files) {
          const pngBytes = await getPng(spec.w, spec.h);
          entries.push({ path: spec.path, data: pngBytes });
          if (spec.ico) {
            icoSources.push({ size: spec.w, pngBytes });
          }
        }

        if (plat.id === "web") {
          entries.push({ path: "favicon.ico", data: buildIco(icoSources) });
          entries.push({ path: "manifest.json", data: encoder.encode(buildManifestJson()) });
        } else if (plat.id === "apple") {
          entries.push({
            path: "apple/AppIcon.appiconset/Contents.json",
            data: encoder.encode(buildAppleContentsJson()),
          });
        } else if (plat.id === "android") {
          const bgHex = state.transparent ? state.themeColor : state.bgColor;
          entries.push({
            path: "android/res/mipmap-anydpi-v26/ic_launcher.xml",
            data: encoder.encode(buildAndroidAdaptiveXml(bgHex)),
          });
        } else if (plat.id === "windows") {
          const winIcoEntries = [];
          for (const sz of plat.winIcoSizes) {
            winIcoEntries.push({ size: sz, pngBytes: await getPng(sz, sz) });
          }
          entries.push({ path: "windows/app.ico", data: buildIco(winIcoEntries) });
          entries.push({
            path: "browserconfig.xml",
            data: encoder.encode(buildBrowserConfigXml()),
          });
        }
      }

      const snippet = buildHtmlSnippet();
      entries.push({ path: "head-snippet.html", data: encoder.encode(snippet + "\n") });
      entries.push({
        path: "README.txt",
        data: encoder.encode(
          [
            `Bytebox Icon Generator Package`,
            `Source: ${state.fileName}`,
            `Generated: ${new Date().toISOString()}`,
            ``,
            `Folders included:`,
            `- web/ & favicon.ico + manifest.json: Web favicons and PWA icons`,
            `- apple/AppIcon.appiconset/: Complete Xcode iOS/iPadOS asset catalog + Contents.json`,
            `- apple/touch/: Safari apple-touch-icon variants`,
            `- macos/AppIcon.iconset/: Standard macOS iconset (16x16 to 512x512@2x)`,
            `- android/res/: Legacy mipmap-* + adaptive ic_launcher_foreground + playstore-icon.png`,
            `- windows/: Multi-res app.ico, MSIX/UWP scale logos, mstile-* + browserconfig.xml`,
          ].join("\n") + "\n"
        ),
      });

      const zipBlob = buildZip(entries);
      state.generatedFiles = entries.map((e) => ({ path: e.path, bytes: e.data.length }));
      state.lastZipBytes = zipBlob.size;

      const base = (state.fileName || "icons").replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-");
      const dlUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${base || "icons"}-bundle.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);

      state.feedback = {
        ok: true,
        message: `Generated ${entries.length} files (${formatBytes(zipBlob.size)}) and started ZIP download.`,
      };
    } catch (err) {
      state.feedback = { ok: false, message: err.message || "Failed to generate icon package." };
    } finally {
      state.isBusy = false;
      render();
    }
  }

  function render() {
    const enabledPlatforms = Object.values(state.platforms).filter(Boolean).length;
    const plannedCount = countPlannedFiles();
    const statusBadge = state.img
      ? `<span class="status status-operational"><span class="status-dot"></span><span>Client-side Ready</span></span>`
      : `<span class="status status-info"><span class="status-dot"></span><span>Awaiting Image</span></span>`;

    const tabContent =
      state.activeTab === "html"
        ? `<pre class="code-output" id="ig-snippet-out">${escapeHtml(buildHtmlSnippet())}</pre>`
        : state.activeTab === "manifest"
          ? `<pre class="code-output" id="ig-snippet-out">${escapeHtml(buildManifestJson())}</pre>`
          : state.generatedFiles.length
            ? `<div class="file-list">
                ${state.generatedFiles
                  .map(
                    (f) => `
                  <div class="file-row">
                    <div class="file-row-info">
                      <span class="file-row-name"><code>${escapeHtml(f.path)}</code></span>
                    </div>
                    <span class="file-row-meta">${formatBytes(f.bytes)}</span>
                  </div>`
                  )
                  .join("")}
              </div>`
            : `<div class="empty-state">Click <strong>Download ZIP Package</strong> to generate and inspect all ${plannedCount} files.</div>`;

    container.innerHTML = `
      <div class="workspace-header">
        <div class="stack-xs">
          <div class="breadcrumb">
            <span>${escapeHtml(tool.category || "Design")}</span>
            <span>/</span>
            <span class="breadcrumb-current">${escapeHtml(tool.title || tool.name)}</span>
          </div>
          <h1 class="page-heading">${escapeHtml(tool.title || tool.name)}</h1>
          <p class="card-description">${escapeHtml(tool.description)}</p>
        </div>
        <div class="workspace-meta">
          <span class="runtime-tag">client</span>
          ${statusBadge}
        </div>
      </div>

      <div class="metrics-strip">
        <div class="metric-cell">
          <span class="metric-label">Source image</span>
          <span class="metric-value">${state.sourceDims ? `${state.sourceDims.width} × ${state.sourceDims.height}` : "—"}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">Platforms</span>
          <span class="metric-value">${enabledPlatforms} / ${PLATFORM_DEFS.length}</span>
        </div>
        <div class="metric-cell">
          <span class="metric-label">ZIP package</span>
          <span class="metric-value ${state.lastZipBytes ? "is-success" : ""}">${state.lastZipBytes ? `${state.generatedFiles.length} files (${formatBytes(state.lastZipBytes)})` : `${plannedCount} files`}</span>
        </div>
      </div>

      <div class="workspace-grid">
        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Source &amp; Styling</h2>
            <div class="toolbar-group">
              <button type="button" class="btn btn-sm btn-secondary" id="ig-sample-btn">Load Sample</button>
              <button type="button" class="btn btn-sm btn-ghost" id="ig-reset-btn">Reset</button>
            </div>
          </div>

          <div class="dropzone" id="ig-dropzone">
            <input type="file" id="ig-file-input" class="dropzone-input" accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" />
            <div class="stack-xs">
              <span class="card-title">${state.fileName ? escapeHtml(state.fileName) : "Drop PNG, JPG, WebP, or SVG here"}</span>
              <span class="field-hint">Processed 100% locally in your browser — nothing is uploaded.</span>
            </div>
          </div>

          <div class="ig-sliders-grid">
            <label class="field">
              <div class="ig-slider-head">
                <span class="field-label">Scale</span>
                <span class="field-hint" id="ig-scale-val">${state.scale}%</span>
              </div>
              <input type="range" id="ig-scale" min="50" max="130" value="${state.scale}" class="ig-range" />
            </label>

            <label class="field">
              <div class="ig-slider-head">
                <span class="field-label">Padding</span>
                <span class="field-hint" id="ig-padding-val">${state.padding}%</span>
              </div>
              <input type="range" id="ig-padding" min="0" max="35" value="${state.padding}" class="ig-range" />
            </label>

            <label class="field">
              <div class="ig-slider-head">
                <span class="field-label">Corner radius</span>
                <span class="field-hint" id="ig-radius-val">${state.cornerRadius}%</span>
              </div>
              <input type="range" id="ig-radius" min="0" max="50" value="${state.cornerRadius}" class="ig-range" />
            </label>

            <label class="field">
              <div class="ig-slider-head">
                <span class="field-label">Position X / Y</span>
                <button type="button" class="btn btn-sm btn-ghost" id="ig-center-btn" style="padding:2px 8px;height:auto;">Center</button>
              </div>
              <div class="ig-xy-row">
                <input type="range" id="ig-offset-x" min="-25" max="25" value="${state.offsetX}" class="ig-range" aria-label="Horizontal offset" />
                <input type="range" id="ig-offset-y" min="-25" max="25" value="${state.offsetY}" class="ig-range" aria-label="Vertical offset" />
              </div>
            </label>
          </div>

          <div class="stack-sm">
            <label class="toggle-row">
              <div>
                <div class="field-label">Transparent background</div>
                <div class="field-hint">Disable to fill a solid background color behind your icon.</div>
              </div>
              <input type="checkbox" id="ig-transparent" class="toggle-input" ${state.transparent ? "checked" : ""} />
            </label>

            ${
              state.transparent
                ? ""
                : `<div class="field">
                    <span class="field-label">Background Color</span>
                    <div class="color-picker-row">
                      <input type="color" id="ig-bg-picker" class="color-swatch-input" value="${escapeHtml(state.bgColor)}" />
                      <input type="text" id="ig-bg-hex" class="input input-mono" value="${escapeHtml(state.bgColor)}" maxlength="7" />
                    </div>
                  </div>`
            }
          </div>

          <div class="field">
            <span class="field-label">Target Platforms</span>
            <div class="ig-platform-grid">
              ${PLATFORM_DEFS.map(
                (p) => `
                <label class="ig-platform-chip ${state.platforms[p.id] ? "is-active" : ""}">
                  <input type="checkbox" data-ig-plat="${p.id}" ${state.platforms[p.id] ? "checked" : ""} />
                  <span>${escapeHtml(p.label)}</span>
                </label>`
              ).join("")}
            </div>
          </div>

          <div class="ig-meta-grid">
            <label class="field">
              <span class="field-label">App Name</span>
              <input type="text" id="ig-app-name" class="input" value="${escapeHtml(state.appName)}" />
            </label>
            <label class="field">
              <span class="field-label">Short Name</span>
              <input type="text" id="ig-short-name" class="input" value="${escapeHtml(state.shortName)}" />
            </label>
            <label class="field">
              <span class="field-label">Theme Color</span>
              <div class="color-picker-row">
                <input type="color" id="ig-theme-picker" class="color-swatch-input" value="${escapeHtml(state.themeColor)}" />
                <input type="text" id="ig-theme-hex" class="input input-mono" value="${escapeHtml(state.themeColor)}" maxlength="7" />
              </div>
            </label>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <h2 class="card-title">Live Preview &amp; Export</h2>
            <button type="button" class="btn btn-sm btn-primary" id="ig-download-btn" ${!state.img || state.isBusy ? "disabled" : ""}>
              ${state.isBusy ? "Generating..." : "Download ZIP Package"}
            </button>
          </div>

          <div class="ig-preview-stage">
            <div class="ig-checker-box">
              <canvas id="ig-main-canvas" width="160" height="160"></canvas>
            </div>
            <div class="ig-sizes-strip">
              ${PREVIEW_SIZES.map(
                (sz) => `
                <div class="ig-size-item">
                  <div class="ig-checker-mini">
                    <canvas id="ig-prev-${sz}" width="${sz}" height="${sz}" style="width:${Math.min(sz, 56)}px;height:${Math.min(sz, 56)}px;"></canvas>
                  </div>
                  <span class="field-hint">${sz}px</span>
                </div>`
              ).join("")}
            </div>
          </div>

          ${
            state.feedback
              ? `<div class="feedback-box ${state.feedback.ok ? "is-success" : "is-error"}">${escapeHtml(state.feedback.message)}</div>`
              : ""
          }

          <div class="toolbar">
            <div class="segmented" role="tablist">
              <button type="button" class="segmented-btn ${state.activeTab === "html" ? "is-active" : ""}" data-ig-tab="html">HTML &lt;head&gt;</button>
              <button type="button" class="segmented-btn ${state.activeTab === "manifest" ? "is-active" : ""}" data-ig-tab="manifest">manifest.json</button>
              <button type="button" class="segmented-btn ${state.activeTab === "files" ? "is-active" : ""}" data-ig-tab="files">Files (${state.generatedFiles.length || plannedCount})</button>
            </div>
            ${
              state.activeTab !== "files"
                ? `<button type="button" class="btn btn-sm btn-secondary" id="ig-copy-btn">Copy</button>`
                : ""
            }
          </div>

          ${tabContent}
        </section>
      </div>
    `;

    bindEvents();
    updatePreviewsOnly();
  }

  function bindEvents() {
    const fileInput = container.querySelector("#ig-file-input");
    const dropzone = container.querySelector("#ig-dropzone");
    fileInput?.addEventListener("change", (e) => {
      if (e.target.files?.[0]) handleFileLoad(e.target.files[0]);
    });
    dropzone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      if (e.dataTransfer?.files?.[0]) handleFileLoad(e.dataTransfer.files[0]);
    });

    container.querySelector("#ig-sample-btn")?.addEventListener("click", loadSampleSvg);
    container.querySelector("#ig-reset-btn")?.addEventListener("click", () => {
      state.scale = 100;
      state.padding = 10;
      state.offsetX = 0;
      state.offsetY = 0;
      state.transparent = true;
      state.bgColor = "#101418";
      state.cornerRadius = 0;
      render();
    });
    container.querySelector("#ig-center-btn")?.addEventListener("click", () => {
      state.offsetX = 0;
      state.offsetY = 0;
      render();
    });

    const wireRange = (id, key, valId) => {
      container.querySelector(id)?.addEventListener("input", (e) => {
        state[key] = Number(e.target.value);
        if (valId) {
          const el = container.querySelector(valId);
          if (el) el.textContent = `${state[key]}%`;
        }
        updatePreviewsOnly();
      });
    };
    wireRange("#ig-scale", "scale", "#ig-scale-val");
    wireRange("#ig-padding", "padding", "#ig-padding-val");
    wireRange("#ig-radius", "cornerRadius", "#ig-radius-val");
    wireRange("#ig-offset-x", "offsetX");
    wireRange("#ig-offset-y", "offsetY");

    container.querySelector("#ig-transparent")?.addEventListener("change", (e) => {
      state.transparent = e.target.checked;
      render();
    });

    container.querySelector("#ig-bg-picker")?.addEventListener("input", (e) => {
      state.bgColor = e.target.value.toUpperCase();
      const hexInput = container.querySelector("#ig-bg-hex");
      if (hexInput) hexInput.value = state.bgColor;
      updatePreviewsOnly();
    });
    container.querySelector("#ig-bg-hex")?.addEventListener("input", (e) => {
      const norm = normalizeHex(e.target.value);
      if (norm) {
        state.bgColor = norm;
        const picker = container.querySelector("#ig-bg-picker");
        if (picker) picker.value = norm;
        updatePreviewsOnly();
      }
    });

    container.querySelector("#ig-theme-picker")?.addEventListener("input", (e) => {
      state.themeColor = e.target.value.toUpperCase();
      const hexInput = container.querySelector("#ig-theme-hex");
      if (hexInput) hexInput.value = state.themeColor;
    });
    container.querySelector("#ig-theme-hex")?.addEventListener("input", (e) => {
      const norm = normalizeHex(e.target.value);
      if (norm) {
        state.themeColor = norm;
        const picker = container.querySelector("#ig-theme-picker");
        if (picker) picker.value = norm;
      }
    });

    container.querySelector("#ig-app-name")?.addEventListener("input", (e) => {
      state.appName = e.target.value;
    });
    container.querySelector("#ig-short-name")?.addEventListener("input", (e) => {
      state.shortName = e.target.value;
    });

    container.querySelectorAll("[data-ig-plat]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        const id = e.target.getAttribute("data-ig-plat");
        state.platforms[id] = e.target.checked;
        render();
      });
    });

    container.querySelectorAll("[data-ig-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.getAttribute("data-ig-tab");
        render();
      });
    });

    container.querySelector("#ig-copy-btn")?.addEventListener("click", async () => {
      const text = state.activeTab === "html" ? buildHtmlSnippet() : buildManifestJson();
      await copyToClipboard(text, container.querySelector("#ig-copy-btn"));
    });

    container.querySelector("#ig-download-btn")?.addEventListener("click", generateAndDownloadZip);
  }

  loadSampleSvg();
}
