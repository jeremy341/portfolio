// The find, shown off: the skateboard model on a little brick scene of its own, turning.
import * as THREE from "three";
import { motionAllowed } from "../motion";
import { brickMesh, H } from "./town";

export function showcase(stage: HTMLElement, model: THREE.Object3D) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#7b8794", 2.2));
  const sun = new THREE.DirectionalLight("#ffffff", 1.8);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const turntable = new THREE.Group();
  scene.add(turntable);
  // Something as big as the whole PC gets a wider plate to itself.
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const big = Math.max(size.x, size.z) > 6;
  brickMesh(turntable, big ? 10 : 8, big ? 10 : 8, "green").position.y = -H;
  // A few bricks around the edge, clear of the model.
  if (!big) for (const [x, level, z, w, d, colour] of [
    [-3, 0, -3, 2, 2, "red"], [-3, 1, -3, 2, 2, "yellow"], [3, 0, -2, 2, 4, "blue"], [-2.5, 0, 3, 3, 2, "yellow"],
  ] as [number, number, number, number, number, "red" | "yellow" | "blue"][])
    brickMesh(turntable, w, d, colour).position.set(x, level * H, z);

  const board = model.clone(true);
  board.position.set(0, 0.2, 0); // wheels on top of the studs
  board.rotation.set(0, Math.PI / 4, 0);
  board.visible = true;
  turntable.add(board);

  const { clientWidth: width, clientHeight: height } = stage; // unaffected by the banner popping in
  renderer.setSize(width, height);
  const camera = new THREE.PerspectiveCamera(28, width / height, 0.1, 200);
  camera.position.set(0, 10, 16.5).multiplyScalar(big ? 1.35 : 1);
  camera.lookAt(0, big ? 2.4 : 0.4, 0);

  turntable.rotation.y = 0.5;
  const clock = new THREE.Clock();
  if (motionAllowed())
    renderer.setAnimationLoop(() => {
      turntable.rotation.y += Math.min(clock.getDelta(), 0.05) * 1.6;
      renderer.render(scene, camera);
    });
  else renderer.render(scene, camera);

  /** Frees the drawing context once the banner has gone. */
  return () => {
    renderer.setAnimationLoop(null);
    renderer.dispose();
    renderer.forceContextLoss();
    stage.replaceChildren();
  };
}
