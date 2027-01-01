// Runs in the browser for tools/figure-art.mjs: my figure in 3D, as the frames of the 88x31
// button. tools/profile-art-page.ts builds my GitHub profile from the same bricks, and lends
// the button its clouds and my name.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { FEET, loadShapes, makeFigure } from "../src/scripts/figure";

export const COLOURS = { red: "#d02a20", yellow: "#f7c921", blue: "#1268d6", green: "#2a9a48", white: "#f4f4f0", grass: "#48a64a" };
type Colour = keyof typeof COLOURS;

const materials = new Map<string, THREE.Material>();
/** One of the colours above by name, or any other. */
export const plastic = (c: string) => {
  let made = materials.get(c);
  if (!made) materials.set(c, (made = new THREE.MeshStandardMaterial({ color: COLOURS[c as Colour] ?? c, roughness: 0.34 })));
  return made;
};

/** A brick from its lower left front corner, reaching back, with studs where asked. */
export function brick(w: number, h: number, d: number, c: string, studs: [number, number][], radius = 0.3, height = 0.22) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(w - 0.04, h - 0.04, d - 0.04, 2, 0.07), plastic(c));
  body.position.set(w / 2, h / 2, -d / 2);
  group.add(body);
  const stud = new THREE.CylinderGeometry(radius, radius, height, 24);
  for (const [x, z] of studs) {
    const made = new THREE.Mesh(stud, plastic(c));
    made.position.set(x, h + height / 2 - 0.02, -z);
    group.add(made);
  }
  group.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return group;
}

/** A picture to draw on, lit like the town, with shadows that reach this far. */
export function view(width: number, height: number, reach = 9) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d897c, 1.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(8, 16, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 80 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7);
  fill.position.set(-8, 6, 14);
  scene.add(fill);
  return { renderer, scene };
}

const shapes = loadShapes();
/** My figure, feet on the ground, facing +z. */
export async function figure() {
  const me = makeFigure(await shapes);
  me.root.rotation.x = Math.PI;
  me.root.scale.setScalar(1 / 20);
  me.root.position.y = FEET / 20;
  const group = new THREE.Group();
  group.add(me.root);
  return { group, me };
}

// --- the 88x31 button -------------------------------------------------------------
export const LETTERS: [string, Colour][] = [
  ["001 001 001 101 111", "red"], ["111 100 110 100 111", "yellow"], ["1111 1001 1111 1010 1011", "blue"],
  ["1111 1001 1111 1010 1011", "green"], ["101 101 111 010 010", "red"],
];
export const FRAMES = 48;

// My head and shoulders, close enough for my glasses, with a wave once a loop.
async function makeButton() {
  const { renderer, scene } = view(680, 620);
  const camera = new THREE.OrthographicCamera(-1.55, 1.55, 1.413, -1.413, 0.1, 200);
  const look = new THREE.Vector3(0.14, 4.12, 0);
  camera.position.set(0, Math.sin(0.08), Math.cos(0.08)).multiplyScalar(40).add(look);
  camera.lookAt(look);
  const { group, me } = await figure();
  scene.add(group);
  // Lit from the front as well: a face this small has to be bright to read.
  const front = new THREE.DirectionalLight(0xfff1e0, 1.6);
  front.position.set(-3, 5, 20);
  scene.add(front);
  return (f: number) => {
    const turned = f / FRAMES;
    group.rotation.y = Math.sin(turned * Math.PI * 2) * 0.16;
    const near = Math.min(turned, 1 - turned); // of a loop, from facing front
    const up = THREE.MathUtils.smoothstep(0.24 - near, 0, 0.07);
    me.arms[1].rotation.set(up * -2.85, 0, up * (-0.28 + Math.sin(turned * Math.PI * 16) * 0.2));
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL();
  };
}
let buttonFrames: ReturnType<typeof makeButton> | undefined;
export const button = async (f: number) => (await (buttonFrames ??= makeButton()))(f);
