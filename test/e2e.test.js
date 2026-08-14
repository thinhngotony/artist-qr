const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const sharp = require('sharp');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');
const { generate } = require('../src/generator');

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(__dirname, '..');
const fixtureRoot = path.join(repoRoot, 'fixtures');

async function makeFixture(name, color) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), `artist-qr-${name}-`));
  const background = path.join(directory, 'background.png');
  const logo = path.join(directory, 'logo.png');
  await sharp({
    create: { width: 1254, height: 1254, channels: 4, background: color },
  }).png().toFile(background);
  await sharp({
    create: { width: 354, height: 237, channels: 4, background: { r: 38, g: 56, b: 143, alpha: 1 } },
  }).png().toFile(logo);
  return { directory, background, logo };
}

async function decode(file) {
  const png = PNG.sync.read(await fs.readFile(file));
  const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: 'attemptBoth' });
  return result?.data ?? null;
}

describe('artist-qr end to end', () => {
  it('generates all outputs and validates HTTPS QR payload', async () => {
    const fixture = await makeFixture('library', { r: 240, g: 235, b: 220, alpha: 1 });
    const output = path.join(fixture.directory, 'output');
    const result = await generate({
      link: 'https://goodday.biz/',
      background: fixture.background,
      logo: fixture.logo,
      output,
      tagline: 'EMPOWERING EXCELLENCE & BUILDING TRUST',
    });
    for (const file of Object.values(result.files)) {
      await fs.access(file);
    }
    assert.equal(await decode(result.files.finalMasterPng), 'https://goodday.biz/');
    assert.equal(await decode(result.files.finalSourcePng), 'https://goodday.biz/');
    const base = await fs.readFile(result.files.logoSafeBaseSvg, 'utf8');
    assert.match(base, /width="11" height="11"/);
    const svg = await fs.readFile(result.files.finalSvg, 'utf8');
    assert.match(svg, /GOODDAY/);
    assert.match(svg, /EMPOWERING EXCELLENCE &amp; BUILDING TRUST/);
    assert.match(svg, /https:\/\/goodday\.biz\//);
  });

  it('runs through the CLI with user-provided paths', async () => {
    const fixture = await makeFixture('cli', { r: 220, g: 230, b: 220, alpha: 1 });
    const output = path.join(fixture.directory, 'cli-output');
    const { stdout } = await execFileAsync(process.execPath, [
      path.join(repoRoot, 'src/cli.js'),
      '--link', 'https://gocviet.com.vn/',
      '--background', fixture.background,
      '--logo', fixture.logo,
      '--output', output,
      '--brand-name', 'GOC VIET',
      '--tagline', 'EMPOWERING EXCELLENCE & BUILDING TRUST',
    ]);
    assert.match(stdout, /Generated and validated https:\/\/gocviet\.com\.vn\//);
    assert.equal(await decode(path.join(output, 'qr_premium-1254.png')), 'https://gocviet.com.vn/');
  });
});

void fixtureRoot;
