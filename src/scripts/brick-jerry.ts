// The brick figure: real minifigure part shapes (public/lego/parts.json), assembled at the
// same offsets as the real pieces. Units are LDraw units: 20 to a stud, -y is up, -z is front.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { motionAllowed } from "./motion";

const SCALE = 1 / 24;
/** Height of the feet below the torso's origin, in LDraw units. */
const FEET = 72;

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

/** My face: thick brows, black rectangular glasses, moustache and chin beard. */
const drawFace: Draw = (g) => {
  // A little wider than tall, so the face fills the head the way a printed one does.
  g.translate(256, 0);
  g.scale(1.2, 1);
  g.translate(-256, 0);
  g.lineCap = g.lineJoin = "round";
  const ink = "#120c0a";
  // Eyes, with the white showing a little so they read on brown skin.
  for (const x of [196, 316]) {
    g.fillStyle = "#f3ece6";
    g.beginPath();
    g.ellipse(x, 104, 23, 13, 0, 0, 7);
    g.fill();
    g.fillStyle = ink;
    g.beginPath();
    g.arc(x, 105, 12, 0, 7);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x + 4, 101, 3.5, 0, 7);
    g.fill();
  }
  g.strokeStyle = ink;
  g.lineWidth = 14;
  for (const [x, side] of [[196, -1], [316, 1]]) {
    g.beginPath();
    g.moveTo(x - side * 34, 60);
    g.quadraticCurveTo(x, 44, x + side * 36, 58);
    g.stroke();
  }
  // Glasses: two frames, the bridge and the arms running back to the ears.
  g.lineWidth = 9;
  for (const x of [150, 272]) {
    g.beginPath();
    g.roundRect(x, 76, 90, 58, 14);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(240, 92);
  g.quadraticCurveTo(256, 82, 272, 92);
  g.moveTo(150, 92);
  g.lineTo(40, 86);
  g.moveTo(362, 92);
  g.lineTo(472, 86);
  g.stroke();
  // Moustache, lips and chin beard.
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(216, 168);
  g.quadraticCurveTo(236, 152, 256, 158);
  g.quadraticCurveTo(276, 152, 296, 168);
  g.stroke();
  g.fillStyle = "#9b4f48";
  g.beginPath();
  g.moveTo(224, 178);
  g.quadraticCurveTo(256, 170, 290, 174);
  g.quadraticCurveTo(262, 204, 224, 178);
  g.fill();
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(222, 178);
  g.quadraticCurveTo(256, 184, 292, 173);
  g.stroke();
  g.fillStyle = ink;
  g.beginPath();
  g.moveTo(232, 214);
  g.quadraticCurveTo(256, 206, 280, 214);
  g.quadraticCurveTo(270, 246, 256, 246);
  g.quadraticCurveTo(242, 246, 232, 214);
  g.fill();
};

/** One repeat of the plaid on my hoodie. */
const drawPlaid: Draw = (g) => {
  g.fillStyle = "#bdbcb8";
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "rgba(20,18,18,.62)";
  g.fillRect(0, 0, 58, 128);
  g.fillRect(0, 0, 128, 58);
  g.fillStyle = "rgba(255,255,255,.28)";
  for (const at of [72, 92, 112]) {
    g.fillRect(at, 0, 4, 128);
    g.fillRect(0, at, 128, 4);
  }
};

