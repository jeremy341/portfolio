import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { guestbook } from "../server/visitors.mjs";

const look = { skin: "#aa7d55", hairColour: "#141416", torso: "#c91a09", legs: "#0055bf", face: "3626bp0d", hair: "3901", print: "", glasses: false };
const site = "https://jeremydarko.me";
const token = "a-test-token-of-enough-length";

test("a figure waits for approval, then walks the town, and its sender can take it back", async (t) => {
  const server = guestbook({ file: join(mkdtempSync(join(tmpdir(), "guests-")), "v.json"), token, perHour: 2 });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, headers = { origin: site }) =>
    fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  const town = async () => (await fetch(`${base}/visitors`)).json();

  assert.equal((await post("/visitors", { name: "Ada", phrase: "hi", look }, { origin: "https://elsewhere.example" })).status, 403);
  assert.equal((await post("/visitors", { name: "Ada", phrase: "see www.spam.com", look })).status, 400);
  assert.equal((await post("/visitors", { name: "", look })).status, 400);
  for (const link of ["http://plain.example.com", "javascript:alert(1)", "https://user:pw@example.com", "https://127.0.0.1/", "my site"])
    assert.equal((await post("/visitors", { name: "Ada", link, look })).status, 400, link);
  const added = await post("/visitors", { name: "  Ada\n ", age: "17", pronouns: "they/them", knows: "friend", phrase: "hi there", link: "https://github.com/ada", look: { ...look, extra: "no" } });
  assert.equal(added.status, 201);
  const { id, key } = await added.json();
  assert.deepEqual(await town(), [], "nothing shows before approval");

  assert.equal((await fetch(`${base}/admin/list`, { headers: { authorization: "Bearer wrong" } })).status, 401);
  assert.equal((await post(`/admin/${id}/approve`, {}, { authorization: `Bearer ${token}` })).status, 200);
  assert.deepEqual(await town(), [{ id, number: 1, name: "Ada", age: 17, pronouns: "they/them", knows: "friend", phrase: "hi there", link: "https://github.com/ada", look }]);

  assert.equal((await post("/visitors", { name: "Bo", age: "900", look })).status, 201);
  assert.equal((await post("/visitors", { name: "Cy", age: "900", look })).status, 429, "only so many an hour");
  assert.equal((await post(`/visitors/${id}/remove`, { key: "guess" })).status, 404);
  assert.equal((await post(`/visitors/${id}/remove`, { key })).status, 200);
  assert.deepEqual(await town(), []);
});

test("a browser has one figure: sending again replaces it", async (t) => {
  const server = guestbook({ file: join(mkdtempSync(join(tmpdir(), "guests-")), "v.json"), token });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (name) =>
    fetch(`${base}/visitors`, { method: "POST", headers: { origin: site }, body: JSON.stringify({ name, age: "900", look, token: "one-browser-0123456789" }) });
  await send("First");
  await send("Second");
  const all = await (await fetch(`${base}/admin/list`, { headers: { authorization: `Bearer ${token}` } })).json();
  assert.deepEqual(all.map((v) => [v.number, v.name]), [[1, "Second"]], "the same browser keeps its number");
});

test("numbers follow the order of arrival and are never given out twice", async (t) => {
  const file = join(mkdtempSync(join(tmpdir(), "guests-")), "v.json");
  const open = async () => {
    const server = guestbook({ file, token, perHour: 10 });
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}`;
  };
  let base = await open();
  const send = async (name) =>
    (await fetch(`${base}/visitors`, { method: "POST", headers: { origin: site }, body: JSON.stringify({ name, look }) })).json();
  const first = await send("First");
  const second = await send("Second");
  assert.deepEqual([first.number, second.number], [1, 2]);
  await fetch(`${base}/visitors/${second.id}/remove`, { method: "POST", body: JSON.stringify({ key: second.key }) });
  base = await open(); // a restart
  assert.equal((await send("Third")).number, 3);
  const owner = { authorization: `Bearer ${token}` };
  await fetch(`${base}/admin/${first.id}/approve`, { method: "POST", headers: owner });
  assert.deepEqual((await (await fetch(`${base}/visitors/all`)).json()).map((v) => [v.number, v.name]), [[1, "First"]]);
});

test("the owner can change an entry, take it out of town and delete it", async (t) => {
  const server = guestbook({ file: join(mkdtempSync(join(tmpdir(), "guests-")), "v.json"), token });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const owner = { authorization: `Bearer ${token}` };
  const admin = (path, body, headers = owner) => fetch(`${base}/admin/${path}`, { method: "POST", headers, body: body && JSON.stringify(body) });
  const town = async () => (await fetch(`${base}/visitors`)).json();

  const { id } = await (await fetch(`${base}/visitors`, { method: "POST", headers: { origin: site }, body: JSON.stringify({ name: "Ada", phrase: "hi", look }) })).json();
  await admin(`${id}/approve`);
  const changed = { name: "Ada L", age: "30", pronouns: "", knows: "", phrase: "hello", link: "https://github.com/ada", look: { ...look, torso: "#237841" } };
  assert.equal((await admin(`${id}/edit`, changed, { authorization: "Bearer wrong" })).status, 401);
  assert.equal((await admin(`${id}/edit`, { ...changed, name: "" })).status, 400);
  assert.equal((await admin(`${id}/edit`, { ...changed, link: "javascript:alert(1)" })).status, 400);
  assert.equal((await admin(`${id}/edit`, { ...changed, look: { ...look, torso: "red" } })).status, 400);
  assert.equal((await admin(`${id}/edit`, changed)).status, 200);
  const [shown] = await town();
  assert.deepEqual([shown.number, shown.name, shown.age, shown.phrase, shown.link, shown.look.torso], [1, "Ada L", 30, "hello", "https://github.com/ada", "#237841"]);

  assert.equal((await admin(`${id}/hide`)).status, 200);
  assert.deepEqual(await town(), []);
  assert.equal((await admin(`${id}/remove`)).status, 200);
  assert.deepEqual(await (await fetch(`${base}/admin/list`, { headers: owner })).json(), []);
});

test("a password needs eight characters, and guessing it gets an address shut out", async (t) => {
  const open = async (secret) => {
    const server = guestbook({ file: join(mkdtempSync(join(tmpdir(), "guests-")), "v.json"), token: secret });
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    t.after(() => server.close());
    return (given) => fetch(`http://127.0.0.1:${server.address().port}/admin/list`, { headers: given ? { authorization: `Bearer ${given}` } : {} }).then((r) => r.status);
  };
  assert.equal(await (await open("seven77"))("seven77"), 401);
  const ask = await open("eight888");
  assert.equal(await ask("eight888"), 200);
  for (let i = 0; i < 20; i++) assert.equal(await ask(), 401, "asking with no password is not a guess");
  for (let i = 0; i < 10; i++) assert.equal(await ask(`guess-${i}`), 401);
  assert.equal(await ask("eight888"), 429);
});
