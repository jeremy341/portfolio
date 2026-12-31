// The brick figure: real minifigure part shapes (public/lego/parts.json), assembled at the
// same offsets as the real pieces. Units are LDraw units: 20 to a stud, -y is up, -z is front.
// Used on the About page and in the world on the home page.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeFace } from "./face";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Look } from "../lib/figure-look";

/** Height of the feet below the torso's origin, in LDraw units. */
export const FEET = 72;
/** From the hip axle to the soles. */
export const LEG = FEET - 44;

type Draw = (g: CanvasRenderingContext2D) => void;

function canvasTexture(width: number, height: number, draw: Draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** My puffer jacket, hanging open over a black hoodie. */
const drawJacket: Draw = (g) => {
  g.lineCap = g.lineJoin = "round";
  const stroke = (width: number, colour: string, points: [number, number][]) => {
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  // The hoodie shows where the zip is open.
  g.fillStyle = "#151517";
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(252, 0);
  g.lineTo(230, 320);
  g.lineTo(150, 320);
  g.fill();
  for (const [from, to] of [[128, 150], [252, 230]]) stroke(9, "#26262b", [[from, 0], [to, 320]]);
  stroke(5, "#9a9ca2", [[134, 12], [154, 312]]);
  // Drawstrings.
  stroke(8, "#8b8a90", [[172, 22], [168, 160]]);
  stroke(8, "#8b8a90", [[208, 22], [212, 148]]);
  // The quilting of the puffer, a seam and its shadow.
  for (const [y, left, right] of [[112, 137, 243], [212, 143, 237]]) {
    for (const [from, to] of [[4, left], [right, 376]]) {
      stroke(8, "rgba(10,10,14,.55)", [[from, y], [to, y + 4]]);
      stroke(4, "rgba(255,255,255,.22)", [[from, y - 7], [to, y - 3]]);
    }
  }
  stroke(10, "#2c2d32", [[0, 306], [150, 306]]);
  stroke(10, "#2c2d32", [[230, 306], [380, 306]]);
};

/** My own 88x31 button, for the back of the jacket. */
function button() {
  const texture = canvasTexture(88, 31, () => {});
  texture.magFilter = THREE.NearestFilter; // pixel art stays crisp
  const art = new Image();
  art.onload = () => {
    (texture.image as HTMLCanvasElement).getContext("2d")!.drawImage(art, 0, 0);
    texture.needsUpdate = true;
  };
  art.src = "/buttons/yoshi-jeremy.gif";
  return texture;
}

/** Splits a shape in two at a height, so one moulding can carry two colours. */
function splitAt(geometry: THREE.BufferGeometry, height: number) {
  const at = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const halves = [0, 1].map(() => ({ position: [] as number[], normal: [] as number[] }));
  for (let i = 0; i < at.count; i += 3) {
    const half = halves[(at.getY(i) + at.getY(i + 1) + at.getY(i + 2)) / 3 < height ? 0 : 1];
    for (let k = i; k < i + 3; k++) {
      half.position.push(at.getX(k), at.getY(k), at.getZ(k));
      half.normal.push(normal.getX(k), normal.getY(k), normal.getZ(k));
    }
  }
  return halves.map((half) => {
    const made = new THREE.BufferGeometry();
    made.setAttribute("position", new THREE.Float32BufferAttribute(half.position, 3));
    made.setAttribute("normal", new THREE.Float32BufferAttribute(half.normal, 3));
    return made;
  });
}

/** Black rectangular frames that wrap round the head, with arms running back to the ears. */
function glasses(material: THREE.Material) {
  const made = new THREE.Group();
  const onHead = (x: number, y: number, radius = 14.1) => new THREE.Vector3(x, y + 1.1, -Math.sqrt(radius * radius - x * x));
  const tube = (points: THREE.Vector3[], thickness: number, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.2);
    const piece = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, thickness, 8, closed), material);
    piece.castShadow = true;
    made.add(piece);
  };
  for (const side of [-1, 1]) {
    const corners = [[1.3, 6.4], [2.4, 5.6], [8.4, 5.6], [9.6, 6.6], [9.6, 10.8], [8.4, 11.9], [2.4, 11.9], [1.3, 10.8]];
    tube(corners.map(([x, y]) => onHead(x * side, y)), 0.62, true);
    const arm = [0.75, 1.05, 1.4, 1.72].map((angle) => new THREE.Vector3(Math.sin(angle) * 14.1 * side, 8.1, -Math.cos(angle) * 14.1));
    tube([onHead(9.6 * side, 6.9), ...arm], 0.55);
  }
  tube([onHead(-1.4, 7.4), onHead(0, 6.8, 14.3), onHead(1.4, 7.4)], 0.5);
  return made;
}

