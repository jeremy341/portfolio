// The 404 page: the number built from bricks, one piece short, with me looking for it. Put the
// piece back and it is whole; knock it over and it builds itself again. Without 3D the plain number stays.
import * as THREE from "three";
import { idle } from "./idle";
import { play } from "./brick-sound";
import { FEET, loadShapes, makeFigure } from "./figure";
import { motionAllowed } from "./motion";
import { PLATE } from "./world/layout";
import { brickMesh, H } from "./world/town";

// Each stroke overlaps the row above or below, so the number could really be built.
const FOUR = ["...###..", "..####..", ".##.##..", "##..##..", "########", "....##..", "....##.."];
const NIL = [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."];
const DIGITS: [string[], string, number][] = [[FOUR, "red", -13], [NIL, "yellow", -3], [FOUR, "blue", 5]];
const AWAY = 2.2; // seconds the pieces lie about before they come back

interface Piece {
  mesh: THREE.Group;
  home: THREE.Vector3;
  speed: THREE.Vector3;
  spin: THREE.Vector3;
  row: number;
}

async function start(stage: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8d897c", 1.8));
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  sun.position.set(12, 24, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
  scene.add(sun);
  const world = new THREE.Group();
  scene.add(world);
  brickMesh(world, 36, 10, "green", PLATE).position.y = -PLATE;

  const pieces: Piece[] = [];
  for (const [grid, colour, left] of DIGITS)
    [...grid].reverse().forEach((line, row) => {
      for (const run of line.matchAll(/#+/g))
        for (let at = 0; at < run[0].length; at += 4) {
          const long = Math.min(4, run[0].length - at);
          const mesh = brickMesh(world, long, 2, colour);
          mesh.position.set(left + run.index + at + long / 2, row * H, 0);
          pieces.push({ mesh, home: mesh.position.clone(), speed: new THREE.Vector3(), spin: new THREE.Vector3(), row });
        }
    });

  // The top of the nought is missing: it lies out in front, and its place is marked.
  const missing = pieces.find((p) => p.row === 6 && p.home.x > -3 && p.home.x < 5)!;
  const slot = missing.home.clone();
  const lying = new THREE.Vector3(-7, 0, 4);
  missing.mesh.position.copy(lying);
  missing.mesh.rotation.y = 0.5;
  const ghost = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(4, H, 2).translate(0, H / 2, 0)),
    new THREE.LineDashedMaterial({ color: "#1b2a34", dashSize: 0.35, gapSize: 0.25 }),
  );
  ghost.computeLineDistances();
  ghost.position.copy(slot);
  world.add(ghost);
  let placed = false;
  let flying = -1; // since the piece set off for its gap

  const figure = makeFigure(await loadShapes());
  figure.root.rotation.x = Math.PI;
  figure.root.scale.setScalar(1 / 20);
  figure.root.position.y = FEET / 20;
  const me = new THREE.Group();
  me.add(figure.root);
  me.position.set(14, 0, 3);
  me.rotation.y = -0.35;
  world.add(me);

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  stage.append(renderer.domElement);
  stage.classList.add("is-built");

  const words = JSON.parse(document.getElementById("nf-strings")!.textContent!)[document.documentElement.lang === "de" ? "de" : "en"];
  const hint = document.getElementById("nf-hint")!;
  const button = (id: string) => document.getElementById(id)!;
  hint.textContent = words.hint;
  hint.hidden = false;
  button("nf-place").hidden = false;

  let time = -1; // since it was knocked over
  let turn = 0;
  let held = 0;
  let cheer = 0; // seconds of celebrating left
  const smash = () => {
    if (time >= 0 || flying >= 0 || !motionAllowed()) return;
    time = 0;
    held = 0;
    play("break");
    for (const p of pieces) {
      if (p === missing && !placed) continue;
      p.speed.set((p.home.x / 14) * 6 + (Math.random() - 0.5) * 8, 6 + Math.random() * 12, 2 + Math.random() * 9);
      p.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
    }
  };
  const fixed = () => {
    placed = true;
    flying = -1;
    cheer = 3;
    missing.mesh.position.copy(slot);
    missing.mesh.rotation.set(0, 0, 0);
    ghost.visible = false;
    play("snap");
    for (let i = 0; i < 6; i++) play("snap", 0.4, 0.2 + i * 0.12, 1 + i * 0.1);
    hint.textContent = words.fixed;
    button("nf-place").hidden = true;
    button("nf-home").hidden = false;
    if (motionAllowed()) button("nf-smash").hidden = false;
  };
  const from = new THREE.Vector3();
  const place = () => {
    if (placed || flying >= 0) return;
    from.copy(missing.mesh.position);
    flying = 0;
    if (!motionAllowed()) fixed();
  };
  button("nf-place").addEventListener("click", place);
  button("nf-smash").addEventListener("click", smash);
  if (motionAllowed()) button("nf-smash").hidden = false;

  // The loose brick can be dragged along the face of the number; anywhere else knocks it over.
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const face = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const spot = new THREE.Vector3();
  let dragged: { x: number; y: number } | null = null;
  const aim = (event: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    ray.setFromCamera(pointer, camera);
  };
  stage.addEventListener("pointerdown", (event) => {
    aim(event);
    if (!placed && flying < 0 && ray.intersectObject(missing.mesh, true).length) {
      dragged = { x: event.clientX, y: event.clientY };
      stage.setPointerCapture(event.pointerId);
      play("pick", 0.8);
    } else smash();
  });
  stage.addEventListener("pointermove", (event) => {
    const box = stage.getBoundingClientRect();
    turn = (event.clientX - box.left) / box.width - 0.5;
    if (!dragged) return;
    aim(event);
    if (ray.ray.intersectPlane(face, spot)) {
      missing.mesh.position.set(spot.x, Math.max(0, spot.y - H / 2), 0);
      missing.mesh.rotation.y = 0;
    }
  });
  const drop = (event: PointerEvent) => {
    if (!dragged) return;
    const moved = Math.hypot(event.clientX - dragged.x, event.clientY - dragged.y);
    dragged = null;
    // A click sends it home by itself; a drag has to end near the gap.
    if (moved < 6 || missing.mesh.position.distanceTo(slot) < 2.6) place();
    else (missing.mesh.position.copy(lying), (missing.mesh.rotation.y = 0.5));
  };
  stage.addEventListener("pointerup", drop);
  stage.addEventListener("pointercancel", drop);

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = stage;
    // Enlarged by the stylesheet on a big screen, it is drawn with that many more pixels.
    const zoom = (stage as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio * zoom, 3));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Far enough for the whole plate, however narrow the page is.
    const far = Math.max(30, 20.5 / (Math.tan(THREE.MathUtils.degToRad(15)) * camera.aspect));
    camera.position.set(0, 4 + far * 0.28, far);
    camera.lookAt(0, 3.2, 0);
    camera.updateProjectionMatrix();
  }).observe(stage);

  const clock = new THREE.Clock();
  const still = idle(30);
  renderer.setAnimationLoop((time) => {
    if (still(time)) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    world.rotation.y += (turn * 0.35 - world.rotation.y) * Math.min(1, dt * 5);
    figure.look[0].rotation.y += (turn * 0.9 - figure.look[0].rotation.y) * Math.min(1, dt * 5);
    for (const part of [figure.look[1], figure.look[2]]) part.rotation.y = figure.look[0].rotation.y;
    const now = performance.now() / 1000;
    cheer = Math.max(0, cheer - dt);
    figure.face.show(time >= 0 && time < AWAY ? "surprised" : cheer > 0 ? "happy" : placed ? "rest" : "focused", false, now);
    // While the piece is missing I pace about looking for it; once it is back, I cheer.
    const calm = !motionAllowed();
    const pacing = !placed && !calm && time < 0;
    const step = Math.floor(now * 12) / 12;
    const goal = pacing ? 14 - (1 - Math.cos(step * 0.7)) * 5 : 14;
    const walking = Math.abs(goal - me.position.x) > 0.02;
    const swing = walking ? Math.sin(step * 9) * 0.5 : 0;
    figure.legs.forEach((leg, i) => (leg.rotation.x = i ? -swing : swing));
    figure.arms.forEach((arm, i) => (arm.rotation.x = cheer > 0 ? -2.6 + (Math.floor(now * 6) % 2 === i ? 0.3 : 0) : i ? swing : -swing));
    me.rotation.y = walking ? (goal < me.position.x ? -1.3 : 1.3) : -0.35;
    me.position.x = walking ? me.position.x + THREE.MathUtils.clamp(goal - me.position.x, -dt * 4, dt * 4) : goal;
    if (flying >= 0) {
      flying += dt;
      const part = Math.min(1, Math.floor(flying * 15) / 15 / 0.7);
      missing.mesh.position.lerpVectors(from, slot, part);
      missing.mesh.position.y += Math.sin(part * Math.PI) * 5;
      missing.mesh.rotation.set(0, (1 - part) * 0.5, part * Math.PI * 2);
      if (part === 1) fixed();
    }
    // Bricks move in held steps, the way a brick film does.
    held += dt;
    if (time >= 0 && held >= 1 / 15) {
      const tick = held;
      held = 0;
      time += tick;
      let settled = true;
      for (const p of pieces) {
        if (p === missing && !placed) continue;
        if (time < AWAY) {
          settled = false;
          p.speed.y -= 34 * tick;
          p.mesh.position.addScaledVector(p.speed, tick);
          if (p.mesh.position.y < 0) {
            p.mesh.position.y = 0;
            p.speed.multiplyScalar(0.35).setY(Math.abs(p.speed.y) * 0.25);
            p.spin.multiplyScalar(0.4);
          }
          p.mesh.rotation.x += p.spin.x * tick;
          p.mesh.rotation.y += p.spin.y * tick;
          p.mesh.rotation.z += p.spin.z * tick;
        } else if (time < AWAY + p.row * 0.18) settled = false;
        else {
          // Back up from the bottom row.
          p.mesh.position.lerp(p.home, Math.min(1, tick * 9));
          p.mesh.rotation.set(p.mesh.rotation.x * 0.45, p.mesh.rotation.y * 0.45, p.mesh.rotation.z * 0.45);
          if (p.mesh.position.distanceTo(p.home) > 0.05) settled = false;
          else if (p.mesh.position.distanceTo(p.home) > 0) (p.mesh.position.copy(p.home), p.mesh.rotation.set(0, 0, 0), play("snap", 0.25, 0, 0.9 + p.row * 0.06));
        }
      }
      if (settled && time > AWAY) time = -1;
    }
    renderer.render(scene, camera);
  });
}

const stage = document.getElementById("nf-stage");
if (stage) void start(stage).catch(() => {}); // the number in type stays
