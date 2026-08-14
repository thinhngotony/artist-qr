const fs = require('node:fs/promises');
const path = require('node:path');
const QRCode = require('qrcode');
const sharp = require('sharp');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');

const DEFAULTS = Object.freeze({
  errorCorrectionLevel: 'H',
  quietZoneModules: 4,
  centerGapModules: 11,
  sourceSize: 1254,
  masterSize: 2508,
});

function assertNonEmpty(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} is required`);
  }
}

function assertFilePath(value, name) {
  assertNonEmpty(value, name);
}

function assertUrl(link) {
  assertNonEmpty(link, 'link');
  let parsed;
  try {
    parsed = new URL(link);
  } catch {
    throw new Error('link must be a valid URL');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('link must use http or https');
  }
}

function getSvgContent(svg) {
  return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

function getModuleCount(svg) {
  const match = svg.match(/viewBox="0 0 (\d+) \1"/);
  if (!match) {
    throw new Error('Unable to determine QR module count');
  }
  return Number(match[1]);
}

function buildLogoSafeBase(standardSvg, centerGapModules) {
  const matrix = getSvgContent(standardSvg);
  const pathTag = matrix.match(/<path stroke="[^"]+"[^>]*>/)?.[0];
  if (!pathTag) {
    throw new Error('Unable to extract QR matrix from generated SVG');
  }
  const moduleCount = getModuleCount(standardSvg);
  const start = (moduleCount - centerGapModules) / 2;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${moduleCount} ${moduleCount}" shape-rendering="crispEdges">
  <rect width="${moduleCount}" height="${moduleCount}" fill="#fffdf8"/>
  <g>${pathTag}</g>
  <rect x="${start}" y="${start}" width="${centerGapModules}" height="${centerGapModules}" fill="#fffdf8"/>
</svg>
`;
}

function escapeXml(value) {
  return value.replace(/[<>&'\"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;',
  })[character]);
}

function deriveBrandName(link) {
  const hostname = new URL(link).hostname.replace(/^www\./i, '');
  const firstLabel = hostname.split('.')[0].replace(/[-_]+/g, ' ').trim();
  return firstLabel.toUpperCase();
}

function getMimeType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
  }[extension] ?? 'application/octet-stream';
}

