import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 360, height: 900 } });
await page.goto("http://localhost:5199/players", { waitUntil: "networkidle" });
await page.waitForTimeout(400);

const offenders = await page.evaluate(() => {
  const vw = window.innerWidth;
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > vw + 0.5 || r.left < -0.5) {
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && String(el.className)).slice(0, 140),
        text: (el.textContent || "").trim().slice(0, 80),
        left: +r.left.toFixed(1),
        right: +r.right.toFixed(1),
        width: +r.width.toFixed(1),
      });
    }
  }
  return out.slice(0, 20);
});
console.log(JSON.stringify(offenders, null, 2));
await browser.close();
