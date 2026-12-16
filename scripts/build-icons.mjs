// Renders assets/icon.svg into the PNG sizes Chrome expects.
// Usage: npm run icons
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'assets', 'icon.svg');
const outDir = path.join(root, 'extension', 'icons');
const sizes = [16, 32, 48, 128];

const svg = await readFile(source);
await mkdir(outDir, { recursive: true });

for (const size of sizes) {
  const file = path.join(outDir, `icon${size}.png`);
  await sharp(svg, { density: Math.max(72, (72 * size * 4) / 128) })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(file);
  console.log(`wrote ${path.relative(root, file)}`);
}
