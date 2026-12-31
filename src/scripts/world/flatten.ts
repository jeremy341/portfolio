// A figure is moulded from many parts, each its own draw. For figures that are only ever posed,
// the parts that move together become one shape, with each part's colour kept in its corners.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const painted = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide });

/** `deep` joins the whole of something that never moves; otherwise each posed group is its own. */
export function flatten(root: THREE.Object3D, deep = false) {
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
    if (still.length < 2) continue;
    const shapes = still.map((mesh) => {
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
    const merged = new THREE.Mesh(mergeGeometries(shapes), painted);
    merged.castShadow = merged.receiveShadow = true;
    for (const mesh of still) mesh.removeFromParent();
    group.add(merged);
  }
}
