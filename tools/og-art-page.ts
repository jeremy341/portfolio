// Runs in the browser for tools/og-card.mjs: the picture shown with a shared link, built from the
// site's own models like the one behind the loading screen, but laid out for a small card: my name
// big on the left, me on the right, and a line on what I do.
import "@fontsource-variable/bricolage-grotesque";
import * as THREE from "three";
import { letters } from "../src/scripts/brick-builds";
import { ui, type Lang } from "../src/lib/i18n";
import { FEET, loadShapes, makeFigure } from "../src/scripts/figure";
import { brickMesh, H, island, stage, type Place } from "../src/scripts/world/town";

const LINE: Record<Lang, string> = { en: "Computer engineering · ML · GPUs", de: "Computer Engineering · ML · GPUs" };
const INK = "#27333a";
const RED = "#cf2a1b";

/** Rows of colours, top first, laid as bricks of up to four studs. An empty string is a gap. */
function build(parent: THREE.Object3D, rows: string[][], x: number, y: number, z: number, deep = 2) {
  rows.forEach((row, r) => {
    const up = rows.length - 1 - r;
    for (let at = 0; at < row.length; ) {
      const colour = row[at];
      // joins are staggered from one course to the next, as a bricklayer would
      const most = at === 0 && up % 2 ? 2 : 4;
      let long = 1;
      while (long < most && row[at + long] === colour) long++;
      if (colour) brickMesh(parent, long, deep, colour).position.set(x + at + long / 2, y + up * H, z);
      at += long;
    }
  });
}

/** A word in the town's own brick lettering, seven courses of colours, "" between the strokes. */
function spell(word: string, colour: string, fill = "") {
  const rows: string[][] = Array.from({ length: 7 }, () => []);
  [...word].forEach((letter, n) => {
    rows.forEach((row, line) => {
      if (n) row.push(fill);
      row.push(...[...letters[letter][line]].map((ch) => (ch === "#" ? colour : fill)));
    });
  });
  return rows;
}

/** A smooth printed tile, as wide and high as asked, facing the front. */
function tile(text: string, w: number, h: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w * 80, height: h * 80 });
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = INK;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = "#fff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  let size = canvas.height * 0.68;
  do pen.font = `700 ${size--}px 'Bricolage Grotesque Variable'`;
  while (pen.measureText(text).width > canvas.width * 0.92);
  pen.fillText(text, canvas.width / 2, canvas.height * 0.53);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const side = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.42 });
  // the print is not lit, so that it stays as white as it can be
  const face = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const made = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), [side, side, side, side, face, side]);
  made.castShadow = true;
  return made;
}

type Pose = {
  high: number; // studs
  turn: number; // which way I face, from the camera round
  head?: number; // and my head, from my shoulders round
  lean?: number; // forwards
  arms: [forward: number, out: number][]; // 0 hangs down, -1.6 points ahead
  legs: [number, number];
  mood: "rest" | "happy" | "surprised" | "focused";
};

/** Me, posed, my feet at the origin of the group that comes back. */
async function figure(pose: Pose) {
  const me = makeFigure(await loadShapes());
  me.root.rotation.x = Math.PI;
  me.root.scale.setScalar(1 / 20);
  me.root.position.y = FEET / 20;
  const hero = new THREE.Group();
  hero.add(me.root);
  const tall = new THREE.Box3().setFromObject(hero).getSize(new THREE.Vector3()).y;
  hero.scale.setScalar(pose.high / tall);
  hero.rotation.set(pose.lean ?? 0, pose.turn, 0, "YXZ");
  me.arms.forEach((arm, i) => arm.rotation.set(pose.arms[i][0], 0, pose.arms[i][1]));
  me.legs.forEach((leg, i) => (leg.rotation.x = pose.legs[i]));
  for (const part of me.look) part.rotation.y = -(pose.head ?? 0); // the figure hangs upside down
  me.face.show(pose.mood, false, 0);
  return { hero, hands: me.hands };
}

type Thrown = [x: number, y: number, z: number, w: number, d: number, colour: string, tip: number, turn: number];
function throwBricks(scene: THREE.Scene, thrown: Thrown[]) {
  for (const [x, y, z, w, d, colour, tip, turn] of thrown) {
    const brick = brickMesh(scene, w, d, colour);
    brick.position.set(x, y, z);
    brick.rotation.set(tip, turn, tip * 0.6);
  }
}

/** The spot, that far back, which shows at this pixel of the 1200x630 card. */
type At = (px: number, py: number, z: number) => THREE.Vector3;

/** One of the town's houses, lifted out and set down with its door to the front. */
function house(scene: THREE.Scene, place: Place, at: THREE.Vector3, size = 1) {
  const middle = place.box.getCenter(new THREE.Vector3());
  const towards = place.door.clone().sub(middle);
  const holder = new THREE.Group();
  holder.position.copy(at);
  holder.scale.setScalar(size);
  holder.rotation.y = -Math.atan2(towards.x, towards.z);
  place.group.position.set(-middle.x, 0, -middle.z);
  place.group.visible = true;
  holder.add(place.group);
  scene.add(holder);
}

