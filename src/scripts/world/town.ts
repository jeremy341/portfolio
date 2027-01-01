// The brick town, drawn: an island with a house for each section, shared by the walkable world
// and the diorama. Where the bricks go is in layout.ts.
import * as THREE from "three";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hollow, studded, STUD } from "../bricks";
import { H, PLATE, SIZE, layout, studCells, type Brick, partOf } from "./layout";
import { fromDistances, SIDES } from "./stud-detail";
import { buried, sealedStuds, studKey, type Side } from "./hidden";
import type { Thing } from "./smash";

export { H, SIZE, NAME_Z } from "./layout";

const C: Record<string, string> = {
  black: "#27333a", grey: "#a6abae", dark: "#646e72", white: "#f6f5f0", red: "#cf2a1b", blue: "#0a62c9",
  yellow: "#f7ce33", green: "#26894a", grass: "#4b9f4a", sky: "#8fd0f5", tan: "#d9bb7b", brown: "#6b4a32", glass: "#aee3ec",
};

// Bricks sit flush, with no gap. The bevel on their edges is what shows where one ends and the
// next begins: barely there on the ground, a little more on the houses so each brick reads.
const EDGE = 0.025;
const HOUSE_EDGE = 0.085;

// How far to turn a shape that falls towards +z so that it falls to the named side.
const TURN = { "+z": 0, "-z": Math.PI, "+x": Math.PI / 2, "-x": -Math.PI / 2, ridge: 0, "ridge-z": Math.PI / 2 };

/** A sloped roof brick: one row is flat, with studs, and the other falls away. */
function slopeShape(w: number, h: number, kind: NonNullable<Brick["slope"]>) {
  const side = new THREE.Shape();
  const points: [number, number][] =
    kind.startsWith("ridge") ? [[0, 0], [2, 0], [2, 0.2], [1, h * 0.7], [0, 0.2]] : [[0, 0], [2, 0], [2, 0.25], [1, h], [0, h]];
  points.forEach(([z, y], i) => (i ? side.lineTo(z, y) : side.moveTo(z, y)));
  const geometry = new THREE.ExtrudeGeometry(side, { depth: w - EDGE, bevelEnabled: false });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate((w - EDGE) / 2, -h / 2, -1);
  geometry.rotateY(TURN[kind]);
  return geometry;
}

/** A brick's body in 44 triangles that is shaded as a rounded one (300) would be: each corner
 *  of a face faces the way the face does, so the light runs smoothly round the edge. */
function chamfered(w: number, h: number, d: number, e: number) {
  const corners: THREE.Vector3[] = [];
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        const [a, b, c] = [(x * w) / 2, (y * h) / 2, (z * d) / 2];
        corners.push(new THREE.Vector3(a, b - y * e, c - z * e), new THREE.Vector3(a - x * e, b, c - z * e), new THREE.Vector3(a - x * e, b - y * e, c));
      }
  const body = new ConvexGeometry(corners);
  const at = body.getAttribute("position");
  const normal = body.getAttribute("normal");
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    if (Math.abs(Math.abs(x) - w / 2) < 1e-4) normal.setXYZ(i, Math.sign(x), 0, 0);
    else if (Math.abs(Math.abs(y) - h / 2) < 1e-4) normal.setXYZ(i, 0, Math.sign(y), 0);
    else normal.setXYZ(i, 0, 0, Math.sign(z));
  }
  return body;
}

