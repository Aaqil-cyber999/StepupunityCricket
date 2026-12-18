import { expect, test } from "@playwright/test";

const ROUTES = [
  { name: "home", path: "/" },
  { name: "tournaments", path: "/tournaments" },
  { name: "tournament-detail", path: "/tournaments/city-cup-2026" },
  { name: "matches", path: "/matches" },
  { name: "match-detail", path: "/matches/cmxn0homj002wk4rcjbl2rwli" },
  { name: "leaderboards", path: "/leaderboards" },
  { name: "teams", path: "/teams" },
  { name: "team-detail", path: "/teams/river-hawks" },
  { name: "players", path: "/players" },
  { name: "player-detail", path: "/players/aaqil-hussain-cmxn0h" },
  { name: "admin-login", path: "/admin/login" },
];

const VIEWPORTS = [
  // Mobile portrait
  { name: "mobile-320", width: 320, height: 568 },
  { name: "mobile-360", width: 360, height: 640 },
  { name: "mobile-375", width: 375, height: 667 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-393", width: 393, height: 851 },
  { name: "mobile-414", width: 414, height: 896 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "mobile-480", width: 480, height: 854 },
  // Mobile landscape
  { name: "mobile-land-667", width: 667, height: 375 },
  { name: "mobile-land-844", width: 844, height: 390 },
  // Tablets
  { name: "tablet-600", width: 600, height: 960 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "tablet-820", width: 820, height: 1180 },
  { name: "tablet-900", width: 900, height: 1200 },
  { name: "tablet-1024", width: 1024, height: 1366 },
  { name: "tablet-land-1024", width: 1024, height: 768 },
  // Desktop
  { name: "desktop-1280", width: 1280, height: 720 },
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1600", width: 1600, height: 900 },
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "desktop-2560", width: 2560, height: 1440 },
];

const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || "";

test.describe("Responsive layout & overflow audit", () => {
  for (const vp of VIEWPORTS) {
    test(`checks all routes at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));

      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ROUTES) {
        await page.goto(route.path, { waitUntil: "networkidle" });
        await page.waitForTimeout(150);

        const metrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(doc.scrollWidth, body.scrollWidth);
          const innerWidth = window.innerWidth;

          const images = Array.from(document.querySelectorAll("img"));
          const brokenImages = images
            .filter((img) => img.complete && img.naturalWidth === 0)
            .map((img) => img.getAttribute("src") || "unknown");

          const overflowingElements: string[] = [];
          const candidates = document.querySelectorAll(
            "header, main, footer, nav, section, article, h1, h2, button, a",
          );
          for (const el of candidates) {
            const rect = el.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) continue;
            if (el.closest(".overflow-x-auto, [data-allow-x-scroll]")) continue;
            if (rect.right > innerWidth + 2 || rect.left < -2) {
              overflowingElements.push(
                `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} (left=${Math.round(rect.left)}, right=${Math.round(rect.right)}, vw=${innerWidth})`,
              );
            }
          }

          return {
            scrollWidth,
            innerWidth,
            brokenImages,
            overflowingElements: overflowingElements.slice(0, 5),
          };
        });

        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${route.path} at ${vp.name}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}; elements=${metrics.overflowingElements.join("; ")}`,
        ).toBeLessThanOrEqual(metrics.innerWidth + 1);

        expect(
          metrics.brokenImages,
          `Broken images on ${route.path} at ${vp.name}`,
        ).toEqual([]);

        if (
          SCREENSHOT_DIR &&
          ["mobile-375", "tablet-768", "desktop-1440"].includes(vp.name) &&
          ["home", "matches", "match-detail", "leaderboards", "players"].includes(
            route.name,
          )
        ) {
          await page.screenshot({
            path: `${SCREENSHOT_DIR}/${vp.name}-${route.name}.png`,
            fullPage: false,
          });
        }
      }

      // Verify mobile menu interaction on narrow viewports
      if (vp.width < 768) {
        await page.goto("/", { waitUntil: "networkidle" });
        const menuBtn = page.getByRole("button", { name: /menu|navigation/i });
        if ((await menuBtn.count()) > 0) {
          await menuBtn.first().click();
          await page.waitForTimeout(150);
          const overflowAfterMenu = await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth + 1,
          );
          expect(
            overflowAfterMenu,
            `Mobile menu caused horizontal overflow at ${vp.name}`,
          ).toBe(true);
        }
      }

      expect(pageErrors, `Page errors at ${vp.name}`).toEqual([]);
    });
  }
});

const FORM_VIEWPORTS = [
  { name: "se-320x568", width: 320, height: 568 },
  { name: "android-360x640", width: 360, height: 640 },
  { name: "iphone-375x667", width: 375, height: 667 },
  { name: "iphone-390x844", width: 390, height: 844 },
  { name: "samsung-412x915", width: 412, height: 915 },
  { name: "pro-max-430x932", width: 430, height: 932 },
  { name: "keyboard-375x360", width: 375, height: 360 },
  { name: "tablet-600x800", width: 600, height: 800 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
  { name: "tablet-land-1024x768", width: 1024, height: 768 },
  { name: "laptop-1366x768", width: 1366, height: 768 },
  { name: "desktop-1920x1080", width: 1920, height: 1080 },
];

test.describe("Form & interactive control reachability", () => {
  for (const vp of FORM_VIEWPORTS) {
    test(`admin login form & submit button are reachable at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/admin/login", { waitUntil: "networkidle" });

      const emailInput = page.locator("input[type='email'], input[name='email']").first();
      const passwordInput = page.locator("input[type='password']").first();
      const submitBtn = page.getByRole("button", { name: /sign in/i }).first();

      await expect(emailInput).toBeVisible();
      await expect(passwordInput).toBeVisible();
      await expect(submitBtn).toBeVisible();

      // Scroll submit button into view (simulating keyboard-open short viewport)
      await submitBtn.scrollIntoViewIfNeeded();
      const box = await submitBtn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(40);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      expect(overflow).toBe(true);
    });
  }
});
