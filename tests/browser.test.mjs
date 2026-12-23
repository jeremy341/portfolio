// Layout checks that need a real browser: colours, sizes and overlaps after the built stylesheets are combined.
// Uses an installed Chrome (as on the CI runner), or the Chromium at CHROMIUM_PATH or /opt/pw-browsers/chromium.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const DESKTOP = { width: 1920, height: 1080 };
const PHONE = { width: 390, height: 844 };
let server, browser, origin;

before(async () => {
  server = createServer((req, res) => {
    let file = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
  const local = [process.env.CHROMIUM_PATH, "/opt/pw-browsers/chromium"].find((path) => path && existsSync(path));
  browser = await chromium.launch(local ? { executablePath: local } : { channel: "chrome" });
});
after(async () => { await browser?.close(); server?.close(); });

/** Opens a page of the built site, without anything from other hosts, and always closes it. */
async function visit(path, options, run) {
  const context = await browser.newContext({ viewport: DESKTOP, reducedMotion: "reduce", serviceWorkers: "block", ...options });
  try {
    await context.route((url) => url.origin !== origin, (route) => route.abort());
    await context.addInitScript(() => {
      window.shift = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.shift += e.value; }).observe({ type: "layout-shift", buffered: true });
    });
    const page = await context.newPage();
    await page.goto(origin + path);
    await page.evaluate(() => document.fonts.ready);
    return await run(page);
  } finally { await context.close(); }
}
const both = ["", "/de"];

test("the Jerry's World bar is white on every kind of inner page", async () => {
  for (const path of ["work/", "work/mira/", "about/", "certificates/", "blog/first-blog/"]) {
    await visit("/jerrys-world/" + path, {}, async (page) => {
      const links = await page.$$eval(".pixel-bar .pixel-name, .pixel-bar .ps-inline > li > a:not([aria-current]), .pixel-bar .pixel-lang a:not([aria-current])",
        (all) => all.filter((a) => a.offsetParent).map((a) => [a.textContent, getComputedStyle(a).color]));
      assert.ok(links.length >= 5, path);
      for (const [name, color] of links) assert.equal(color, "rgb(255, 255, 255)", path + " " + name);
    });
  }
});

test("Jerry's World page titles stay on whole lines", async () => {
  for (const viewport of [DESKTOP, { width: 1024, height: 768 }, PHONE]) for (const locale of both) for (const path of ["certificates/", "cv/", "contact/"]) {
    await visit(`${locale}/jerrys-world/${path}`, { viewport }, async (page) => {
      const lines = await page.$eval(".side-mast h1", (h1) => h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight));
      assert.ok(lines < 1.5, `${locale}/${path} at ${viewport.width}: ${lines} lines`);
    });
  }
});

test("nothing covers the Jerry's World title menu", async () => {
  for (const [width, height] of [[1920, 1080], [1920, 950], [1366, 640], [1024, 768], [768, 1024], [721, 1000], [600, 900], [390, 844], [320, 640]]) for (const locale of both) {
    await visit(locale + "/jerrys-world/", { viewport: { width, height } }, async (page) => {
      const hits = await page.evaluate(() => {
        const text = [...document.querySelectorAll(".cartridge-menu a")].map((a) => { const range = document.createRange(); range.selectNodeContents(a); return range.getBoundingClientRect(); });
        const blocks = [...document.querySelectorAll(".blocks > *")].map((b) => b.getBoundingClientRect()).filter((r) => r.width);
        return text.filter((t) => blocks.some((b) => t.left < b.right && b.left < t.right && t.top < b.bottom && b.top < t.bottom)).length;
      });
      assert.equal(hits, 0, `${locale} at ${width}x${height}`);
    });
  }
});

test("the active language is readable in the classic header and its mobile menu", async () => {
  for (const viewport of [DESKTOP, PHONE]) await visit("/work/", { viewport, colorScheme: "dark" }, async (page) => {
    if (viewport === PHONE) await page.click(".mobile-toggle");
    const colors = await page.$$eval('.lang a[aria-current="page"]', (all) => all.filter((a) => a.offsetParent).map((a) => getComputedStyle(a).color));
    assert.deepEqual(colors, ["rgb(26, 27, 38)"]);
  });
});

test("the classic header stays on one row on tablets and laptops", async () => {
  for (const width of [760, 768, 900, 960, 1024, 1366, 1920]) for (const locale of both) await visit(locale + "/work/", { viewport: { width, height: 900 } }, async (page) => {
    const { height, over } = await page.evaluate(() => ({ height: document.querySelector(".site-header").offsetHeight, over: document.documentElement.scrollWidth - innerWidth }));
    assert.ok(height <= 90, `${locale} at ${width}: ${height}px`);
    assert.ok(over <= 0, `${locale} at ${width}: ${over}px too wide`);
  });
});

test("no page is wider than the screen", async () => {
  for (const width of [1920, 390, 320]) for (const locale of both) for (const path of ["/", "/work/", "/jerrys-world/", "/jerrys-world/work/", "/jerrys-world/about/", "/jerrys-world/certificates/"]) {
    await visit(locale + path, { viewport: { width, height: 844 } }, async (page) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(over <= 0, `${locale}${path} at ${width}: ${over}px`);
    });
  }
});

test("Level Select does not jump, Space does not open a project and one tap does", async () => {
  await visit("/jerrys-world/work/", {}, async (page) => {
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => window.shift) < 0.05);
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
    assert.equal(new URL(page.url()).pathname, "/jerrys-world/work/");
    await page.keyboard.press("ArrowDown");
    assert.match(await page.textContent(".project-stage[data-selected]"), /1-2/);
  });
  await visit("/jerrys-world/work/", { viewport: PHONE, hasTouch: true, isMobile: true }, async (page) => {
    await page.tap('.project-stage[href$="/poorup/"]');
    await page.waitForURL("**/work/poorup/", { timeout: 5000 });
  });
});

test("Enter opens the menu again after a question block was hit", async () => {
  await visit("/jerrys-world/", {}, async (page) => {
    await page.focus("[data-block]");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/jerrys-world/work/", { timeout: 5000 });
  });
});

test("MIRA's download count carries its caveat, and figures count up in reading order", async () => {
  for (const edition of ["", "/jerrys-world"]) await visit(edition + "/work/mira/", {}, async (page) => {
    assert.match(await page.innerText(".summary-stat"), /not unique users/);
    const numbers = (await page.$$eval(".fig-n", (all) => all.map((n) => Number(n.textContent.match(/\d+/)[0]))));
    assert.deepEqual(numbers, numbers.map((_, i) => i + 1));
  });
});