const boxes = new Map<string, THREE.BufferGeometry>();
const shape = (b: Brick, edge: number) => {
  const key = `${b.w},${b.h},${b.d},${b.slope},${edge}`;
  let g = boxes.get(key);
  if (!g) boxes.set(key, (g = b.slope ? slopeShape(b.slope.endsWith("x") || b.slope === "ridge-z" ? b.d : b.w, b.h, b.slope) : chamfered(b.w, b.h, b.d, edge)));
  return g;
};
// Studs are round to the eye at any distance: many sides up close, fewer where a stud is only a
// few pixels across. The underside is never seen.
function peg(sides: number) {
  const g = new THREE.CylinderGeometry(STUD.radius, STUD.radius, STUD.height, sides);
  // The wall as it is, and the top as a fan from one edge: two triangles fewer, same circle.
  const rim = (sides + 1) * 2 + sides; // where the top's outline starts, after the wall and centres
  const top = Array.from({ length: sides - 2 }, (_, i) => [rim, rim + i + 1, rim + i + 2]).flat();
  g.index = new THREE.BufferAttribute(Uint16Array.from([...g.index!.array.slice(0, g.groups[0].count), ...top]), 1);
  // Top and side are one draw: the side takes its colour from a plain corner of the stamp.
  const uv = g.getAttribute("uv");
  for (let i = 0; i < (sides + 1) * 2; i++) uv.setXY(i, 0.03, 0.03);
  g.clearGroups();
  return g;
}
const stud = peg(24);
const rounds = SIDES.map(peg); // for the ground, where the roundness follows the size on screen
const CHUNK = 24; // studs are drawn a patch at a time, so those out of view are skipped

const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
/** A brick's body where it stands, its colour in its corners, ready to be joined to others. */
function baked(b: Brick, edge: number, hidden: Side[]) {
  const whole = shape(b, edge);
  const source = whole.index ? whole.toNonIndexed() : whole;
  const made = new THREE.BufferGeometry();
  const position = source.getAttribute("position");
  const normal = source.getAttribute("normal");
  // A face pressed against a neighbour is left out: the triangles that lie flat in its plane.
  const half = [b.w / 2, b.h / 2, b.d / 2];
  const keep: number[] = [];
  for (let i = 0; i < position.count; i += 3) {
    const gone = hidden.some(({ axis, way }) => [0, 1, 2].every((k) => Math.abs(position.getComponent(i + k, axis) - way * half[axis]) < 1e-4));
    if (!gone) keep.push(i, i + 1, i + 2);
  }
  const taken = (from: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) =>
    new THREE.Float32BufferAttribute(keep.flatMap((i) => [from.getX(i), from.getY(i), from.getZ(i)]), 3);
  made.setAttribute("position", taken(position));
  made.setAttribute("normal", taken(normal));
  made.translate(b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2);
  const { r, g, b: blue } = new THREE.Color(C[b.c] ?? b.c);
  const count = made.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([r, g, blue], i * 3);
  made.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return made;
}

type Spot = { at: THREE.Vector3; of?: string; c: string };
type Ref = { mesh: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 };

/** One brick of the town as a mesh of its own, where it stands. */
function pieceOf(b: Brick, edge: number) {
  const material = plastic(b.c) as THREE.MeshStandardMaterial;
  const piece = new THREE.Mesh(shape(b, edge), material);
  piece.position.set(b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2);
  piece.castShadow = piece.receiveShadow = true;
  piece.userData.part = partOf(b); // the number LEGO gives it
  const cells = studCells(b);
  if (cells.length) {
    const tops = new THREE.InstancedMesh(stud, studded(material)[1], cells.length);
    const at = new THREE.Matrix4();
    cells.forEach(([x, z], i) => tops.setMatrixAt(i, at.makeTranslation(x + 0.5 - piece.position.x, b.h / 2 + STUD.height / 2, z + 0.5 - piece.position.z)));
    tops.castShadow = true;
    piece.add(tops);
  }
  return piece;
}

/** Draws each colour and shape once, and leaves out studs that something sits on. `refs` notes
 *  which drawn copies belong to what, so that one thing can be taken out again. */
