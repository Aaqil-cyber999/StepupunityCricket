import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";

const outDir = resolve(process.cwd(), "apps/web/public/icons");
mkdirSync(outDir, { recursive: true });

const iconSvg = (paddingRatio = 0) => {
  const pad = Math.round(512 * paddingRatio);
  const inner = 512 - pad * 2;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f172a"/>
      <stop offset="0.55" stop-color="#052e16"/>
      <stop offset="1" stop-color="#14532d"/>
    </linearGradient>
    <linearGradient id="ball" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f87171"/>
      <stop offset="1" stop-color="#b91c1c"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.3" cy="0.2" r="0.9">
      <stop offset="0" stop-color="#22c55e" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#22c55e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <rect width="512" height="512" rx="112" fill="url(#glow)"/>
  <g transform="translate(${pad} ${pad}) scale(${inner / 512})">
    <circle cx="256" cy="286" r="150" fill="none" stroke="#22c55e" stroke-width="10" opacity="0.35"/>
    <path d="M256 92c-44 0-80 34-80 76 0 30 17 56 43 69v45c0 12 9 21 21 21h32c12 0 21-9 21-21v-45c26-13 43-39 43-69 0-42-36-76-80-76zm0 42c21 0 38 16 38 34s-17 34-38 34-38-16-38-34 17-34 38-34z" fill="#f8fafc"/>
    <circle cx="346" cy="350" r="52" fill="url(#ball)"/>
    <path d="M312 316c22 18 46 50 62 70" fill="none" stroke="#fecaca" stroke-width="5" stroke-dasharray="7 7" stroke-linecap="round"/>
    <path d="M147 366h218" stroke="#22c55e" stroke-width="12" stroke-linecap="round"/>
    <text x="256" y="458" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="52" font-weight="800" fill="#f8fafc" letter-spacing="4">SU X PW</text>
  </g>
</svg>`;
};

const targets = [
  { name: "icon-192.png", size: 192, padding: 0 },
  { name: "icon-512.png", size: 512, padding: 0 },
  { name: "icon-maskable-512.png", size: 512, padding: 0.12 },
  { name: "apple-touch-icon.png", size: 180, padding: 0 },
];

for (const target of targets) {
  await sharp(Buffer.from(iconSvg(target.padding)))
    .resize(target.size, target.size)
    .png()
    .toFile(resolve(outDir, target.name));
  console.log(`generated apps/web/public/icons/${target.name}`);
}

await sharp(Buffer.from(iconSvg(0))).resize(64, 64).png().toFile(resolve(outDir, "favicon-64.png"));
console.log("generated apps/web/public/icons/favicon-64.png");
