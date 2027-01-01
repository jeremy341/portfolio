// The town's guest book: visitors send their figure and a few words about themselves, the owner approves it, and only
// then does it walk the town. No dependencies; see server/README.md for how to run it.
import { createServer } from "node:http";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync, renameSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HEX = /^#[0-9a-f]{6}$/;
const PART = /^[0-9]{2,7}[a-z0-9]{0,8}$/;
const LINK = /(https?:|www\.|@|\b[a-z0-9-]+\.(com|de|net|org|io|gg|me|xyz)\b)/i;
const hash = (text) => createHash("sha256").update(text).digest();

/** Letters on one line: no control or invisible characters, no runs of spaces. */
const tidy = (text, most) =>
  typeof text === "string" ? text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, most) : "";

/** One link to a portfolio or a profile: a plain https address of a named site, or nothing.
 *  Returns null for anything else. */
function linkOf(text) {
  if (text === undefined || text === null || text === "") return "";
  if (typeof text !== "string" || text.length > 120 || /[\s\p{Cc}\p{Cf}]/u.test(text.trim())) return null;
  try {
    const url = new URL(text.trim());
    const named = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(url.hostname);
    return url.protocol === "https:" && named && !url.username && !url.password && !url.port ? url.href : null;
  } catch {
    return null;
  }
}

/** Optional; anything that isn't a plain age is left out. */
function ageOf(text) {
  const years = Number(text);
  return Number.isInteger(years) && years >= 5 && years <= 120 ? years : undefined;
}

/** Only what is needed to build the figure is kept. */
function lookOf(look) {
  if (!look || typeof look !== "object") return null;
  const colours = ["skin", "hairColour", "torso", "legs"];
  if (!colours.every((key) => HEX.test(look[key]))) return null;
  if (!PART.test(look.face) || !(look.hair === "none" || PART.test(look.hair))) return null;
  if (!(look.print === "" || PART.test(look.print))) return null;
  return {
    ...Object.fromEntries(colours.map((key) => [key, look[key]])),
    face: look.face, hair: look.hair, print: look.print, glasses: look.glasses === true,
  };
}