function draw(parent: THREE.Object3D, list: Brick[], edge = EDGE, refs?: Map<string, Ref[]>, cover: Brick[] = [], patches?: THREE.LOD[], sealed?: Set<string>, within?: THREE.Object3D) {
  const group = new THREE.Group();
  parent.add(group);
  const taken = new Set<string>();
  list = list.filter((b) => b.part !== "4162"); // the signs are drawn with their lettering
  for (const b of [...list, ...cover])
    for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) taken.add(`${b.x + i},${b.y.toFixed(1)},${b.z + j}`);
  const kinds = new Map<string, Brick[]>();
  const studs = new Map<string, Spot[]>();
  const shut: Spot[] = [];
  const push = <T,>(map: Map<string, T[]>, key: string, value: T) => (map.get(key) ?? map.set(key, []).get(key)!).push(value);
  // What can never come apart is one shape per patch; only what can is drawn brick by brick.
  const fixed = new Map<string, THREE.BufferGeometry[]>();
  for (const b of list) {
    if (b.of && refs) push(kinds, `${b.w},${b.h},${b.d},${b.slope}`, b);
    else push(fixed, `${Math.floor(b.x / 48)},${Math.floor(b.z / 48)}`, baked(b, edge, buried(b, list)));
    for (const [x, z] of studCells(b)) {
      if (taken.has(`${x},${(b.y + b.h).toFixed(1)},${z}`)) continue;
      // Shut in while the door is: drawn apart, and only shown when it opens.
      if (!b.of && sealed?.has(studKey(x, b.y + b.h, z))) {
        shut.push({ at: new THREE.Vector3(x + 0.5, b.y + b.h + STUD.height / 2, z + 0.5), c: b.c });
        continue;
      }
      push(studs, `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`, { at: new THREE.Vector3(x + 0.5, b.y + b.h + STUD.height / 2, z + 0.5), of: b.of, c: b.c });
    }
  }
  const matrix = new THREE.Matrix4();
  const colour = new THREE.Color();
  // One white plastic for them all; each copy carries its own colour.
  const white = plastic("#ffffff") as THREE.MeshStandardMaterial;
  const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], list: Spot[]) => {
    const m = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(({ at, of, c }, i) => {
      matrix.makeTranslation(at.x, at.y, at.z);
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, colour.set(C[c] ?? c));
      if (of && refs) push(refs, of, { mesh: m, index: i, matrix: matrix.clone() });
    });
    m.receiveShadow = true;
    m.userData.still = true;
    return m;
  };
  for (const [, same] of kinds) {
    const b = same[0];
    const m = instanced(shape(b, edge), white, same.map((k) => ({ at: new THREE.Vector3(k.x + k.w / 2, k.y + k.h / 2, k.z + k.d / 2), of: k.of, c: k.c })));
    m.castShadow = true;
    group.add(m);
  }
  for (const [, shapes] of fixed) {
    const m = new THREE.Mesh(mergeGeometries(shapes), painted);
    m.castShadow = m.receiveShadow = true;
    m.userData.still = true;
    group.add(m);
    for (const shape of shapes) shape.dispose();
  }
  // Studs cast no shadows: at this size they are barely seen, and there are thousands.
  for (const [, at] of studs) {
    if (!patches) {
      const built = instanced(stud, studded(white)[1], at);
      built.castShadow = true;
      group.add(built);
      continue;
    }
    // The ground's studs change to a plainer circle further off, where it looks the same.
    const centre = at.reduce((sum, s) => sum.add(s.at), new THREE.Vector3()).divideScalar(at.length);
    const patch = new THREE.LOD();
    patch.position.copy(centre);
    for (const geometry of rounds) {
      const studsThere = instanced(geometry, studded(white)[1], at);
      studsThere.position.copy(centre).negate();
      patch.addLevel(studsThere, 0, 0.05); // how far off is set once the screen is known
    }
    patches.push(patch);
    group.add(patch);
  }
  if (shut.length) (within ?? group).add(instanced(stud, studded(white)[1], shut));
  return group;
}

const materials = new Map<string, THREE.Material>();
export function plastic(c: string) {
  let m = materials.get(c);
  if (!m) materials.set(c, (m = new THREE.MeshStandardMaterial({ color: C[c] ?? c, roughness: 0.42 })));
  return m;
}

