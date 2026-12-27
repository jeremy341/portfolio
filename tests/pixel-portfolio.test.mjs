import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { JSDOM } from "jsdom";

const dist = new URL("../dist/", import.meta.url);
const read = (path) => readFileSync(new URL(path, dist), "utf8");
const previousSections = ["work", "blog", "certificates", "about", "contact", "cv", "now"];

function details(locale, section) {
  const parent = new URL(locale + section + "/", dist);
  return readdirSync(parent).filter((name) =>
    statSync(new URL(name, parent)).isDirectory() &&
    !read(locale + section + "/" + name + "/index.html").includes('http-equiv="refresh"')
  ).map((slug) => section + "/" + slug);
}

test("the Jerry title screen has four destinations, sound, language and a return link", () => {
  for (const locale of ["", "de/"]) {
    const target = "/" + locale + "jerrys-world/";
    const classic = read(locale + "index.html");
    const { window } = new JSDOM(read(locale + "jerrys-world/index.html"));
    const classicWindow = new JSDOM(classic).window;
    try {
      const { document } = window;
      assert.equal(document.querySelector("main h1")?.textContent.replace(/\s+/g, " ").trim(), "Jerry");
      assert.equal(document.querySelector(".cartridge-plaque img")?.getAttribute("src"), "/jerrys-world/cartridge-jerry.png");
      const menu = [...document.querySelectorAll(".cartridge-menu a")];
      assert.deepEqual(menu.map(link => link.getAttribute("href")), ["work/", "blog/", "about/", "contact/"].map(path => target + path));
      assert.equal(classicWindow.document.querySelector(".cartridge-plaque"), null);
      assert.equal(document.querySelector(".site-header"), null);
      assert.ok(document.querySelector(".pixel-bar [data-pixel-sound]"));
      assert.equal(document.querySelector(".pixel-bar [data-pixel-music]")?.getAttribute("aria-pressed"), "false", "music starts off");
      assert.equal(document.querySelectorAll("[data-block]").length, 3, "three question blocks can be hit");
      assert.ok(document.querySelector(".home-yoshi"), "Yoshi stands on the title screen");
      assert.equal(document.querySelector("[data-yoshi]"), null, "and he is not a button: he does nothing when you poke him");
      assert.equal(document.querySelector(".cartridge-return")?.getAttribute("href"), "/" + locale);
      assert.ok(document.querySelector("[data-pipe-wipe][data-receive]"));
      const paths = JSON.parse(document.querySelector("#edition-paths").textContent);
      assert.equal(paths["/" + locale + "work/mira/"], target + "work/mira/");
      assert.equal(document.querySelector('.pixel-bar a[hreflang="' + (locale ? "en" : "de") + '"]').getAttribute("href"), "/" + (locale ? "" : "de/") + "jerrys-world/");
    } finally {
      window.close();
      classicWindow.close();
    }
  }
  for (const name of ["day", "night"]) {
    const png = readFileSync(new URL("jerrys-world/terrain-" + name + ".png", dist));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [320, 60]);
  }
});

test("every retained path has a themed page, stable content and language links", () => {
  for (const locale of ["", "de/"]) {
    const previousPaths = [...previousSections, ...details(locale, "work"), ...details(locale, "blog")];
    for (const path of previousPaths) {
      const { window } = new JSDOM(read(locale + "jerrys-world/" + path + "/index.html"));
      try {
        const { document } = window;
        assert.equal(document.querySelector('meta[http-equiv="refresh"]'), null, path);
        assert.ok(document.body.classList.contains("side-inner"), path);
        assert.equal(document.querySelectorAll("main h1").length, 1, path);
        assert.equal(document.querySelector(".vim-status"), null, path);
        assert.ok(document.querySelector("[data-pixel-music]"), path + " has the Music switch");
        assert.equal(document.querySelector(".side-main-link")?.getAttribute("href"), "/" + locale + path + "/");
        assert.equal(document.querySelector('meta[name=robots]')?.getAttribute("content"), "noindex, follow");
        assert.ok(document.querySelector('.pixel-lang a[href="/' + (locale ? "" : "de/") + "jerrys-world/" + path + '/"]'));
        const hrefs = [...document.querySelectorAll("main a[href]")].map((a) => a.getAttribute("href"));
        assert.ok(!hrefs.some((href) => /^\/(?:de\/)?(?:about|blog|work|now|cv|certificates|contact)\//.test(href)), path + " leaks to the classic edition");
        if (path === "work") {
          const stages = [...document.querySelectorAll(".project-stage")];
          const openLinks = [...document.querySelectorAll(".sign-open")];
          assert.equal(stages.length, 6);
          assert.deepEqual(openLinks.map(link => link.getAttribute("href")), stages.map(link => link.getAttribute("href")));
          assert.ok(openLinks.every(link => link.textContent.includes(locale ? "Projekt öffnen" : "Open project")));
        }
        if (path === "about") assert.ok(document.querySelector('a[href="https://stelle.codes/"] img') && document.querySelector('a[href="https://3kh0.net/"] img'));
        if (path.startsWith("work/") || path.startsWith("blog/")) {
          const original = new JSDOM(read(locale + path + "/index.html"));
          try {
            const originalHeading = original.window.document.querySelector("main h1");
            assert.equal(document.querySelector("main h1").textContent.trim(), originalHeading.textContent.trim(), path);
          } finally { original.window.close(); }
        }
      } finally { window.close(); }
    }
  }
});

test("page defaults never tie with the top bar's own styles", () => {
  // The build puts the bar's stylesheet before the page's, the dev server puts it after. A page rule of equal weight
  // therefore only shows up in production, where it once turned the menu dark green on black.
  const sheets = [...read("jerrys-world/about/index.html").matchAll(/<link rel="stylesheet" href="\/([^"]+)"/g)].map((match) => read(match[1]));
  assert.ok(sheets.some((css) => css.includes(".pixel-bar a")), "the page loads the bar's styles");
  for (const css of sheets) {
    assert.doesNotMatch(css, /(?:^|[},])\s*\.side-page a(?=[\s{,:])/, "default link styles stay inside :where()");
    assert.doesNotMatch(css, /(?:^|[},])\s*\.side-header(?=[\s{,>])/, "the bar is styled in pixel-bar.css only");
  }
});
