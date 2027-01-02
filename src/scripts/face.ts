// A face that moves the way a brick film's does: the printed features are swapped and nudged in
// held poses, never stretched like rubber. At rest it is exactly the LEGO print on the head.
import * as THREE from "three";

export type Mood = "rest" | "happy" | "surprised" | "focused";
export interface Face {
  /** Call on each pose. `time` is in seconds. */
  show(mood: Mood, talking: boolean, time: number): void;
}

const HEAD = 13.14; // radius of the print, just proud of the head

/** The separate marks of one printed colour: triangles that share a corner belong together. */
function marks(geometry: THREE.BufferGeometry) {
  const at = geometry.getAttribute("position");
  const count = at.count / 3;
  const parent = Array.from({ length: count }, (_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const seen = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    const key = `${Math.round(at.getX(i) * 5)},${Math.round(at.getY(i) * 5)},${Math.round(at.getZ(i) * 5)}`;
    const other = seen.get(key);
    if (other === undefined) seen.set(key, (i / 3) | 0);
    else parent[root((i / 3) | 0)] = root(other);
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const list = groups.get(root(i)) ?? [];
    list.push(i);
    groups.set(root(i), list);
  }
  const normal = geometry.getAttribute("normal");
  return [...groups.values()].map((triangles) => {
    const position: number[] = [];
    const normals: number[] = [];
    for (const t of triangles)
      for (let k = t * 3; k < t * 3 + 3; k++) {
        position.push(at.getX(k), at.getY(k), at.getZ(k));
        normals.push(normal.getX(k), normal.getY(k), normal.getZ(k));
      }
    const piece = new THREE.BufferGeometry();
    piece.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    piece.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    piece.computeBoundingBox();
    return piece;
  });
}

/** A mark drawn on the round of the head, between a top and a bottom edge (y points down). */
function patch(width: number, top: (u: number) => number, bottom: (u: number) => number, radius = HEAD) {
  const points: number[] = [];
  const steps = 14;
  const corner = (u: number, y: number) => {
    const x = (u * width) / 2;
    return [x, y, -Math.sqrt(radius * radius - x * x)];
  };
  for (let i = 0; i < steps; i++) {
    const [a, b] = [(i / steps) * 2 - 1, ((i + 1) / steps) * 2 - 1];
    points.push(...corner(a, top(a)), ...corner(a, bottom(a)), ...corner(b, bottom(b)));
    points.push(...corner(a, top(a)), ...corner(b, bottom(b)), ...corner(b, top(b)));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function makeFace(
  neck: THREE.Object3D,
  shapes: Record<string, THREE.BufferGeometry>,
  id: string,
  ink: (code: string) => THREE.Material,
): Face {
  const eyes: THREE.Group[] = [];
  const brows: THREE.Group[] = [];
  const lips: THREE.Object3D[] = [];
  const sides = new Map<number, { geometry: THREE.BufferGeometry; material: THREE.Material }[]>();
  const holder = (centre: THREE.Vector3) => {
    const group = new THREE.Group();
    group.position.copy(centre);
    neck.add(group);
    return group;
  };
  const fill = (group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry.translate(-group.position.x, -group.position.y, -group.position.z), material);
    mesh.castShadow = false;
    group.add(mesh);
    return mesh;
  };
  for (const [key, geometry] of Object.entries(shapes)) {
    if (!key.startsWith(`${id}:`)) continue;
    const material = ink(key.split(":")[1]);
    for (const mark of marks(geometry)) {
      const box = mark.boundingBox!;
      const centre = box.getCenter(new THREE.Vector3());
      const wide = box.max.x - box.min.x;
      // Anything large is hair, a beard or glasses, and stays as printed.
      if (wide <= 9 && centre.y < 8.9 && wide > 2.5) {
        const brow = holder(centre);
        fill(brow, mark, material);
        brows.push(brow);
      } else if (wide <= 9 && centre.y >= 8.5 && centre.y < 12) {
        const side = Math.sign(centre.x);
        sides.set(side, [...(sides.get(side) ?? []), { geometry: mark, material }]);
      } else {
        const mesh = new THREE.Mesh(mark, material);
        neck.add(mesh);
        if (wide <= 11 && centre.y >= 12.5) (mesh.userData.moves = true), lips.push(mesh);
      }
    }
  }
  // An eye and its glint close together.
  for (const parts of sides.values()) {
    const box = new THREE.Box3();
    for (const part of parts) box.union(part.geometry.boundingBox!);
    const eye = holder(box.getCenter(new THREE.Vector3()));
    for (const part of parts) fill(eye, part.geometry, part.material);
    eyes.push(eye);
  }

  // The mouths that get swapped in.
  const dark = new THREE.MeshBasicMaterial({ color: "#2a1210", side: THREE.DoubleSide });
  const teeth = new THREE.MeshBasicMaterial({ color: "#f4f4f4", side: THREE.DoubleSide });
  const mouth = (...pieces: [THREE.BufferGeometry, THREE.Material][]) => {
    const group = new THREE.Group();
    for (const [geometry, material] of pieces) group.add(new THREE.Mesh(geometry, material));
    group.visible = false;
    neck.add(group);
    return group;
  };
  const round = (u: number) => Math.sqrt(Math.max(0, 1 - u * u));
  const open = [1.2, 2.4, 3.6].map((tall) =>
    mouth([patch(4.6, (u) => 14.9 - tall * 0.35 * round(u), (u) => 14.9 + tall * 0.65 * round(u)), dark]),
  );
  const grin = mouth(
    [patch(7.6, () => 13.9, (u) => 13.9 + 4 * round(u)), dark],
    [patch(6.4, () => 14.2, (u) => 14.2 + 1.1 * round(u), HEAD + 0.04), teeth],
  );
  const oh = mouth([patch(3.4, (u) => 15.2 - 1.9 * round(u), (u) => 15.2 + 1.9 * round(u)), dark]);

  const TALK = [1, 2, 0, 2, 1, -1]; // which open mouth, or shut
  let blinkAt = 1 + Math.random() * 3;
  return {
    show(mood, talking, time) {
      if (time > blinkAt + 0.16) blinkAt = time + 1.8 + Math.random() * 3.5;
      const blinking = time >= blinkAt && mood !== "surprised";
      for (const eye of eyes) eye.scale.setScalar(mood === "surprised" ? 1.25 : 1).setY(blinking ? 0.15 : mood === "surprised" ? 1.3 : 1);
      for (const brow of brows) {
        const side = Math.sign(brow.position.x);
        brow.userData.home ??= brow.position.y;
        brow.position.y = brow.userData.home + (mood === "surprised" ? -1.3 : mood === "happy" ? -0.6 : mood === "focused" ? 0.4 : 0);
        brow.rotation.z = mood === "focused" ? -side * 0.22 : 0;
      }
      const word = talking ? TALK[Math.floor(time * 9) % TALK.length] : -1;
      const swap = word >= 0 ? open[word] : talking ? null : mood === "happy" ? grin : mood === "surprised" ? oh : null;
      for (const shape of [...open, grin, oh]) shape.visible = shape === swap;
      for (const lip of lips) lip.visible = !swap;
    },
  };
}
