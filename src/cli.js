#!/usr/bin/env node

const { generate } = require('./generator');

function usage() {
  return `artist-qr

Generate a premium branded QR code from a link, background, and logo.

Usage:
  artist-qr --link <url> --background <image> --logo <image> [--output <directory>] [--brand-name <name>] [--tagline <text>]

Options:
  --link <url>              URL encoded in the QR code (required)
  --background <path>       Background PNG/JPG path (required)
  --logo <path>             Logo PNG/JPG path (required)
  --output <directory>      Output directory (default: ./artist-qr-output)
  --brand-name <name>       Badge title (default: derived from link)
  --tagline <text>         Optional small badge text
  --center-gap <modules>   Reserved center gap, 7-11 modules (default: 11)
  --source-size <pixels>    Native output size (default: 1254)
  --master-size <pixels>    High-resolution output size (default: 2508)
  --help                    Show this help
`;
}

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') {
      options.help = true;
      continue;
    }
    if (!argument.startsWith('--')) {
      throw new Error(`Unexpected argument: ${argument}`);
    }
    const name = argument.slice(2);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for --${name}`);
    }
    options[name] = value;
    index += 1;
  }
  return options;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(usage());
    return;
  }
  const result = await generate({
    link: args.link,
    background: args.background,
    logo: args.logo,
    output: args.output,
    brandName: args['brand-name'],
    tagline: args.tagline,
    centerGapModules: args['center-gap'] ? Number(args['center-gap']) : undefined,
    sourceSize: args['source-size'] ? Number(args['source-size']) : undefined,
    masterSize: args['master-size'] ? Number(args['master-size']) : undefined,
  });
  process.stdout.write(`Generated and validated ${result.config.link}\n`);
  for (const file of Object.values(result.files)) {
    process.stdout.write(`${file}\n`);
  }
}

main().catch((error) => {
  process.stderr.write(`artist-qr: ${error.message}\n\n${usage()}`);
  process.exitCode = 1;
});
