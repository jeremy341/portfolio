// The 404 page: the number built from bricks, with me beside it. Knock it over and it builds
// itself again. Without 3D the plain number stays.
import * as THREE from "three";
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

  const figure = makeFigure(await loadShapes());
  figure.root.rotation.x = Math.PI;
  figure.root.scale.setScalar(1 / 20);
  figure.root.position.y = FEET / 20;
  const me = new THREE.Group();
  me.add(figure.root);
  me.position.set(14, 0, 2);
  me.rotation.y = -0.35;
  world.add(me);

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  stage.append(renderer.domElement);
  stage.classList.add("is-built");

  let time = -1; // since it was knocked over
  let turn = 0;
  let held = 0;
  const smash = () => {
    if (time >= 0 || !motionAllowed()) return;
    time = 0;
    held = 0;
    play("break");
    for (const p of pieces) {
      p.speed.set((p.home.x / 14) * 6 + (Math.random() - 0.5) * 8, 6 + Math.random() * 12, 2 + Math.random() * 9);
      p.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
    }
  };
  stage.addEventListener("click", smash);
  document.getElementById("nf-smash")?.addEventListener("click", smash);
  if (motionAllowed()) document.getElementById("nf-smash")?.removeAttribute("hidden");
  stage.addEventListener("pointermove", (event) => {
    const box = stage.getBoundingClientRect();
    turn = (event.clientX - box.left) / box.width - 0.5;
  });

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = stage;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Far enough for the whole plate, however narrow the page is.
    const far = Math.max(30, 20.5 / (Math.tan(THREE.MathUtils.degToRad(15)) * camera.aspect));
    camera.position.set(0, 4 + far * 0.28, far);
    camera.lookAt(0, 3.2, 0);
    camera.updateProjectionMatrix();
  }).observe(stage);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    world.rotation.y += (turn * 0.35 - world.rotation.y) * Math.min(1, dt * 5);
    figure.look[0].rotation.y += (turn * 0.9 - figure.look[0].rotation.y) * Math.min(1, dt * 5);
    for (const part of [figure.look[1], figure.look[2]]) part.rotation.y = figure.look[0].rotation.y;
    figure.face.show(time >= 0 && time < AWAY ? "surprised" : "rest", false, performance.now() / 1000);
    // Bricks move in held steps, the way a brick film does.
    held += dt;
    if (time >= 0 && held >= 1 / 15) {
      const step = held;
      held = 0;
      time += step;
      let settled = true;
      for (const p of pieces) {
        if (time < AWAY) {
          settled = false;
          p.speed.y -= 34 * step;
          p.mesh.position.addScaledVector(p.speed, step);
          if (p.mesh.position.y < 0) {
            p.mesh.position.y = 0;
            p.speed.multiplyScalar(0.35).setY(Math.abs(p.speed.y) * 0.25);
            p.spin.multiplyScalar(0.4);
          }
          p.mesh.rotation.x += p.spin.x * step;
          p.mesh.rotation.y += p.spin.y * step;
          p.mesh.rotation.z += p.spin.z * step;
        } else if (time < AWAY + p.row * 0.18) settled = false;
        else {
          // Back up from the bottom row.
          p.mesh.position.lerp(p.home, Math.min(1, step * 9));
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
