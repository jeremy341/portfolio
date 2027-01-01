// The whole site from one process, for a server of your own: the built pages in dist/ and the
// town's guest book, on one address. No dependencies; server/nest/ runs it on Hack Club's Nest.
//   PORT=4321 node server/site.mjs
import { createServer } from "node:http";
import { realpathSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { brotliCompress, gzip } from "node:zlib";
import { guestbook } from "./visitors.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
};
const TEXT = /^(text\/|application\/(json|manifest|xml)|image\/svg)/;
// The guest book owner's pages (built with ADMIN_PAGE=1): nothing from elsewhere may run on them or
// frame them. The one outside address is the part library the figure editor reads typed part numbers from.
const OWNERS = /^\/(admin|figure)\/$/;
const OWNERS_POLICY = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob: https://raw.githubusercontent.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const packers = { br: promisify(brotliCompress), gzip: promisify(gzip) };

export function siteServer({ root, api }) {
  const base = resolve(root);
  const packed = new Map(); // file, version and encoding -> compressed bytes

  /** The file an address asks for, "moved" for a folder asked without its slash, or nothing. */
  async function find(pathname) {
    let path;
    try {
      path = decodeURIComponent(pathname);
    } catch {
      return null;
    }
    // no way out of the folder, and no hidden files
    if (path.includes("\0") || path.split(/[/\\]/).some((part) => part.startsWith("."))) return null;
    let file = join(base, path);
    if (file !== base && !file.startsWith(base + sep)) return null;
    let info = await stat(file).catch(() => null);
    if (info?.isDirectory()) {
      file = join(file, "index.html");
      info = await stat(file).catch(() => null);
      if (info && !path.endsWith("/")) return "moved";
    }
    return info?.isFile() ? { file, info } : null;
  }

  async function serve(request, response, { file, info }, status, pathname) {
    const type = TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
    const version = `${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}`;
    const head = {
      "content-type": type,
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      // Built assets carry their content in their name; pages and the worker are always checked.
      "cache-control": pathname.startsWith("/_astro/") ? "public, max-age=31536000, immutable"
        : type.startsWith("text/html") || pathname === "/sw.js" ? "no-cache" : "public, max-age=3600",
    };
    if (OWNERS.test(pathname)) Object.assign(head, { "content-security-policy": OWNERS_POLICY, "referrer-policy": "no-referrer", "cache-control": "no-store" });
    let encoding;
    if (TEXT.test(type) && info.size > 1024) {
      head.vary = "accept-encoding";
      const accepted = String(request.headers["accept-encoding"] ?? "");
      encoding = /\bbr\b/.test(accepted) ? "br" : /\bgzip\b/.test(accepted) ? "gzip" : undefined;
      if (encoding) head["content-encoding"] = encoding;
    }
    head.etag = `"${version}${encoding ? `-${encoding}` : ""}"`;
    if (status === 200 && request.headers["if-none-match"] === head.etag) {
      response.writeHead(304, head);
      return response.end();
    }
    let body;
    const key = `${file} ${version} ${encoding}`;
    if (encoding) body = packed.get(key);
    if (!body) {
      body = await readFile(file);
      if (encoding) packed.set(key, (body = await packers[encoding](body)));
    }
    head["content-length"] = body.length;
    response.writeHead(status, head);
    response.end(request.method === "HEAD" ? undefined : body);
  }

  return createServer(async (request, response) => {
    try {
      const url = new URL(`http://site${request.url}`);
      const { pathname } = url;
      // the guest book's own addresses; /admin/ itself is a page, like any other
      if (api && /^\/(visitors|admin)(\/|$)/.test(pathname) && pathname !== "/admin" && pathname !== "/admin/")
        return api.emit("request", request, response);
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { allow: "GET, HEAD" });
        return response.end();
      }
      const found = await find(pathname);
      if (found === "moved") {
        // built from the cleaned path, so that "//elsewhere.example" can't become the target
        response.writeHead(301, { location: `/${pathname.replace(/^\/+/, "")}/${url.search}` });
        return response.end();
      }
      if (found) return await serve(request, response, found, 200, pathname);
      const missing = await find("/404.html");
      if (missing) return await serve(request, response, missing, 404, "/404.html");
      response.writeHead(404, { "content-type": "text/plain" });
      response.end("Not found");
    } catch (error) {
      console.error(error);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    }
  });
}

// realpath: it is started through a link to the current release, which import.meta.url has followed
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = process.env;
  const port = Number(env.PORT ?? 4321);
  if ((env.ADMIN_TOKEN ?? "").length < 8) console.warn("ADMIN_TOKEN is unset or shorter than 8 characters: nothing can be approved.");
  const api = guestbook({
    file: env.DATA_FILE ?? fileURLToPath(new URL("data/visitors.json", import.meta.url)),
    token: env.ADMIN_TOKEN,
    origins: env.ALLOW_ORIGIN?.split(",") ?? undefined,
    trustProxy: env.TRUST_PROXY === "1",
  });
  siteServer({ root: env.DIST ?? fileURLToPath(new URL("../dist", import.meta.url)), api })
    .listen(port, env.HOST, () => console.log(`Site on port ${port}`));
}
