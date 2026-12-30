// Renders the homepage brick builds to public/previews/bricks/. Run: node tools/brick-art.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("..", import.meta.url);

// Each letter is one stud: K black, D dark grey, G grey, W white, R red, B blue, Y yellow,
// N green, C light blue, O gold. A dot is empty. "top" is a second layer of plates.
const builds = {
  mira: {
    base: ["....KKKK......", "...KKKKKK.....", "KKKKKKKKKKKKKK", "KDDDKKKKKKDRRK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK", "KKKKKKKKKKKKKK"],
    top: ["..............", "..............", "..............", "....GGGGGG....", "...GBBBBBBG...", "...GBCCBBBG...", "...GBCBBBBG...", "...GBBBBBBG...", "....GGGGGG....", ".............."],
  },
  torchvk: {
    base: ["DDDDDDDDDDDDDDDD", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DKKKKKKKKKKKKKKG", "DDDDDDDDDDDDDDDD", "...OOOOOOO.OO..."],
    top: ["................", "..GGGG....GGGG..", ".GKKKKG..GKKKKG.", ".GKRRKG..GKRRKG.", ".GKRRKG..GKRRKG.", ".GKKKKG..GKKKKG.", "..GGGG....GGGG..", "................", "................"],
  },
  poorup: {
    base: ["RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR", "RRRRRRRRRR"],
    top: ["..........", ".WW....WW.", ".WW....WW.", "..........", "....WW....", "....WW....", "..........", ".WW....WW.", ".WW....WW.", ".........."],
  },
  fluidic: {
    base: [".....BB.....", "....BBBB....", "....BBBB....", "...BBBBBB...", "..BBBBBBBB..", ".BBBBBBBBBB.", ".BBBBBBBBBB.", ".BBBBBBBBBB.", "..BBBBBBBB..", "...BBBBBB..."],
    top: ["............", "............", ".....C......", "....C.......", "...CC.......", "..CC........", "..C.........", "..C.........", "...C........", "............"],
  },
  writing: {
    base: ["YYYYYYYYYY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YWWWWWWWWY...", "YYYYYYYYYY..."],
    top: [".............", "..KKKKKK...R.", "..........RR.", "..GGGGG..YY..", "........YY...", "..GGGG.YY....", "......YY.....", "..GG.OO......", "....KO.......", "............."],
  },
};

// Loose bricks to stack, one stud letter per colour.
const loose = { "brick-red-4x2": ["R", 4, 2], "brick-yellow-2x2": ["Y", 2, 2], "brick-blue-4x2": ["B", 4, 2], "brick-green-2x2": ["N", 2, 2], "brick-black-4x1": ["K", 4, 1], "brick-red-2x2": ["R", 2, 2] };
for (const [name, [c, w, d]] of Object.entries(loose)) {
  builds[name] = { base: Array(d).fill(c.repeat(w)), top: Array(d).fill(".".repeat(w)) };
}

// Every picture is drawn with the same oblique view: the floor stays a straight grid, squashed
// from back to front, and height moves a point up and to the right. S is pixels per stud.
const html = `<!doctype html><body style="margin:0"><script type="importmap">{"imports":{"three":"https://l/node_modules/three/build/three.module.js","three/addons/":"https://l/node_modules/three/examples/jsm/"}}</script><script type="module">
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const colors = { K:"#27333a", D:"#646e72", G:"#a6abae", W:"#f6f5f0", R:"#cf2a1b", B:"#0a62c9", Y:"#f7ce33", N:"#26894a", C:"#8fd0f5", O:"#c99a35" };
const H = 0.5;
const [S, DEPTH, RISE, LEAN] = [48, 0.78, 0.62, 0.3];
window.render = (spec) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const cols = spec.base[0].length, rows = spec.base.length;
  const [W, Hpx] = [(cols + 2) * S, (rows + 3) * S];
  renderer.setSize(W, Hpx);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8578, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 1.35);
  sun.position.set(7, 10, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  scene.add(sun);
  const mats = {};
  const mat = (c) => mats[c] ??= new THREE.MeshPhysicalMaterial({ color: colors[c], roughness: 0.55, clearcoat: 0.15 });
  const stud = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 32);
  const model = new THREE.Group();
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; model.add(o); };
  [spec.base, spec.top].forEach((grid, level) => {
    const used = new Set();
    for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
      const c = grid[z][x];
      if (c === "." || used.has(x + "," + z)) continue;
      const free = (i, j) => grid[j]?.[i] === c && !used.has(i + "," + j);
      let w = 1, d = 1;
      while (w < 4 && free(x + w, z)) w++;
      if (free(x, z + 1) && [...Array(w).keys()].every((i) => free(x + i, z + 1))) d = 2;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) used.add((x + i) + "," + (z + j));
      const h = level ? H : H * 2.4;
      const y = level ? H * 2.4 + H / 2 : H * 1.2;
      add(new RoundedBoxGeometry(w - 0.025, h, d - 0.025, 2, 0.035), mat(c), x + w / 2 - cols / 2, y, z + d / 2 - rows / 2);
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        if (!level && spec.top[z + j][x + i] !== ".") continue;
        add(stud, mat(c), x + i + 0.5 - cols / 2, y + h / 2 + 0.11, z + j + 0.5 - rows / 2);
      }
    }
  });
  const oblique = new THREE.Group();
  oblique.matrix.set(1, LEAN, 0, 0,  0, 1, 0, 0,  0, -RISE, DEPTH, 0,  0, 0, 0, 1);
  oblique.matrixAutoUpdate = false;
  oblique.add(model);
  scene.add(oblique);
  const camera = new THREE.OrthographicCamera(-W / S / 2, W / S / 2, Hpx / S / 2, -Hpx / S / 2, 1, 100);
  camera.position.set(0, 40, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  // Trim to the brick: its left and bottom edges are then the footprint, which snaps to studs.
  const full = Object.assign(document.createElement("canvas"), { width: W, height: Hpx }).getContext("2d");
  full.drawImage(renderer.domElement, 0, 0);
  const { data } = full.getImageData(0, 0, W, Hpx);
  let [x0, y0, x1, y1] = [W, Hpx, 0, 0];
  for (let y = 0; y < Hpx; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 100) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const cut = Object.assign(document.createElement("canvas"), { width: x1 - x0 + 1, height: y1 - y0 + 1 });
  cut.getContext("2d").drawImage(full.canvas, -x0, -y0);
  return [cut.toDataURL("image/webp", 0.9), cut.width, cut.height];
};
</script>`;

const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.route("https://l/**", (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/") return route.fulfill({ contentType: "text/html", body: html });
  return route.fulfill({ contentType: "text/javascript", body: readFileSync(new URL("." + path, root)) });
});
await page.goto("https://l/");
await page.waitForFunction(() => window.render);
for (const [name, spec] of Object.entries(builds)) {
  const [data, width, height] = await page.evaluate((s) => window.render(s), spec);
  writeFileSync(new URL(`public/previews/bricks/${name}.webp`, root), Buffer.from(data.split(",")[1], "base64"));
  console.log(name, width, height);
}
await browser.close();
