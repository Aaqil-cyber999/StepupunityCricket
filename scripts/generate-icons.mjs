import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";

const logoPath = resolve(
  process.cwd(),
  "apps/web/src/assets/brand/step-up-unity-logo.png",
);
const outDir = resolve(process.cwd(), "apps/web/public/icons");
mkdirSync(outDir, { recursive: true });

const trimmedLogo = await sharp(logoPath)
  .flatten({ background: "#ffffff" })
  .trim({ threshold: 20 })
  .png()
  .toBuffer();

async function renderSquareIcon(size, paddingRatio, outFile) {
  const pad = Math.round(size * paddingRatio);
  const inner = Math.max(1, size - pad * 2);
  const resized = await sharp(trimmedLogo)
    .resize(inner, inner, {
      fit: "contain",
      background: "#ffffff",
      kernel: sharp.kernel.lanczos3,
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: "#ffffff",
    },
  })
    .composite([{ input: resized, gravity: "center" }])
    .png()
    .toFile(outFile);
}

const targets = [
  { name: "stepup-icon-192.png", size: 192, padding: 0.07 },
  { name: "stepup-icon-512.png", size: 512, padding: 0.07 },
  { name: "stepup-icon-maskable-512.png", size: 512, padding: 0.15 },
  { name: "stepup-apple-touch-icon.png", size: 180, padding: 0.07 },
  { name: "stepup-favicon-64.png", size: 64, padding: 0.04 },
];

for (const target of targets) {
  await renderSquareIcon(
    target.size,
    target.padding,
    resolve(outDir, target.name),
  );
  console.log(`generated apps/web/public/icons/${target.name}`);
}
