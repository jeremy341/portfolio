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

test("the classic header and page share one frame, and text stays readable", async () => {
  for (const [width, left, right] of [[1920, 120, 1800], [1440, 72, 1368], [768, 32, 736], [390, 16, 374]]) {
    for (const path of ["/work/", "/about/", "/work/mira/", "/contact/"]) await visit(path, { viewport: { width, height: 950 } }, async (page) => {
      const got = await page.evaluate(() => {
        const box = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return [Math.round(r.left + parseFloat(s.paddingLeft)), Math.round(r.right - parseFloat(s.paddingRight))]; };
        const ch = (el) => { const c = document.createElement("span"); c.style.cssText = "position:absolute;width:10ch"; el.append(c); const w = c.offsetWidth / 10; c.remove(); const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().width / w; };
        return { header: box(document.querySelector(".site-header")), main: box(document.querySelector("main")), wide: document.documentElement.scrollWidth,
          measure: Math.max(0, ...[...document.querySelectorAll("main p")].filter((p) => p.offsetWidth && p.textContent.trim()).map(ch)) };
      });
      assert.deepEqual(got.main, [left, right], path + " " + width);
      if (width >= 760) assert.deepEqual(got.header, [left, right], path + " header " + width);
      assert.equal(got.wide, width, path + " " + width + " scrolls sideways");
      assert.ok(got.measure <= 73, path + " " + width + ": " + got.measure + " characters a line");
    });
  }
});

test("a case study opens with its picture, and sets limits beside the text on wide screens", async () => {
  await visit("/work/mira/", {}, async (page) => {
    const top = await page.$eval("main .fig", (fig) => fig.getBoundingClientRect().top);
    assert.ok(top < 600, "first picture at " + top);
    const limits = await page.$$eval(".limit", (all) => all.map((limit) => limit.getBoundingClientRect().left - limit.previousElementSibling.getBoundingClientRect().right));
    assert.ok(limits.length && limits.every((gap) => gap >= 0), String(limits));
  });
});

test("switching edition or language stays on the page and keeps the Work filter", async () => {
  await visit("/cv/", {}, async (page) => {
    await page.goto(origin + "/jerrys-world/work/mira/");
    await page.goto(origin + "/cv/");
    assert.equal(await page.$eval(".less-serious-entry", (a) => new URL(a.href).pathname), "/jerrys-world/cv/");
    await page.goto(origin + "/work/#ml");
    await page.click('.site-nav .lang a[lang="de"]');
    await page.waitForURL("**/de/work/#ml");
    assert.equal(await page.$eval('.chip[aria-pressed="true"]', (chip) => chip.dataset.cat), "ml");
  });
});

test("one pixel size per screen: scenery, clouds, Yoshi and the name sign share it", async () => {
  for (const [width, height, unit] of [[390, 844, 2], [768, 1024, 3], [1440, 800, 3], [1440, 900, 4], [1920, 950, 5], [2560, 1300, 6]]) {
    await visit("/jerrys-world/", { viewport: { width, height } }, async (page) => {
      const sizes = await page.evaluate(() => [[".hill-big", 96], [".cloud-huge", 64], [".home-yoshi", 50], [".cartridge-plaque img", 104], [".block-question", 16]]
        .map(([selector, native]) => document.querySelector(selector).getBoundingClientRect().width / native));
      assert.deepEqual(sizes, sizes.map(() => unit), width + "x" + height);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    });
  }
});

test("Level Select keeps its button still and ignores a pointer that only passes over", async () => {
  for (const viewport of [{ width: 1920, height: 950 }, { width: 1366, height: 768 }, PHONE]) for (const locale of both) {
    await visit(locale + "/jerrys-world/work/", { viewport }, async (page) => {
      const tops = new Set();
      for (let i = 0; i < 6; i++) {
        tops.add(await page.$eval(".select-sign section:not([hidden]) .sign-open", (a) => Math.round(a.getBoundingClientRect().top + scrollY)));
        await page.keyboard.press("ArrowDown");
      }
      assert.equal(tops.size, 1, locale + " " + viewport.width + ": " + [...tops]);
    });
  }
  await visit("/jerrys-world/work/", {}, async (page) => {
    const chosen = () => page.$$eval(".project-stage", (all) => all.findIndex((stage) => stage.hasAttribute("data-selected")));
    await page.evaluate(() => {
      const stage = document.querySelectorAll(".project-stage")[3];
      stage.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
      stage.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    });
    await page.waitForTimeout(150);
    assert.equal(await chosen(), 0, "passing over changes nothing");
    await page.hover(".project-stage:nth-child(3)");
    await page.waitForFunction(() => document.querySelectorAll(".project-stage")[2].hasAttribute("data-selected"));
  });
});

test("a level collects a coin per chapter, and the egg reaches the flag with the ground in view", async () => {
  await visit("/jerrys-world/work/mira/", {}, async (page) => {
    const state = () => page.evaluate(() => ({
      got: document.querySelectorAll(".hud-coin[data-got]").length, all: document.querySelectorAll(".hud-coin").length,
      hud: Math.round(document.querySelector(".level-hud").getBoundingClientRect().top), clear: document.querySelector(".level-hud").hasAttribute("data-clear"),
      ground: Math.round(document.querySelector(".side-ground").getBoundingClientRect().bottom), egg: document.querySelector(".read-egg").getBoundingClientRect().right,
      flag: document.querySelector(".read-flag").getBoundingClientRect().left, last: document.querySelector("main").getBoundingClientRect().bottom, top: document.querySelector(".side-ground").getBoundingClientRect().top,
    }));
    const start = await state();
    assert.equal(start.got, 0); assert.equal(start.all, 6); assert.equal(start.ground, 1080);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForFunction(() => document.querySelector(".level-hud").hasAttribute("data-clear"));
    const end = await state();
    assert.equal(end.got, 6); assert.equal(end.ground, 1080);
    assert.ok(end.egg > start.egg && Math.abs(end.flag - end.egg) < 80, "egg " + end.egg + ", flag " + end.flag);
    assert.ok(end.last <= end.top, "the ground hides the end of the page");
  });
  await visit("/jerrys-world/work/mira/", { viewport: PHONE }, async (page) => {
    await page.evaluate(() => scrollTo(0, 3000));
    assert.equal(await page.$eval(".level-hud", (hud) => Math.round(hud.getBoundingClientRect().top)), 0);
  });
});

test("pages of Jerry's World are joined by a quick wipe, and by nothing for reduced motion", async () => {
  await visit("/jerrys-world/about/", { reducedMotion: "no-preference" }, async (page) => {
    const start = Date.now();
    await page.click('.ps-inline a[href="/jerrys-world/blog/"]');
    await page.waitForURL("**/jerrys-world/blog/");
    assert.ok(Date.now() - start < 1500, "took " + (Date.now() - start));
    await page.waitForFunction(() => !document.querySelector("[data-pipe-wipe]").dataset.state);
  });
  await visit("/jerrys-world/about/", {}, async (page) => {
    const state = await page.evaluate(() => { addEventListener("click", (event) => event.preventDefault()); document.querySelector('.ps-inline a[href="/jerrys-world/blog/"]').click(); return document.querySelector("[data-pipe-wipe]").dataset.state ?? null; });
    assert.equal(state, null);
  });
});
