import { test } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteServer } from "../server/site.mjs";
import { guestbook } from "../server/visitors.mjs";

const folder = mkdtempSync(join(tmpdir(), "site-"));
const root = join(folder, "dist");
mkdirSync(join(root, "about"), { recursive: true });
mkdirSync(join(root, "_astro"));
writeFileSync(join(root, "index.html"), `<h1>home</h1>${" ".repeat(2000)}`);
writeFileSync(join(root, "about", "index.html"), "about");
writeFileSync(join(root, "404.html"), "lost");
writeFileSync(join(root, "_astro", "a.js"), "1");
writeFileSync(join(folder, "secret.txt"), "secret");

/** One request with the path sent exactly as written. */
const ask = (port, path, headers = {}, method = "GET") => new Promise((done, fail) => {
  request({ host: "127.0.0.1", port, path, headers, method }, (response) => {
    const chunks = [];
    response.on("data", (chunk) => chunks.push(chunk));
    response.on("end", () => done({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks).toString() }));
  }).on("error", fail).end();
});

test("one server holds the pages and the guest book", async (t) => {
  const server = siteServer({ root, api: guestbook({ file: join(folder, "visitors.json") }) });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const get = (path, headers, method) => ask(server.address().port, path, headers, method);

  const home = await get("/");
  assert.equal(home.status, 200);
  assert.match(home.body, /home/);
  assert.equal(home.headers["cache-control"], "no-cache");
  assert.equal((await get("/", { "if-none-match": home.headers.etag })).status, 304);
  assert.equal((await get("/", { "accept-encoding": "gzip, br" })).headers["content-encoding"], "br");
  assert.match((await get("/_astro/a.js")).headers["cache-control"], /immutable/);
  assert.equal((await get("/", {}, "HEAD")).body, "");

  const moved = await get("/about?x=1");
  assert.equal(moved.status, 301);
  assert.equal(moved.headers.location, "/about/?x=1");
  assert.equal((await get("//about")).headers.location, "/about/", "never to another site");

  const lost = await get("/nope/");
  assert.equal(lost.status, 404);
  assert.equal(lost.body, "lost");
  for (const path of ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/..%5csecret.txt", "/%00", "/%"])
    assert.doesNotMatch((await get(path)).body, /secret/, path);

  assert.equal((await get("/", {}, "POST")).status, 405);
  assert.equal((await get("/visitors")).body, "[]");
});

test("the owner's page is a page, and what it asks the guest book is not", async (t) => {
  mkdirSync(join(root, "admin"), { recursive: true });
  writeFileSync(join(root, "admin", "index.html"), "the owner's page");
  const server = siteServer({ root, api: guestbook({ file: join(folder, "owner.json") }) });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const get = (path) => ask(server.address().port, path);

  assert.equal((await get("/admin")).headers.location, "/admin/");
  const page = await get("/admin/");
  assert.equal(page.body, "the owner's page");
  assert.match(page.headers["content-security-policy"], /frame-ancestors 'none'/);
  assert.equal(page.headers["cache-control"], "no-store");
  assert.equal((await get("/admin/list")).status, 401);
});

// On the server it is started as current/server/site.mjs, where "current" is a link to a release.
test("the server also starts through a link to its folder", async (t) => {
  const release = join(folder, "release");
  cpSync(new URL("../server", import.meta.url), join(release, "server"), { recursive: true, filter: (from) => !from.includes("data") });
  symlinkSync(release, join(folder, "current"), "junction");
  const child = spawn(process.execPath, [join(folder, "current", "server", "site.mjs")], { env: { ...process.env, PORT: "0", DIST: root, DATA_FILE: join(folder, "linked.json") } });
  t.after(() => child.kill());
  const said = await new Promise((done) => {
    child.stdout.once("data", (chunk) => done(String(chunk)));
    child.once("exit", () => done("it stopped without starting"));
  });
  assert.match(said, /Site on port/);
});