/** The front of the hoodie: the shirt collar, zip, drawstrings and lettering. */
const drawHoodie: Draw = (g) => {
  g.lineCap = g.lineJoin = "round";
  const line = (width: number, colour: string, points: [number, number][]) => {
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  g.fillStyle = "#f2f1ee";
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(190, 86);
  g.lineTo(252, 0);
  g.fill();
  line(9, "#17151a", [[140, 0], [190, 70], [240, 0]]);
  line(7, "#17151a", [[190, 86], [190, 310]]);
  line(12, "#c9c9c6", [[190, 92], [190, 108]]);
  line(9, "#17151a", [[160, 50], [156, 190]]);
  line(9, "#17151a", [[220, 50], [224, 190]]);
  g.font = "900 92px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 12;
  g.strokeStyle = "#f2f1ee";
  g.fillStyle = "#231a17";
  for (const [letter, x] of [["G", 92], ["A", 192], ["P", 288]] as const) {
    g.strokeText(letter, x, 170);
    g.fillText(letter, x, 170);
  }
};

/** Wraps a flat pattern round a shape by projecting it along whichever side each face looks to. */
function withPattern(source: THREE.BufferGeometry, tile: number) {
  const geometry = source.clone();
  const at = geometry.getAttribute("position");
  const uv = new Float32Array(at.count * 2);
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const face = new THREE.Triangle();
  const normal = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 3) {
    corner.forEach((v, k) => v.fromBufferAttribute(at, i + k));
    face.set(corner[0], corner[1], corner[2]).getNormal(normal);
    const [x, y, z] = [Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)];
    corner.forEach((v, k) => {
      const flat = x > y && x > z ? [v.z, v.y] : y > z ? [v.x, v.z] : [v.x, v.y];
      uv.set([flat[0] / tile, flat[1] / tile], (i + k) * 2);
    });
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

export async function build(figure: HTMLElement) {
  const stage = figure.querySelector<HTMLElement>(".brick-stage")!;
  const response = await fetch("/lego/parts.json");
  if (!response.ok) throw new Error(String(response.status));
  const shapes: Record<string, THREE.BufferGeometry> = {};
  for (const [id, packed] of Object.entries((await response.json()) as Record<string, string>)) {
    // Each shape is base64 of 16-bit coordinates in fiftieths of a unit.
    const ints = new Int16Array(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0)).buffer);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(ints, (v) => v / 50), 3));
    shapes[id] = toCreasedNormals(geometry, 0.6);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8578, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.position.set(5, 10, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 8, bottom: -4 });
  scene.add(sun);

  const plastic = (color: string) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const skin = plastic("#7c503a");
  const plaid = canvasTexture(128, 128, drawPlaid);
  plaid.wrapS = plaid.wrapT = THREE.RepeatWrapping;
  const hoodie = plastic("#ffffff");
  hoodie.map = plaid;
  const trousers = plastic("#dedbd3");
  const shoe = plastic("#1b2a34");
  const hairPlastic = new THREE.MeshPhysicalMaterial({ color: "#141211", roughness: 0.55, clearcoat: 0.15, side: THREE.DoubleSide });
  const plate = plastic("#d8d0c0");

  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const made = new THREE.Group();
    made.position.set(x, y, z);
    parent.add(made);
    return made;
  };
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const made = new THREE.Mesh(geometry, material);
    made.castShadow = made.receiveShadow = true;
    parent.add(made);
    return made;
  };
  const upright = (y: number) => {
    const made = group(scene, 0, y, 0);
    made.rotation.x = Math.PI;
    made.scale.setScalar(SCALE);
    return made;
  };

  // A small studded baseplate, at the real stud spacing.
  const floor = upright(0);
  mesh(floor, new THREE.BoxGeometry(120, 8, 80), plate).position.y = 4;
  const stud = new THREE.CylinderGeometry(6, 6, 4, 24);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) mesh(floor, stud, plate).position.set(-50 + i * 20, -2, -30 + j * 20);

  const me = upright(FEET * SCALE + 0.02);
  const parts: { group: THREE.Group; home: THREE.Vector3; out: THREE.Vector3 }[] = [];
  /** A body part: where it sits, and how far it drifts when the figure is taken apart. */
  const part = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
    const made = group(me, x, y, z);
    parts.push({ group: made, home: made.position.clone(), out: new THREE.Vector3(x + dx, y + dy, z + dz) });
    return made;
  };
  const decal = (texture: THREE.Texture) =>
    new THREE.MeshPhysicalMaterial({ map: texture, transparent: true, roughness: 0.3, clearcoat: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const print = (parent: THREE.Object3D, width: number, height: number, texture: THREE.Texture, y: number, back = false) => {
    const made = mesh(parent, new THREE.PlaneGeometry(width, height), decal(texture));
    made.castShadow = false;
    made.position.set(0, y, back ? 10.15 : -10.15);
    made.rotation[back ? "z" : "x"] = Math.PI;
  };

  const torso = part(0, 0, 0, 0, -18, 0);
  mesh(torso, withPattern(shapes["973"], 15), hoodie);
  print(torso, 37, 31, canvasTexture(380, 320, drawHoodie), 16);
  // My 88x31 button, printed on the back.
  new THREE.TextureLoader().load("/buttons/yoshi-jeremy.gif", (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    print(torso, 29, (29 * 31) / 88, texture, 14, true);
  });

  const head = part(0, -24, 0, 0, -44, 0);
  const neck = group(head);
  mesh(neck, shapes["3626c"], skin);
  const face = mesh(neck, new THREE.CylinderGeometry(13.08, 13.08, 17, 48, 1, true, -1.25, 2.5), decal(canvasTexture(512, 256, drawFace)));
  face.castShadow = false;
  face.position.y = 10.5;
  face.rotation.x = Math.PI;
  const hair = group(part(0, -24, 0, 0, -74, 0));
  mesh(hair, shapes["7195"], hairPlastic);

  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const swing = group(part(side * 15.55, 8, 0, side * 30, -18, 0));
    arms.push(swing);
    mesh(swing, withPattern(shapes[side < 0 ? "3818" : "3819"], 15), hoodie).rotation.z = side < 0 ? 0.172 : -0.172;
    const hand = mesh(swing, shapes["3820"], skin);
    const k = side < 0 ? 1 : -1;
    hand.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().set(0.985, 0.123 * k, -0.12 * k, 0, -0.17 * k, 0.71, -0.696, 0, 0, 0.707, 0.707, 0, 0, 0, 0, 1),
    );
    hand.position.set(side * 8.15, 17.8, -10);
  }
  mesh(part(0, 32, 0, 0, -4, 0), shapes["3815"], trousers);
  for (const side of [-1, 1]) {
    const leg = part(0, 44, 0, side * 20, 8, 0);
    mesh(leg, shapes[side < 0 ? "3816" : "3817"], trousers);
    mesh(leg, new THREE.BoxGeometry(17.6, 6, 1), shoe).position.set(side * 10.5, 25, -10.8);
  }

  // Dragging turns the figure. The wheel and vertical swipes stay with the page.
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.9, maxPolarAngle: 1.5, autoRotateSpeed: 1 });
  renderer.domElement.style.touchAction = "pan-y";
  controls.autoRotate = motionAllowed();

  let apart = false;
  let distance = 13;
  let height = 2.1;
  let waving = 0;
  let turnTo: number | null = null;
  let pointer = 0;
  controls.target.set(0, height, 0);
  camera.position.set(0, height + 2.4, distance);
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
    turnTo = null;
  });
  stage.addEventListener("pointermove", (event) => {
    const box = stage.getBoundingClientRect();
    pointer = (event.clientX - box.left) / box.width - 0.5;
  });
  stage.addEventListener("pointerleave", () => (pointer = 0));

  const button = (name: string) => figure.querySelector<HTMLButtonElement>(`[data-brick-${name}]`)!;
  button("turn").addEventListener("click", () => {
    controls.autoRotate = false;
    turnTo = (turnTo ?? controls.getAzimuthalAngle()) + Math.PI;
  });
  button("apart").addEventListener("click", () => {
    apart = !apart;
    button("apart").setAttribute("aria-pressed", String(apart));
    controls.autoRotate = false;
    distance = apart ? 20 : 13;
    height = apart ? 3.3 : 2.1;
  });
  button("wave").addEventListener("click", () => (waving = 2.4));

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = stage;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  }).observe(stage);

  const clock = new THREE.Clock();
  const offset = new THREE.Vector3();
  const spot = new THREE.Spherical();
  const frame = () => {
    const delta = Math.min(clock.getDelta(), 0.05);
    const ease = motionAllowed() ? 1 - Math.exp(-delta * 6) : 1;
    for (const { group: piece, home, out } of parts) piece.position.lerp(apart ? out : home, ease);
    waving = Math.max(0, waving - delta);
    const raise = waving && !apart ? -2.5 + Math.sin(waving * 11) * 0.3 : 0;
    arms[1].rotation.x += (raise - arms[1].rotation.x) * ease;
    const look = apart || !motionAllowed() ? 0 : pointer * 0.7;
    for (const turned of [neck, hair]) turned.rotation.y += (look - turned.rotation.y) * ease;

    controls.target.y += (height - controls.target.y) * ease;
    spot.setFromVector3(offset.copy(camera.position).sub(controls.target));
    spot.radius += (distance - spot.radius) * ease;
    if (turnTo !== null) {
      const left = turnTo - spot.theta;
      // The shortest way round, since the angle wraps at half a turn.
      const short = Math.atan2(Math.sin(left), Math.cos(left));
      spot.theta += short * ease;
      if (Math.abs(short) < 0.01) turnTo = null;
    }
    camera.position.setFromSpherical(spot).add(controls.target);
    controls.update(delta);
    renderer.render(scene, camera);
  };

  // Only draws while the figure is on screen.
  new IntersectionObserver(([entry]) => {
    clock.getDelta();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(stage);
}
