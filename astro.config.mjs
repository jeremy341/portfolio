import { defineConfig } from "astro/config";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { shareCards } from "./tools/share-cards.mjs";

// The public origin. PUBLIC_SITE_URL overrides it; an empty value turns off the output that
// needs an origin (canonical URLs, the sitemap, the feeds and absolute share images).
export const origin = process.env.PUBLIC_SITE_URL ?? "https://jeremydarko.me";
const site = origin.replace(/\/$/, "") || undefined;

/** Adds the local writing desk at /write/ only while running `astro dev`. */
function writingDesk() {
  return {
    name: "writing-desk",
    hooks: {
      "astro:config:setup": ({ command, injectRoute }) => {
        if (command !== "dev") return;
        injectRoute({ pattern: "/write", entrypoint: "./src/writer/WritePage.astro" });
      },
    },
  };
}

/** In `astro dev` the catch-all [...lang] route hides src/pages/404.astro, so a missing address got Astro's plain page.
 *  This serves the real 404 page instead, the way the built site does. */
function notFoundMiddleware(req, res, next) {
  if (req.method !== "GET" || req.headers["x-dev-404"] || !String(req.headers.accept ?? "").includes("text/html")) return next();
  const writeHead = res.writeHead.bind(res);
  res.writeHead = (status, ...args) => {
    const headers = args.find((a) => a && typeof a === "object" && !Array.isArray(a)) ?? {};
    const type = String(headers["content-type"] ?? headers["Content-Type"] ?? res.getHeader("content-type") ?? "");
    if (status !== 404 || !type.includes("text/html")) return writeHead(status, ...args);
    // Swallow Astro's own page and send the real one.
    const end = res.end.bind(res);
    res.write = () => true;
    res.end = () => res;
    fetch(`http://${req.headers.host}/404/`, { headers: { "x-dev-404": "1", accept: "text/html" } })
      .then((page) => page.text())
      .then((html) => { writeHead(404, { "content-type": "text/html; charset=utf-8" }); end(html); })
      .catch(() => { writeHead(404, { "content-type": "text/plain" }); end("Not found"); });
    return res;
  };
  next();
}

function devNotFound() {
  return {
    name: "dev-not-found",
    hooks: {
      "astro:config:setup": ({ command, updateConfig }) => {
        if (command !== "dev") return;
        updateConfig({ vite: { plugins: [{ name: "dev-not-found-middleware", configureServer(server) {
          // Runs after Vite and Astro have installed their own handlers, then moves this one to the front: Astro's
          // trailing-slash check answers a bare /nope before anything else sees it.
          return () => {
            server.middlewares.use(notFoundMiddleware);
            const stack = server.middlewares.stack;
            stack.unshift(stack.pop());
          };
        } }] } });
      },
    },
  };
}

// /start/ was the comparison home; it is now the home page, so old links move there.
const redirects = {
  "/less-serious/": "/",
  "/de/less-serious/": "/de/",
  "/jerrys-world/": "/",
  "/de/jerrys-world/": "/de/",
  "/contact/": "/about/#contact",
  "/de/contact/": "/de/about/#contact",
  "/about/story/": "/about/",
  "/de/about/story/": "/de/about/",
  "/now/": "/about/",
  "/de/now/": "/de/about/",
  "/start/": "/",
  "/de/start/": "/de/",
  "/blog/am-i-a-vibe-coder/": "/blog/the-vibe-coding-dilemma/",
  "/de/blog/am-i-a-vibe-coder/": "/de/blog/the-vibe-coding-dilemma/",
  "/blog/am-i-famous-now/": "/blog/beyond-the-download-count/",
  "/de/blog/am-i-famous-now/": "/de/blog/beyond-the-download-count/",
};

/** Writes sitemap.xml after the build, but only when a real origin is set. Each URL names its German and English twin. */
function sitemap() {
  return {
    name: "sitemap",
    hooks: {
      "astro:build:done": ({ dir, pages }) => {
        if (!site) return;
        const paths = new Set(
          pages.map((page) => `/${page.pathname}`.replace(/\/+$/, "/")).filter((path) =>
            path !== "/404/" && !(path in redirects),
          ),
        );
        const english = (path) => path.replace(/^\/de(?=\/)/, "") || "/";
        const twins = (path) => [
          ["en", english(path)],
          ["de", english(path) === "/" ? "/de/" : `/de${english(path)}`],
          ["x-default", english(path)],
        ];
        const urls = [...paths].sort().map((path) => {
          const alternates = twins(path)
            .filter(([, twin]) => paths.has(twin))
            .map(([code, twin]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${site}${twin}"/>`);
          // Only articles carry dates (their article meta tags), so only they get a lastmod.
          const html = readFileSync(new URL(`.${path}index.html`, dir), "utf8");
          const modified = html.match(/<meta property="article:modified_time" content="(\d{4}-\d{2}-\d{2})/) ?? html.match(/<meta property="article:published_time" content="(\d{4}-\d{2}-\d{2})/);
          const lastmod = modified ? [`    <lastmod>${modified[1]}</lastmod>`] : [];
          return [`  <url>`, `    <loc>${site}${path}</loc>`, ...lastmod, ...alternates, `  </url>`].join("\n");
        });
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
        writeFileSync(new URL("sitemap.xml", dir), xml);
        console.log(`sitemap.xml written to ${fileURLToPath(dir)}`);
      },
    },
  };
}

export default defineConfig({
  site,
  trailingSlash: "always",
  build: { format: "directory" },
  redirects,
  compressHTML: true,
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  devToolbar: { enabled: false },
  integrations: [writingDesk(), devNotFound(), sitemap(), shareCards()],
});
