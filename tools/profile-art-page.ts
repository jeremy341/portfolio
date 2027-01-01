// Runs in the browser for tools/profile-art.mjs: everything on my GitHub profile, built in 3D.
// My figure on a floating island, brick clouds, my name in bricks and a brick for each link.
// All of it is drawn without perspective, so the pieces can be put together later as flat
// pictures.
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/figtree";
import * as THREE from "three";
import { brick, figure, LETTERS, view } from "./figure-art-page";

const TURN = 0.2; // how far round to the right it is all seen from
const TILT = 0.47; // and from how far above
const INK = "#1b2a34";

/** A camera that far round and up, with this many pixels to a stud. */
function angled(width: number, height: number, stud: number, look: THREE.Vector3, turn = TURN, tilt = TILT) {
  const camera = new THREE.OrthographicCamera(-width / 2 / stud, width / 2 / stud, height / 2 / stud, -height / 2 / stud, 0.1, 300);
  camera.position.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(80).add(look);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  return camera;
}

const grid = (w: number, d: number) => {
  const studs: [number, number][] = [];
  for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) studs.push([x + 0.5, z + 0.5]);
  return studs;
};

/** A brick centred on (x, z), with its underside at y. */
function block(w: number, h: number, d: number, c: string, x: number, y: number, z: number, studs = grid(w, d)) {
  const made = brick(w, h, d, c, studs);
  made.position.set(x - w / 2, y, z + d / 2);
  return made;
}

/** A floating island: a baseplate, and earth under it that narrows to a point. */
function island(w: number, d: number, under: [number, number, number][]) {
  const group = new THREE.Group();
  group.add(block(w, 0.4, d, "#48a64a", 0, -0.4, 0));
  let y = -0.4;
  under.forEach(([wide, deep, high], i) => {
    y -= high;
    group.add(block(wide, high, deep, ["#b0794f", "#956040", "#7d4e32", "#663d26"][i], 0, y, 0, []));
  });
  return group;
}

// --- me ------------------------------------------------------------------------------
export const TURNS = 60;

async function makeSpin() {
  const { renderer, scene } = view(640, 760);
  const camera = angled(640, 760, 66, new THREE.Vector3(0, 0.75, 0), 0);
  const table = new THREE.Group();
  scene.add(table);
  table.add(island(6, 6, [[5, 5.6, 0.8], [3.6, 5, 0.8], [2.2, 4.4, 0.8], [1, 3.6, 0.8]]));
  const corners: [number, number, string][] = [[-2.5, 2.5, "red"], [2.5, 2.5, "blue"], [2.5, -2.5, "yellow"], [-2.5, -2.5, "white"]];
  for (const [x, z, colour] of corners) table.add(block(1, 0.5, 1, colour, x, 0, z));
  const { group, me } = await figure();
  group.position.y = 0.22; // on the studs
  table.add(group);

  return (f: number) => {
    const turned = f / TURNS;
    table.rotation.y = -TURN + Math.sin(turned * Math.PI * 2) * 0.2; // a gentle look left and right
    // A wave once each loop, while facing front.
    const near = Math.min(turned, 1 - turned); // of a loop, from facing front
    const up = THREE.MathUtils.smoothstep(0.2 - near, 0, 0.08);
    me.arms[1].rotation.x = up * (-2.5 + Math.sin(turned * Math.PI * 16) * 0.3); // as on the About page
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL();
  };
}
let spinFrames: ReturnType<typeof makeSpin> | undefined;
export const spin = async (f: number) => (await (spinFrames ??= makeSpin()))(f);

// --- the sky -------------------------------------------------------------------------
const CLOUDS: [number, number, number, number, number][][] = [
  // wide, deep, x, y, z of each brick
  [[8, 3, 0, 0, 0], [5, 3, -0.5, 1, 0], [2, 2, -1, 2, 0]],
  [[6, 2, 0, 0, 0], [3, 2, 0.5, 1, 0]],
  [[10, 3, 0, 0, 0], [4, 3, -2, 1, 0], [3, 2, 2.5, 1, 0], [2, 2, -2, 2, 0]],
];

export async function cloud(n: number) {
  const { renderer, scene } = view(520, 240);
  const camera = angled(520, 240, 38, new THREE.Vector3(0, 1.3, 0));
  for (const [w, d, x, y, z] of CLOUDS[n]) scene.add(block(w, 1, d, "#ffffff", x, y, z));
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL();
}

/** My name built in bricks, on a clear picture of its own. */
function nameBricks() {
  const { renderer, scene } = view(1060, 300, 14);
  const camera = angled(1060, 300, 45, new THREE.Vector3(0, 2.6, 0), 0.16, 0.36);
  let at = -10.5; // five letters and the gaps between them are 21 studs wide
  for (const [art, colour] of LETTERS) {
    const rows = art.split(" ");
    rows.forEach((row, r) => {
      for (const run of row.matchAll(/1+/g)) {
        const [from, w] = [run.index, run[0].length];
        const made = brick(w, 1, 1, colour, grid(w, 1).filter(([x]) => rows[r - 1]?.[from + Math.floor(x)] !== "1"));
        made.position.set(at + from, rows.length - 1 - r, 0.5);
        scene.add(made);
      }
    });
    at += rows[0].length + 1;
  }
  renderer.render(scene, camera);
  return renderer.domElement;
}
export const name = () => nameBricks().toDataURL();

/** My name in bricks, with who I am under it. */
export async function header() {
  await Promise.all(["800 64px 'Bricolage Grotesque Variable'", "500 36px 'Figtree Variable'"].map((font) => document.fonts.load(font)));
  const page = Object.assign(document.createElement("canvas"), { width: 1120, height: 540 });
  const pen = page.getContext("2d")!;
  pen.fillStyle = INK;
  const write = (words: string, y: number, font: string) => {
    pen.font = font;
    pen.fillText(words, 88, y);
  };
  write("hi, I'm", 74, "800 64px 'Bricolage Grotesque Variable'");
  // the bricks start where the words do
  pen.drawImage(nameBricks(), 40, 72);
  ["I like building stuff and I'm part of Hack Club", "(maintainer of the Workshops repo), and hoping", "to run my own YSWS, LOADOUT, soon."].forEach(
    (line, i) => write(line, 412 + i * 50, "500 38px 'Figtree Variable'"),
  );
  return page.toDataURL();
}

// --- the links -----------------------------------------------------------------------
/** A brick with a project's logo printed on its front. */
export async function link(logo: string, colour: string) {
  const { renderer, scene } = view(192, 216);
  const camera = angled(192, 216, 77, new THREE.Vector3(0, 1.12, 0), 0.28, 0.33);
  const picture = new Image();
  picture.src = logo;
  await picture.decode();
  const sheet = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
  sheet.getContext("2d")!.drawImage(picture, 0, 0, 512, 512);
  const print = new THREE.CanvasTexture(sheet);
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy = 8;

  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.72), new THREE.MeshBasicMaterial({ map: print, transparent: true, toneMapped: false }));
  decal.position.set(0, 1, 0.5);
  scene.add(block(2, 2, 1, colour, 0, 0, 0), decal);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL();
}