function sign(text: string, w: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w * 80;
  canvas.height = 80;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#1b2a34";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#fff";
  g.font = "800 60px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, canvas.width / 2, 43);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map });
  const side = plastic("black");
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, PLATE), [side, side, side, side, face, side]);
  m.castShadow = true;
  return m;
}

export type Place = { id: string; box: THREE.Box3; group: THREE.Group; door: THREE.Vector3; hinge: THREE.Group; inside: THREE.Group };
export type Title = (id: string) => string;
/** A brick that can be carried about. x and z are its back left corner, y its bottom. */
export type Loose = { group: THREE.Group; x: number; y: number; z: number; w: number; d: number };

/** A brick that can be moved about: hollow underneath, as a real one is, with stamped studs.
 *  Its origin is the middle of its bottom face. */
/** One brick on its own, or with a height of PLATE a plate. */
const moulded = new Map<string, THREE.BufferGeometry>();
/** Shell and studs as one shape, so a loose brick is one draw. The shell takes its colour from
 *  the same plain corner of the stamp as the sides of the studs. */
function looseShape(w: number, d: number, h: number) {
  const key = `${w},${d},${h}`;
  let made = moulded.get(key);
  if (!made) {
    const shell = hollow(w, h, d).translate(0, h / 2, 0);
    const uv = shell.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.03, 0.03);
    // That corner is a light grey, not white: the walls are brightened by as much, to match.
    const lift = 1 / new THREE.Color("#ececec").r;
    shell.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(uv.count * 3).fill(lift), 3));
    const tops = Array.from({ length: w * d }, (_, i) =>
      stud.toNonIndexed().translate((i % w) + 0.5 - w / 2, h + STUD.height / 2, Math.floor(i / w) + 0.5 - d / 2));
    for (const top of tops) top.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(top.getAttribute("position").count * 3).fill(1), 3));
    moulded.set(key, (made = mergeGeometries([shell, ...tops])));
    shell.dispose();
    for (const top of tops) top.dispose();
  }
  return made;
}

const looses = new Map<string, THREE.Material>();
function looseMaterial(c: string) {
  let made = looses.get(c);
  if (!made) {
    made = studded(plastic(c) as THREE.MeshStandardMaterial)[1].clone();
    (made as THREE.MeshStandardMaterial).vertexColors = true;
    looses.set(c, made);
  }
  return made;
}

export function brickMesh(parent: THREE.Object3D, w: number, d: number, c: string, h = H) {
  const group = new THREE.Group();
  parent.add(group);
  const brick = new THREE.Mesh(looseShape(w, d, h), looseMaterial(c));
  brick.castShadow = brick.receiveShadow = true;
  group.add(brick);
  return group;
}