function buildFinalSvg({ link, brandName, tagline, backgroundBase64, backgroundMime, logoBase64, logoMime, logoSafeBase, options }) {
  const { sourceSize, masterSize, centerGapModules } = options;
  const moduleCount = getModuleCount(logoSafeBase);
  const qrPanel = Math.round(sourceSize * 0.4912);
  const qrPanelX = Math.round((sourceSize - qrPanel) / 2);
  const qrPanelY = Math.round(sourceSize * 0.22);
  const qrSize = qrPanel - 24;
  const qrX = qrPanelX + 12;
  const qrY = qrPanelY + 12;
  const gapPixels = qrSize * centerGapModules / moduleCount;
  const logoWidth = Math.max(28, Math.floor(Math.min(166, gapPixels - 12)));
  const logoHeight = Math.max(24, Math.floor(logoWidth * 0.6));
  const logoX = Math.round(sourceSize / 2 - logoWidth / 2);
  const logoY = Math.round(sourceSize / 2 - logoHeight / 2);
  const taglineMarkup = tagline
    ? `<text x="${sourceSize / 2}" y="1004" font-size="7.5" letter-spacing="1.3" textLength="220" lengthAdjust="spacingAndGlyphs" fill="#26388f">${escapeXml(tagline)}</text>`
    : '';
  const titleSize = brandName.length > 17 ? 12 : 17;
  const titleY = tagline ? 988 : 996;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${masterSize}" height="${masterSize}" viewBox="0 0 ${sourceSize} ${sourceSize}" role="img" aria-labelledby="title desc">
  <title id="title">${escapeXml(brandName)} branded QR code</title>
  <desc id="desc">A QR code linking to ${escapeXml(link)} with a generated center gap for the brand logo.</desc>
  <defs>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="7"/>
      <feOffset dy="9"/>
      <feComponentTransfer><feFuncA type="linear" slope=".28"/></feComponentTransfer>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <image x="0" y="0" width="${sourceSize}" height="${sourceSize}" preserveAspectRatio="none" href="data:${backgroundMime};base64,${backgroundBase64}" xlink:href="data:${backgroundMime};base64,${backgroundBase64}"/>
  <g filter="url(#shadow)">
    <rect x="${qrPanelX}" y="${qrPanelY}" width="${qrPanel}" height="${qrPanel}" rx="7" fill="#fffdf8"/>
    <svg x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" viewBox="0 0 ${moduleCount} ${moduleCount}" shape-rendering="crispEdges">${getSvgContent(logoSafeBase)}</svg>
    <image x="${logoX}" y="${logoY}" width="${logoWidth}" height="${logoHeight}" preserveAspectRatio="xMidYMid meet" href="data:${logoMime};base64,${logoBase64}" xlink:href="data:${logoMime};base64,${logoBase64}"/>
  </g>
  <g font-family="Arial, Helvetica, sans-serif" text-anchor="middle">
    <rect x="${Math.round(sourceSize / 2 - 125)}" y="967" width="250" height="50" rx="25" fill="#fffdf8" opacity=".94"/>
    <text x="${sourceSize / 2}" y="${titleY}" font-size="${titleSize}" letter-spacing="3.5" textLength="180" lengthAdjust="spacingAndGlyphs" font-weight="700" fill="#26388f">${escapeXml(brandName)}</text>
    ${taglineMarkup}
  </g>
</svg>
`;
}

function decodePngBuffer(buffer) {
  const png = PNG.sync.read(buffer);
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, {
    inversionAttempts: 'attemptBoth',
  });
  return decoded?.data ?? null;
}

async function decodePng(filePath) {
  return decodePngBuffer(await fs.readFile(filePath));
}

async function decodeSvg(svg) {
  return decodePngBuffer(await sharp(Buffer.from(svg)).png().toBuffer());
}

async function generate(options = {}) {
  const config = {
    ...DEFAULTS,
    tagline: '',
    ...Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)),
  };
  assertUrl(config.link);
  assertFilePath(config.background, 'background');
  assertFilePath(config.logo, 'logo');
  config.background = path.resolve(config.background);
  config.logo = path.resolve(config.logo);
  config.output = path.resolve(config.output ?? 'artist-qr-output');
  config.brandName = config.brandName?.trim() || deriveBrandName(config.link);
  const explicitCenterGap = options.centerGapModules !== undefined;
  if (!Number.isInteger(config.centerGapModules) || config.centerGapModules < 7 || config.centerGapModules > 11) {
    throw new Error('centerGapModules must be an integer from 7 through 11');
  }
  if (!Number.isInteger(config.sourceSize) || config.sourceSize < 600) {
    throw new Error('sourceSize must be an integer of at least 600');
  }
  if (!Number.isInteger(config.masterSize) || config.masterSize < config.sourceSize) {
    throw new Error('masterSize must be an integer at least sourceSize');
  }

  await fs.mkdir(config.output, { recursive: true });
  const standardSvg = await QRCode.toString(config.link, {
    type: 'svg',
    errorCorrectionLevel: config.errorCorrectionLevel,
    margin: config.quietZoneModules,
    color: { dark: '#111111', light: '#fffdf8' },
    scale: 40,
  });
  const moduleCount = getModuleCount(standardSvg);
  const [background, logo] = await Promise.all([
    fs.readFile(config.background),
    fs.readFile(config.logo),
  ]);
  const candidates = explicitCenterGap
    ? [config.centerGapModules]
    : [11, 10, 9, 8, 7];
  let selected;
  for (const centerGapModules of candidates) {
    const candidateOptions = { ...config, centerGapModules };
    const logoSafeBase = buildLogoSafeBase(standardSvg, centerGapModules);
    const finalSvg = buildFinalSvg({
      link: config.link,
      brandName: config.brandName,
      tagline: config.tagline,
      backgroundBase64: background.toString('base64'),
      backgroundMime: getMimeType(config.background),
      logoBase64: logo.toString('base64'),
      logoMime: getMimeType(config.logo),
      logoSafeBase,
      options: candidateOptions,
    });
    const masterBuffer = await sharp(Buffer.from(finalSvg)).png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10 }).toBuffer();
    const sourceBuffer = await sharp(masterBuffer).resize(config.sourceSize, config.sourceSize, { kernel: sharp.kernel.lanczos3 }).png({ compressionLevel: 9, adaptiveFiltering: true, effort: 10 }).toBuffer();
    const decoded = {
      base: await decodeSvg(logoSafeBase),
      master: decodePngBuffer(masterBuffer),
      source: decodePngBuffer(sourceBuffer),
    };
    if (Object.values(decoded).every((value) => value === config.link)) {
      selected = { centerGapModules, logoSafeBase, finalSvg, masterBuffer, sourceBuffer, decoded };
      break;
    }
  }
  if (!selected) {
    throw new Error(`Unable to produce a scan-safe logo gap for QR version ${moduleCount}; try a shorter link or set --center-gap lower`);
  }

  const files = {
    baseSvg: path.join(config.output, 'qr_base.svg'),
    logoSafeBaseSvg: path.join(config.output, 'qr_logo-safe-base.svg'),
    finalSvg: path.join(config.output, 'qr_premium.svg'),
    finalMasterPng: path.join(config.output, `qr_premium-${config.masterSize}.png`),
    finalSourcePng: path.join(config.output, `qr_premium-${config.sourceSize}.png`),
  };
  await Promise.all([
    fs.writeFile(files.baseSvg, standardSvg),
    fs.writeFile(files.logoSafeBaseSvg, selected.logoSafeBase),
    fs.writeFile(files.finalSvg, selected.finalSvg),
    fs.writeFile(files.finalMasterPng, selected.masterBuffer),
    fs.writeFile(files.finalSourcePng, selected.sourceBuffer),
  ]);
  config.centerGapModules = selected.centerGapModules;
  return { files, decoded: selected.decoded, config };
}

module.exports = {
  DEFAULTS,
  buildLogoSafeBase,
  deriveBrandName,
  generate,
};