export function guestbook({ file, token = "", origins = ["https://jeremydarko.me"], trustProxy = false, perHour = 3, mostWaiting = 200 }) {
  let all = [];
  try {
    all = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error; // never write over a file that can't be read
  }
  // Numbers go in order of arrival and are never handed out twice, so the last one is kept apart.
  let last = 0;
  try {
    last = Number(readFileSync(`${file}.number`, "utf8")) || 0;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  last = Math.max(last, ...all.map((v) => v.number ?? 0));
  for (const v of all) v.number ??= ++last;
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.number`, String(last));
    writeFileSync(`${file}.tmp`, JSON.stringify(all));
    renameSync(`${file}.tmp`, file);
  };
  const recent = new Map(); // address -> times of recent entries; kept in memory only
  const wrong = new Map(); // address -> times of wrong passwords, likewise
  const shown = ({ id, number, name, age, pronouns, knows, phrase, link, look }) => ({ id, number, name, age, pronouns, knows: knows || undefined, phrase, link: link || undefined, look });
  const isOwner = (request) =>
    token.length >= 8 && timingSafeEqual(hash(request.headers.authorization ?? ""), hash(`Bearer ${token}`));
  const addressOf = (request) =>
    (trustProxy ? String(request.headers["x-forwarded-for"] ?? "").split(",").at(-1).trim() : "") || request.socket.remoteAddress;

  const body = (request) => new Promise((resolve) => {
    let text = "";
    request.on("data", (chunk) => {
      text += chunk;
      if (text.length > 2000) request.destroy();
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(text) ?? {});
      } catch {
        resolve({});
      }
    });
  });

  return createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://x");
    const origin = request.headers.origin;
    const head = { "content-type": "application/json", "x-content-type-options": "nosniff", "cache-control": "no-store", vary: "origin" };
    if (origins.includes(origin)) {
      head["access-control-allow-origin"] = origin;
      head["access-control-allow-headers"] = "content-type";
    }
    const reply = (status, value) => {
      response.writeHead(status, head);
      response.end(value === undefined ? "" : JSON.stringify(value));
    };

    if (request.method === "OPTIONS") return reply(204);
    if (request.method === "GET" && pathname === "/visitors")
      return reply(200, all.filter((v) => v.approved).slice(-60).map(shown));
    // Everyone, in order of arrival, for the showcase.
    if (request.method === "GET" && pathname === "/visitors/all")
      return reply(200, all.filter((v) => v.approved).sort((a, b) => a.number - b.number).map(shown));

    if (request.method === "POST" && pathname === "/visitors") {
      if (!origins.includes(origin)) return reply(403, { problem: "origin" });
      const sent = await body(request);
      const [name, pronouns, phrase, look] = [tidy(sent.name, 20), tidy(sent.pronouns, 20), tidy(sent.phrase, 140), lookOf(sent.look)];
      const age = ageOf(sent.age);
      const knows = tidy(sent.knows, 40);
      if (!name || !look || sent.website) return reply(400, { problem: "invalid" });
      if ([name, pronouns, knows, phrase].some((text) => LINK.test(text))) return reply(400, { problem: "link" });
      const link = linkOf(sent.link);
      if (link === null) return reply(400, { problem: "web" });
      const address = addressOf(request);
      const times = (recent.get(address) ?? []).filter((time) => time > Date.now() - 3600_000);
      if (times.length >= perHour || all.filter((v) => !v.approved).length >= mostWaiting) return reply(429, { problem: "busy" });
      recent.set(address, [...times, Date.now()]);
      // One figure per browser: a new one takes the old one's place, and waits for approval again.
      const owner = /^[\w-]{16,64}$/.test(sent.token) ? hash(sent.token).toString("hex") : undefined;
      const number = (owner && all.find((v) => v.owner === owner)?.number) || ++last; // a new figure keeps its number
      if (owner) all = all.filter((v) => v.owner !== owner);
      const key = randomBytes(24).toString("base64url");
      const entry = { id: randomUUID(), number, name, age, pronouns, knows, phrase, link, look, approved: false, at: new Date().toISOString(), key: hash(key).toString("hex"), owner };
      all.push(entry);
      save();
      return reply(201, { id: entry.id, key, number });
    }

    // The sender takes their own figure back with the key they were given.
    const own = /^\/visitors\/([\w-]+)\/remove$/.exec(pathname);
    if (request.method === "POST" && own) {
      const { key } = await body(request);
      const entry = all.find((v) => v.id === own[1]);
      if (!entry || typeof key !== "string" || hash(key).toString("hex") !== entry.key) return reply(404, { problem: "unknown" });
      all = all.filter((v) => v !== entry);
      save();
      return reply(200, {});
    }

    if (pathname.startsWith("/admin/")) {
      // Guessing is slow: ten wrong passwords shut that address out for a quarter of an hour.
      const address = addressOf(request);
      const misses = (wrong.get(address) ?? []).filter((time) => time > Date.now() - 900_000);
      if (misses.length >= 10) return reply(429, { problem: "locked" });
      if (!isOwner(request)) {
        if (request.headers.authorization) wrong.set(address, [...misses, Date.now()]);
        return reply(401, { problem: "token" });
      }
      if (request.method === "GET" && pathname === "/admin/list")
        return reply(200, all.map((v) => ({ ...shown(v), approved: v.approved, at: v.at })));
      const act = /^\/admin\/([\w-]+)\/(approve|hide|edit|remove)$/.exec(pathname);
      const entry = act && all.find((v) => v.id === act[1]);
      if (request.method === "POST" && entry) {
        if (act[2] === "approve") entry.approved = true;
        else if (act[2] === "hide") entry.approved = false; // back among the waiting
        else if (act[2] === "remove") all = all.filter((v) => v !== entry);
        else {
          // The owner's own changes: kept to the same shape as a visitor's, and no stricter.
          const sent = await body(request);
          const [name, pronouns, knows, phrase] = [tidy(sent.name, 20), tidy(sent.pronouns, 20), tidy(sent.knows, 40), tidy(sent.phrase, 140)];
          const [look, link] = [lookOf(sent.look), linkOf(sent.link)];
          if (!name || !look) return reply(400, { problem: "invalid" });
          if (link === null) return reply(400, { problem: "web" });
          Object.assign(entry, { name, age: ageOf(sent.age), pronouns, knows, phrase, link, look });
        }
        save();
        return reply(200, {});
      }
    }
    return reply(404, { problem: "unknown" });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = process.env;
  const port = Number(env.PORT ?? 8787);
  if ((env.ADMIN_TOKEN ?? "").length < 8) console.warn("ADMIN_TOKEN is unset or shorter than 8 characters: nothing can be approved.");
  guestbook({
    file: env.DATA_FILE ?? fileURLToPath(new URL("data/visitors.json", import.meta.url)),
    token: env.ADMIN_TOKEN,
    origins: env.ALLOW_ORIGIN?.split(",") ?? undefined,
    trustProxy: env.TRUST_PROXY === "1",
  }).listen(port, env.HOST, () => console.log(`Guest book on ${env.HOST ?? "every address"}, port ${port}`));
}
