// Runs in the browser for tools/loading-art.mjs: poses my figure in front of the town, made of
// the site's own models, as the picture behind the loading screen.
import * as THREE from "three";
import { FEET, loadShapes, makeFigure } from "../src/scripts/figure";
import { brickMesh, island, stage } from "../src/scripts/world/town";

export async function draw(width: number, height: number) {
  const holder = document.createElement("div");
  holder.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px`;
  document.body.replaceChildren(holder);
  const scene = new THREE.Scene();
  const { renderer, camera } = stage(scene, holder);
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  const names: Record<string, string> = { work: "Work", blog: "Blog", about: "About", wardrobe: "Wardrobe", visitors: "Visitors", certificates: "Certificates", arcade: "Arcade" };
  // One fixed seed, so the picture comes out the same every time.
  const { studsFor, things, places } = island(scene, (id) => names[id] ?? id, 12);
  // Cleared for the shot: whatever would stand in front of the camera, and the house in the
  // middle, which would cover the name.
  for (const thing of things.values()) if (thing.z1 > 20 && thing.x0 < 20 && thing.x1 > -20) thing.hide();
  for (const place of places) {
    const middle = place.box.getCenter(new THREE.Vector3());
    if (Math.abs(middle.x) < 14 && middle.z < 20) place.group.visible = false;
    else place.group.position.x += Math.sign(middle.x) * 4; // clear of the name's ends
  }

  const me = makeFigure(await loadShapes());
  me.root.rotation.x = Math.PI;
  me.root.scale.setScalar(1 / 20);
  me.root.position.y = FEET / 20;
  const hero = new THREE.Group();
  hero.add(me.root);
  // In mid air, turned a little, arms thrown up.
  hero.position.set(0.5, 3.6, 27);
  hero.rotation.set(0.04, -0.3, -0.1);
  hero.scale.setScalar(1.9);
  scene.add(hero);
  me.arms.forEach((arm, i) => (arm.rotation.x = i ? -2.7 : -2.3));
  me.legs.forEach((leg, i) => (leg.rotation.x = i ? 0.75 : -0.45));

  // Bricks thrown up around the jump.
  const thrown: [number, number, number, number, number, string, number, number][] = [
    [-7.5, 5, 24, 2, 4, "red", 0.5, 0.6], [11, 8.5, 20, 2, 2, "yellow", -0.4, 0.5], [9.5, 2.6, 27, 1, 2, "blue", 0.9, -0.3],
    [-5, 10.5, 19, 1, 2, "green", -0.7, 0.9], [14.5, 4, 23, 2, 2, "white", 0.3, -0.8], [-12, 2.4, 22, 2, 2, "yellow", -0.9, -0.4],
    [6.5, 11.5, 17, 1, 1, "red", 0.8, 0.4], [-2.5, 2, 28.5, 1, 1, "white", -0.5, 0.7],
    // Only the tall picture reaches this far forward.
    [-6, 2.2, 34, 2, 2, "red", 0.5, -0.5], [5.5, 1.5, 37, 1, 2, "yellow", -0.3, 0.8],
  ];
  for (const [x, y, z, w, d, colour, tip, turn] of thrown) {
    const brick = brickMesh(scene, w, d, colour);
    brick.position.set(x, y, z);
    brick.rotation.set(tip, turn, tip * 0.6);
  }

  // A tall screen gets the same shot from the same spot, cropped to the name and reaching
  // further up and down.
  const tall = height > width;
  camera.fov = tall ? 81 : 38; // room for the name on the narrowest phones
  camera.position.set(0, 19, 52);
  camera.lookAt(0, tall ? 1 : 4.5, 12);
  camera.updateProjectionMatrix();
  studsFor(height / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  await document.fonts.ready;
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/webp", 0.82);
}
