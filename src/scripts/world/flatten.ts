// A figure is moulded from many parts, each its own draw. For figures that are only ever posed,
// the parts that move together become one shape, with each part's colour kept in its corners.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const painted = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide });

const finishes = new Map<string, THREE.Material>();
/** The same finish as a part's own material, with the colour left to the corners. */
function finish(of: THREE.MeshStandardMaterial) {
  const gloss = of as THREE.MeshPhysicalMaterial;
  const key = [of.type, of.roughness, of.metalness, of.envMapIntensity, gloss.clearcoat, gloss.clearcoatRoughness, of.side, of.polygonOffset, of.polygonOffsetFactor].join();
  let made = finishes.get(key);
  if (!made) {
    const copy = of.clone() as THREE.MeshStandardMaterial;
    copy.color.set("#ffffff");
    copy.vertexColors = true;
    finishes.set(key, (made = copy));
  }
  return made;
}

/** `deep` joins the whole of something that never moves; otherwise each posed group is its own.
 *  `exact` keeps every finish apart, so that nothing looks any different: one shape a finish. */
export function flatten(root: THREE.Object3D, deep = false, exact = false) {
  const groups: THREE.Object3D[] = [];
  if (deep) groups.push(root);
  else root.traverse((o) => groups.push(o));
  root.updateMatrixWorld(true);
  const home = root.matrixWorld.clone().invert();
  for (const group of groups) {
    const found: THREE.Object3D[] = [];
    const look = (o: THREE.Object3D) => {
      if (o.userData.moves) return;
      found.push(o);
      if (deep) o.children.forEach(look);
    };
    group.children.forEach(look);
    const still = found.filter(
      (o): o is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> =>
        o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.visible && !o.children.length &&
        o.material instanceof THREE.MeshStandardMaterial && !o.material.map && !o.material.transparent,
    );
    const alike = new Map<THREE.Material, typeof still>();
    for (const mesh of still) {
      const as = exact ? finish(mesh.material) : painted;
      (alike.get(as) ?? alike.set(as, []).get(as)!).push(mesh);
    }
    for (const [material, same] of alike) {
      if (same.length < 2) continue;
      const shapes = same.map((mesh) => {
        const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        const shape = new THREE.BufferGeometry();
        shape.setAttribute("position", source.getAttribute("position"));
        shape.setAttribute("normal", source.getAttribute("normal"));
        shape.applyMatrix4(deep ? home.clone().multiply(mesh.matrixWorld) : (mesh.updateMatrix(), mesh.matrix));
        const { r, g, b } = mesh.material.color;
        const count = shape.getAttribute("position").count;
        const colours = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) colours.set([r, g, b], i * 3);
        shape.setAttribute("color", new THREE.BufferAttribute(colours, 3));
        return shape;
      });
      const merged = new THREE.Mesh(mergeGeometries(shapes), material);
      merged.castShadow = merged.receiveShadow = true;
      // For whoever asks what colours a limb is made of.
      merged.userData.colours = same.map((mesh) => mesh.material.color);
      for (const mesh of same) mesh.removeFromParent();
      group.add(merged);
    }
  }
}
