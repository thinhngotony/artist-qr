# artist-qr

Generate premium branded QR codes from three inputs:

1. A link
2. A background image
3. A logo image

The generator creates a standard high-error-correction QR first, derives a separate logo-safe base with an explicit centered gap, places the logo in that gap, embeds the background in an SVG master, renders lossless PNGs, and validates the encoded link before completing.

## Requirements

- Node.js 20 or newer
- PNG/JPG background and logo files

## Install

```bash
npm install
```

## Generate

```bash
npx artist-qr \
  --link "https://example.com/" \
  --background "/absolute/path/background.png" \
  --logo "/absolute/path/logo.png" \
  --tagline "YOUR SHORT BRAND MESSAGE"
```

The only required inputs are `--link`, `--background`, and `--logo`. By default, output is written to `./artist-qr-output`. Add `--output` to choose another directory.

The command writes:

- `qr_base.svg` — untouched standard H-level QR base.
- `qr_logo-safe-base.svg` — generated QR base with an explicit centered logo gap.
- `qr_premium.svg` — vector composition with embedded background and logo.
- `qr_premium-2508.png` — high-resolution lossless master.
- `qr_premium-1254.png` — native-size lossless output.

The process exits non-zero if the logo-safe base or either rendered PNG does not decode to the requested link.

## Options

| Option | Required | Default |
| --- | --- | --- |
| `--link` | Yes | — |
| `--background` | Yes | — |
| `--logo` | Yes | — |
| `--tagline` | No | Empty |
| `--output` | No | `./artist-qr-output` |
| `--brand-name` | No | Derived from link hostname |
| `--center-gap` | No | Auto-selects 11 through 7 modules |
| `--source-size` | No | `1254` px |
| `--master-size` | No | `2508` px |

`--center-gap` accepts 7 through 11 modules. When omitted, the generator tries 11, 10, 9, 8, and 7 modules and selects the largest gap that passes local decoding at both PNG sizes. Use `--brand-name` when the URL hostname is not the desired display name.

## Library API

```js
const { generate } = require('artist-qr');

await generate({
  link: 'https://example.com/',
  background: '/absolute/path/background.png',
  logo: '/absolute/path/logo.png',
  brandName: 'EXAMPLE',
  tagline: 'YOUR SHORT BRAND MESSAGE',
  output: '/absolute/path/output',
});
```

## Test

```bash
npm test
```

Tests run the library and CLI end to end, generate temporary input assets, verify all output files, verify the centered gap, and decode the final QR payloads for both HTTPS example links.

## Design and safety notes

- QR error correction is fixed to H.
- The four-module quiet zone and finder patterns remain clean.
- Background photography is isolated outside an opaque QR panel.
- QR modules are rendered with crisp edges.
- Logo artwork is embedded without stretching through `preserveAspectRatio="xMidYMid meet"`.
- PNG outputs use lossless compression.
- The output is validated locally, but production use should also include a physical-device scan test at the intended print/display size.

## License

MIT
