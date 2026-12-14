import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "msedge" });
const paths = ["/", "/matches", "/leaderboards", "/players", "/teams", "/admin/login"];
for (const width of [360, 768]) {
  for (const path of paths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(`http://localhost:5199${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const result = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      path: location.pathname,
    }));
    console.log(`${width} ${path} -> ${result.scrollWidth}/${result.innerWidth}`);
    await page.close();
  }
}
await browser.close();
