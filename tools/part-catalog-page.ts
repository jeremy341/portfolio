// Runs in the browser for tools/part-catalog.mjs: draws one small picture per part.
import * as THREE from "three";
import { loadPart, palette } from "../src/scripts/ldraw";

const SIZE = 144;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x70706a, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(3, 5, 6);
scene.add(sun);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000);
const MAIN = { face: "#f2cd37", top: "#c9ccd1", hair: "#4a4a50" };
let colours: Record<string, string> | undefined;

async function draw(numbers: string[], category: keyof typeof MAIN, columns: number, back = false) {
  colours ??= await palette();
  const sheet = document.createElement("canvas");
  sheet.width = columns * SIZE;
  sheet.height = Math.ceil(numbers.length / columns) * SIZE;
  const paint = sheet.getContext("2d")!;
  for (const [i, number] of numbers.entries()) {
    const part = await loadPart(number);
    if (!part) continue;
    const model = new THREE.Group();
    for (const [code, geometry] of part.colours) {
      const material = new THREE.MeshStandardMaterial({
        color: code === "16" ? MAIN[category] : (colours[code] ?? "#141416"),
        roughness: 0.45, side: THREE.DoubleSide, polygonOffset: code !== "16", polygonOffsetFactor: -1,
      });
      model.add(new THREE.Mesh(geometry, material));
    }
    model.rotation.x = Math.PI;
    const turned = new THREE.Group().add(model);
    turned.rotation.y = (category === "hair" ? -0.55 : -0.25) + (back ? Math.PI : 0);
    const box = new THREE.Box3().setFromObject(turned);
    const centre = box.getCenter(new THREE.Vector3());
    const half = Math.max(...box.getSize(new THREE.Vector3()).toArray().slice(0, 2)) / 2 * 1.06;
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half });
    camera.updateProjectionMatrix();
    camera.position.set(centre.x, centre.y, 1500);
    scene.add(turned);
    renderer.render(scene, camera);
    paint.drawImage(renderer.domElement, (i % columns) * SIZE, Math.floor(i / columns) * SIZE);
    scene.remove(turned);
    turned.traverse((node) => {
      const mesh = node as THREE.Mesh;
      mesh.geometry?.dispose();
      (mesh.material as THREE.Material | undefined)?.dispose();
    });
  }
  return sheet.toDataURL("image/webp", 0.82);
}
Object.assign(window, { draw });