const titles = (lang: Lang) => {
  const { nav, world } = ui[lang];
  const names: Record<string, string> = { work: nav.work, blog: nav.writing, about: nav.about, wardrobe: world.wardrobe, visitors: world.visitors, certificates: nav.certificates, arcade: world.arcade };
  return (id: string) => names[id] ?? id;
};

/** The town: my name going up as a wall, and me about to put in the last of it. */
async function town(scene: THREE.Scene, lang: Lang) {
  const { studsFor, things, places } = island(scene, titles(lang), 12);
  // The wall at the back would say the name twice, and whatever is near would be in the way.
  for (const [id, thing] of things) if (id.startsWith("name") || (thing.z1 > 4 && thing.x0 < 46 && thing.x1 > -46)) thing.hide();
  // The houses gather round, where the card shows them.
  for (const place of places) place.group.visible = false;
  const set: [string, number, number][] = [["about", 14, -34], ["blog", 30, -16], ["work", -50, -30], ["arcade", 30, -52], ["wardrobe", 40, 4]];
  for (const [id, x, z] of set) house(scene, places.find((p) => p.id === id)!, new THREE.Vector3(x, 0, z));

  const name = spell("JEREMY", INK, "white");
  const wide = name[0].length;
  // the second line ends where the first does, so that its last letter is within my reach
  const second = spell("DARKO", RED, "white").map((row) => [...Array<string>(wide - row.length).fill("white"), ...row]);
  const course = (colour: string) => Array<string>(wide).fill(colour);
  const rows = [course("white"), ...name, course("white"), ...second, course("white"), course("tan"), course("tan"), course("tan")]
    .map((row) => (row[0] === "tan" ? ["tan", ...row, "tan"] : ["white", ...row, "white"]));
  // one piece of the O is still to be put in
  const end = rows[0].length - 2;
  for (const r of [10, 11]) rows[r][end] = rows[r][end + 1] = "";
  const left = -33;
  const front = 20;
  build(scene, rows, left, 0, front - 1);
  const line = tile(LINE[lang], wide - 3, 3);
  line.position.set(left + rows[0].length / 2, H * 1.5, front + 0.2);
  scene.add(line);

  // a few bricks to stand on
  const foot = left + rows[0].length + 5.5;
  ([[6, 4, "blue", 0], [5, 4, "white", -0.4], [4, 4, "yellow", -0.8]] as const).forEach(([w, d, colour, dx], i) => brickMesh(scene, w, d, colour).position.set(foot + dx, i * H, front + 2));

  const me = await figure({ high: 14, turn: -0.95, head: 0.85, arms: [[-1.05, 0.06], [-1.05, -0.06]], legs: [0, 0], mood: "happy" });
  me.hero.position.set(foot - 0.8, H * 3, front + 2);
  scene.add(me.hero);
  // the piece that is missing, held out towards its place
  me.hero.updateMatrixWorld(true);
  const [near, far] = me.hands.map((hand) => new THREE.Box3().setFromObject(hand).getCenter(new THREE.Vector3()));
  const ahead = new THREE.Vector3(Math.sin(-0.95), 0, Math.cos(-0.95));
  const piece = brickMesh(scene, 6, 2, RED, H * 2);
  piece.position.copy(near).add(far).multiplyScalar(0.5).addScaledVector(ahead, 1.1);
  piece.position.y -= 0.6;
  piece.rotation.set(0, Math.atan2(-(far.z - near.z), far.x - near.x), 0.05);

  throwBricks(scene, [
    [foot + 9, 0, front + 5, 2, 4, "red", 0, 0.9], [foot + 8, H, front + 5, 2, 2, "white", 0, 0.5], [foot + 6, 0, front + 10, 2, 4, "yellow", 0, -0.3],
    [-30, 0, front + 8, 2, 2, "yellow", 0, -0.4], [-14, 0, front + 9, 2, 4, "red", 0, 0.35], [2, 0, front + 10, 2, 2, "blue", 0, -0.4],
  ]);
  return studsFor;
}

/** A floating island: a baseplate, and earth under it that narrows towards the bottom. */
function floating(parent: THREE.Object3D, w: number, d: number, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  brickMesh(group, w, d, "#48a64a", H / 3).position.y = -H / 3;
  ["#b0794f", "#956040", "#7d4e32", "#663d26"].forEach((colour, i) => {
    const across = Math.max(2, Math.round(w * [0.82, 0.62, 0.42, 0.22][i]));
    const back = Math.max(2, Math.round(d * [0.85, 0.7, 0.55, 0.4][i]));
    brickMesh(group, across, back, colour, H).position.y = -H / 3 - H * (i + 1);
  });
  return group;
}