export function island(scene: THREE.Scene, titles: Title, seed?: number) {
  const { ground, bricks, houses, loose: lying } = layout(seed);
  // The ground is drawn as one baseplate, with no joins. Its studs under paths and floors are
  // never seen. (The plates in `ground` are what the layout's checks build on.)
  const baseplate: Brick = { x: -SIZE.x, y: -PLATE, z: -SIZE.z, w: SIZE.x * 2, h: PLATE, d: SIZE.z * 2, c: ground[0].c, studs: true };
  const patches: THREE.LOD[] = [];
  const sealed = sealedStuds(bricks);
  const floor = draw(scene, [baseplate], EDGE, undefined, bricks.filter((b) => !b.of && b.y === 0 && !b.fit), patches);
  // Drawn after what stands on it, so the graphics chip needn't colour the ground that's covered.
  for (const child of floor.children) if (child instanceof THREE.Mesh && !(child instanceof THREE.InstancedMesh)) child.renderOrder = 1;
  /** Gives the ground's studs the roundness that a screen of this scale can show. */
  const studsFor = (scale: number) => {
    const from = fromDistances(scale);
    for (const patch of patches) patch.levels.forEach((level, i) => (level.distance = from[i]));
  };
  // Each house gets its own group, so that pointing at it can be told apart.
  const places: Place[] = [];
  const refs = new Map<string, Ref[]>();
  const rest = new Set(bricks);
  for (const { id, x, z, w, d, top, face } of houses) {
    const own = bricks.filter((b) => b.x >= x - 1 && b.x + b.w <= x + w + 1 && b.z >= z - 1 && b.z + b.d <= z + d + 1);
    for (const b of own) rest.delete(b);
    const group = new THREE.Group();
    scene.add(group);
    const inside = new THREE.Group();
    inside.visible = false;
    group.add(inside);
    draw(group, own.filter((b) => !b.door), HOUSE_EDGE, refs, [], undefined, sealed, inside);
    // The door swings about its left edge, as seen from outside.
    const leaf = own.filter((b) => b.door);
    const hinge = new THREE.Group();
    const low = (at: "x" | "z") => Math.min(...leaf.map((b) => b[at]));
    const high = (at: "x" | "z") => Math.max(...leaf.map((b) => b[at] + (at === "x" ? b.w : b.d)));
    hinge.position.set(face === "-x" ? high("x") : low("x"), 0, face === "+x" ? high("z") : low("z"));
    const swinging = draw(hinge, leaf, HOUSE_EDGE, refs);
    swinging.position.copy(hinge.position).negate();
    swinging.traverse((o) => (o.userData.still = false)); // it swings
    group.add(hinge);
    const board = sign(titles(id).toUpperCase(), 8);
    // Which way is out, and the middle of the front face.
    const [ox, oz] = face === "+z" ? [0, 1] : [face === "+x" ? 1 : -1, 0];
    const front = new THREE.Vector3(x + w / 2 + (ox * w) / 2, 0, z + d / 2 + (oz * d) / 2);
    board.position.set(front.x + (ox * PLATE) / 2, PLATE + H * 6.5, front.z + (oz * PLATE) / 2);
    board.rotation.y = Math.atan2(ox, oz);
    group.add(board);
    const door = front.clone().add(new THREE.Vector3(ox * 2.5, 0, oz * 2.5));
    places.push({ id, group, door, hinge, inside, box: new THREE.Box3(new THREE.Vector3(x - 0.5, 0, z - 0.5), new THREE.Vector3(x + w + 0.5, top, z + d + 0.5)) });
  }
  draw(scene, [...rest], EDGE, refs);

  // Everything that can be smashed, which is everything built but the houses, as one thing each.
  const parts = new Map<string, Brick[]>();
  for (const b of bricks) if (b.of) (parts.get(b.of) ?? parts.set(b.of, []).get(b.of)!).push(b);
  const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  const things = new Map<string, Thing>();
  for (const [id, mine] of parts) {
    const set = (whole: boolean) => {
      for (const { mesh, index, matrix } of refs.get(id) ?? []) {
        mesh.setMatrixAt(index, whole ? matrix : nothing);
        mesh.instanceMatrix.needsUpdate = true;
      }
      scene.userData.stale = true; // its shadow is part of the still ones
    };
    things.set(id, {
      x0: Math.min(...mine.map((b) => b.x)), x1: Math.max(...mine.map((b) => b.x + b.w)),
      z0: Math.min(...mine.map((b) => b.z)), z1: Math.max(...mine.map((b) => b.z + b.d)),
      hide: () => set(false),
      show: () => set(true),
      pieces() {
        return mine.map((b) => pieceOf(b, id.startsWith("name") ? HOUSE_EDGE : EDGE));
      },
    });
  }

  const loose: Loose[] = lying.map(([x, z, w, d, c]) => {
    const group = brickMesh(scene, w, d, c);
    group.position.set(x + w / 2, 0, z + d / 2);
    return { group, x, y: 0, z, w, d };
  });
  return { places, loose, things, studsFor };
}

export function stage(scene: THREE.Scene, holder: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  holder.prepend(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  scene.background = new THREE.Color("#bfe3f5");
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d897c, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(30, 60, 35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, far: 250 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.8);
  fill.position.set(-10, 12, 60);
  scene.add(fill);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 800);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = holder;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(holder);
  resize();
  return { renderer, camera, resize };
}