/** The shapes of my figure, or with "creator" the extra hairs and faces too. */
export async function loadShapes(creator = false) {
  const shapes: Record<string, THREE.BufferGeometry> = {};
  const files = creator ? ["parts", "creator"] : ["parts"];
  const packs = await Promise.all(files.map(async (file) => {
    const response = await fetch(`/lego/${file}.json`);
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()) as Record<string, string>;
  }));
  for (const [id, packed] of packs.flatMap(Object.entries)) {
    // Each shape is base64 of 16-bit coordinates in fiftieths of a unit.
    const ints = new Int16Array(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(ints, (v) => v / 50), 3));
    shapes[id] = toCreasedNormals(geometry, 0.6);
  }

  return shapes;
}

/** LDraw's colour numbers used in the printed faces. */
export const PRINT: Record<string, string> = { "0": "#141416", "6": "#583927", "15": "#f4f4f4", "70": "#582a12" };

/** The figure, with the groups that can be moved: me, or with a look a visitor's own.
 *  The caller turns it upright and scales it. */
export function makeFigure(shapes: Record<string, THREE.BufferGeometry>, custom: Look | null = null) {
  const coat = (made: THREE.MeshStandardMaterialParameters, gloss: number, rough = 0.2): THREE.MeshStandardMaterial =>
    new THREE.MeshPhysicalMaterial({ ...made, clearcoat: gloss, clearcoatRoughness: rough });
  const plastic = (color: string) => coat({ color, roughness: 0.3, side: THREE.DoubleSide }, 0.5);
  const skin = plastic(custom?.skin ?? "#aa7d55");
  // LEGO's own colours, as LDraw lists them.
  const black = plastic("#141416");
  const jacket = plastic(custom?.torso ?? "#43454a");
  const jeans = plastic(custom?.legs ?? "#141416");
  const white = plastic("#f4f4f4");
  const frames = plastic("#0b0b0c");
  const hairPlastic = coat({ color: custom?.hairColour ?? "#141211", roughness: 0.55, side: THREE.DoubleSide }, 0.15, 0);

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const made = new THREE.Group();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) => {
    const made = new THREE.Mesh(geometry, material);
    made.castShadow = made.receiveShadow = true;
    parent.add(made);
    return made;
  };
  const me = new THREE.Group();
  const legs: THREE.Group[] = [];
  const parts: { group: THREE.Group; home: THREE.Vector3; out: THREE.Vector3 }[] = [];
  /** A body part: where it sits, and how far it drifts when the figure is taken apart. */
  const part = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
    const made = group(me, x, y, z);
    parts.push({ group: made, home: made.position.clone(), out: new THREE.Vector3(x + dx, y + dy, z + dz) });
    return made;
  };
  const decal = (texture: THREE.Texture) =>
    coat({ map: texture, transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }, 0.5, 0);
  const torso = part(0, 0, 0, 0, -18, 0);
  const chest = custom?.print && shapes[custom.print] ? custom.print : "973";
  mesh(torso, shapes[chest], jacket);
  /** The other colours of a part, as printed on it. */
  const printed = (parent: THREE.Object3D, part: string) => {
    for (const [id, geometry] of Object.entries(shapes)) {
      if (!id.startsWith(`${part}:`)) continue;
      const ink = plastic(PRINT[id.split(":")[1]] ?? "#141416");
      ink.polygonOffset = true;
      ink.polygonOffsetFactor = -1;
      mesh(parent, geometry, ink);
    }
  };
  if (!custom) {
    const front = mesh(torso, new THREE.PlaneGeometry(37, 31), decal(canvasTexture(380, 320, drawJacket)));
    front.castShadow = false;
    front.position.set(0, 16, -10.15);
    front.rotation.x = Math.PI;
    // Cloth is less shiny than the rest, which keeps the black from reading as blue.
    const cloth = black.clone();
    cloth.roughness = 0.6;
    if (cloth instanceof THREE.MeshPhysicalMaterial) cloth.clearcoat = 0.1;
    cloth.envMapIntensity = 0.5;
    const hood = mesh(torso, shapes["15428"], cloth);
    hood.position.y = -5; // worn a little high, so that it covers only the top of the button
    const back = mesh(torso, new THREE.PlaneGeometry(31, 31 * (31 / 88)), decal(button()));
    back.castShadow = false;
    back.position.set(0, 25.5, 10.15);
    back.rotation.z = Math.PI;
  }
  const head = part(0, -24, 0, 0, -44, 0);
  const neck = group(head);
  const face = custom?.face ?? "3626bpsf";
  mesh(neck, shapes[face], skin);
  // The face is a print LEGO makes itself; each colour of it is a shape of its own, and its
  // brows, eyes and mouth can each be moved.
  const expression = makeFace(neck, shapes, face, (code) => {
    const ink = plastic(PRINT[code] ?? "#141416");
    ink.polygonOffset = true;
    ink.polygonOffsetFactor = -1;
    return ink;
  });
  if (chest !== "973") printed(torso, chest);
  const specs = group(part(0, -24, 0, 0, -44, -22));
  if (!custom || custom.glasses) specs.add(glasses(frames));
  const hair = group(part(0, -24, 0, 0, -74, 0));
  if (!custom) {
    // The sides are faded: skin shows through under the longer hair on top.
    const [top, sides] = splitAt(shapes["79688"], 5);
    mesh(hair, top, hairPlastic);
    mesh(hair, sides, plastic("#24140c"));
  } else if (shapes[custom.hair]) {
    mesh(hair, shapes[custom.hair], hairPlastic);
    printed(hair, custom.hair);
  }

  // The hand's wrist peg is longer than our thin-walled arm is deep, and would poke out at the
  // elbow, so it is cut short inside the sleeve.
  const stub = shapes["3820"].clone();
  const points = stub.getAttribute("position");
  for (let i = 0; i < points.count; i++) points.setZ(i, Math.min(points.getZ(i), 5));

  const arms: THREE.Group[] = [];
  const hands: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const swing = group(part(side * 15.55, 8, 0, side * 30, -18, 0));
    arms.push(swing);
    mesh(swing, shapes[side < 0 ? "3818" : "3819"], jacket).rotation.z = side < 0 ? 0.172 : -0.172;
    const hand = mesh(swing, stub, skin);
    const k = side < 0 ? 1 : -1;
    hand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().set(0.985, 0.123 * k, -0.12 * k, 0, -0.17 * k, 0.71, -0.696, 0, 0, 0.707, 0.707, 0, 0, 0, 0, 1),
    );
    hand.position.set(side * 8.15, 17.8, -10);
    hands.push(hand);
  }
  mesh(part(0, 32, 0, 0, -4, 0), shapes["3815"], jeans);
  for (const side of [-1, 1]) {
    const leg = part(0, 44, 0, side * 20, 8, 0);
    legs.push(leg);
    if (custom) {
      mesh(leg, shapes[side < 0 ? "3816" : "3817"], jeans);
      continue;
    }
    // Black sneakers moulded onto the legs, on a white sole.
    const [trousers, foot] = splitAt(shapes[side < 0 ? "3816" : "3817"], 18);
    mesh(leg, trousers, jeans);
    mesh(leg, foot, black);
    // The sole sits just above the studs, which would otherwise hide it.
    foot.computeBoundingBox();
    const { min, max } = foot.boundingBox!;
    // A rim, not a slab: the underside of a LEGO foot is open, and a slab showed through it.
    const [wide, deep, rim] = [max.x - min.x + 0.8, max.z - min.z + 0.8, 1.3];
    const bars = [-1, 1].flatMap((end) => [
      new THREE.BoxGeometry(wide, 2.4, rim).translate(0, 0, (end * (deep - rim)) / 2),
      new THREE.BoxGeometry(rim, 2.4, deep - rim * 2).translate((end * (wide - rim)) / 2, 0, 0),
    ]);
    const sole = mesh(leg, mergeGeometries(bars), white);
    sole.position.set((min.x + max.x) / 2, 22.8, (min.z + max.z) / 2);
  }

  // What can be picked in the creator: a click on any of these selects that slot.
  for (const piece of [hair]) piece.userData.slot = "hair";
  for (const piece of [head, specs]) piece.userData.slot = "face";
  torso.userData.slot = "top";
  for (const arm of arms) arm.userData.slot = "top";
  for (const { group: piece } of parts.slice(-3)) piece.userData.slot = "legs";

  return { root: me, parts, arms, hands, legs, look: [neck, hair, specs], face: expression, plastic, mesh, group };
}