function cloud(scene: THREE.Scene, x: number, y: number, z: number, size: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(size);
  scene.add(group);
  for (const [w, d, dx, dy] of [[8, 3, 0, 0], [5, 3, -0.5, H], [2, 2, -1, H * 2]]) brickMesh(group, w, d, "#ffffff", H).position.set(dx, dy, 0);
}

/** The sky: my name afloat, and me riding past it on a brick. */
async function sky(scene: THREE.Scene, lang: Lang, at: At) {
  // Two of the town's houses, each on an island of its own far off.
  const { places } = island(new THREE.Scene(), titles(lang), 12);
  const far: [string, number, number, number, number][] = [["about", 700, 138, -45, 0.85], ["blog", 1090, 575, -30, 0.9]];
  for (const [id, px, py, z, size] of far) {
    const spot = at(px, py, z);
    floating(scene, 15, 11, spot.x, spot.y, spot.z);
    house(scene, places.find((p) => p.id === id)!, spot, size);
  }

  const name = spell("JEREMY", INK);
  const wide = name[0].length;
  const second = spell("DARKO", RED).map((row) => [...row, ...Array<string>(wide - row.length).fill("")]);
  const left = -34;
  build(scene, [...name, Array<string>(wide).fill("#f7ce33"), ...second], left, 0, 20);
  // it all stands on one long brick, which says what I do
  const line = tile(LINE[lang], wide + 1, 4.2);
  line.scale.z = 5;
  line.position.set(left + wide / 2, -2.1, 20);
  scene.add(line);

  // me, riding: the board and I tip together
  const ride = new THREE.Group();
  ride.position.copy(at(930, 420, 30));
  ride.rotation.set(0.1, 0.18, -0.2);
  scene.add(ride);
  brickMesh(ride, 14, 5, "#cf2a1b", 1.5).position.y = -1.5;
  const me = await figure({ high: 15, turn: -0.95, head: 0.75, lean: 0.16, arms: [[0.7, 0.75], [-1.7, -0.5]], legs: [-0.34, 0.3], mood: "happy" });
  me.hero.position.set(0.5, 0.1, 0);
  ride.add(me.hero);

  // what the board leaves behind it, smaller as it goes
  const trail: [number, number, number, number, string, number, number][] = [
    [1075, 420, 2, 2, "#f7ce33", 0.5, 0.6], [1125, 365, 2, 2, "#0a62c9", -0.6, 0.9], [1165, 300, 1, 2, "#26894a", 0.8, -0.4],
    [1120, 240, 1, 1, "#ffffff", -0.5, 0.5], [1180, 200, 1, 1, "#cf2a1b", 0.4, 1.1], [1140, 465, 1, 1, "#ffffff", 0.7, -0.7],
  ];
  for (const [px, py, w, d, colour, tip, turn] of trail) {
    const spot = at(px, py, 26);
    throwBricks(scene, [[spot.x, spot.y, spot.z, w, d, colour, tip, turn]]);
  }
  const clouds: [number, number, number, number][] = [[120, 70, -25, 1.2], [420, 45, -15, 0.8], [1060, 75, -20, 1.1], [790, 545, 12, 1.4], [120, 600, 8, 1.3], [470, 610, -5, 1], [905, 615, 5, 0.9]];
  for (const [px, py, z, size] of clouds) {
    const spot = at(px, py, z);
    cloud(scene, spot.x, spot.y, spot.z, size);
  }
  return undefined;
}

export async function draw(kind: "town" | "sky", lang: Lang, width: number, height: number) {
  await document.fonts.load("700 100px 'Bricolage Grotesque Variable'");
  const holder = document.createElement("div");
  holder.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px`;
  document.body.replaceChildren(holder);
  const scene = new THREE.Scene();
  const { renderer, camera } = stage(scene, holder);
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  // where to look, how many studs fit across there, and how far down
  const { look, wide, tilt } = kind === "town" ? { look: new THREE.Vector3(-7, 11, 20), wide: 66, tilt: 0.27 } : { look: new THREE.Vector3(-1, 6.5, 20), wide: 74, tilt: 0.14 };
  camera.fov = 30;
  camera.aspect = width / height;
  // far enough back that this many studs fit across
  const away = wide / camera.aspect / 2 / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, Math.sin(tilt), Math.cos(tilt)).multiplyScalar(away).add(look);
  camera.lookAt(look);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const at: At = (px, py, z) => {
    ray.setFromCamera(new THREE.Vector2(px / 600 - 1, 1 - py / 315), camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3())!;
  };
  const studsFor = kind === "town" ? await town(scene, lang) : await sky(scene, lang, at);
  studsFor?.(height / Math.tan(THREE.MathUtils.degToRad(15)));
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/webp", 0.95);
}
