// What a master builder sees before building, as in The LEGO Movie: the bricks to use turn to
// lit glass, and each shows the number LEGO gives that part.
import * as THREE from "three";

const glass = (colour: string, glow: string) =>
  new THREE.MeshStandardMaterial({ color: colour, emissive: glow, emissiveIntensity: 0.85, roughness: 0.12, transparent: true, opacity: 0.82 });
let lit: [THREE.Material, THREE.Material] | undefined;

/** Turns a piece to glass; answers with what undoes it. */
export function light(piece: THREE.Object3D, gold: boolean) {
  lit ??= [glass("#6fc3ff", "#1668d8"), glass("#ffd35a", "#c87a00")];
  const own: [THREE.Mesh, THREE.Mesh["material"]][] = [];
  piece.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    own.push([part, part.material]);
    part.material = lit![gold ? 1 : 0];
  });
  return () => own.forEach(([part, material]) => (part.material = material));
}

const printed = new Map<string, THREE.SpriteMaterial>();
/** A part number to float beside its brick. */
export function label(number: string) {
  let ink = printed.get(number);
  if (!ink) {
    const page = document.createElement("canvas");
    page.width = 256;
    page.height = 80;
    const g = page.getContext("2d")!;
    g.font = "700 56px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "#0a3f9c";
    g.shadowBlur = 14;
    g.fillStyle = "#fff";
    for (let i = 0; i < 2; i++) g.fillText(number, 128, 42);
    const map = new THREE.CanvasTexture(page);
    map.colorSpace = THREE.SRGBColorSpace;
    printed.set(number, (ink = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false })));
  }
  const sprite = new THREE.Sprite(ink);
  sprite.scale.set(3.2, 1, 1);
  sprite.renderOrder = 3;
  return sprite;
}
