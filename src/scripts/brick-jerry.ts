// The figure on the About page, which can be turned, taken apart and made to wave.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { FEET, loadShapes, makeFigure } from "./figure";
import { FACES, HAIRS, START, savedLook, saveLook, swatches, valid, type Look } from "../lib/figure-look";
import { clack } from "./brick-sound";
import { motionAllowed } from "./motion";
import { coloursOf, fetchFor, find, partName } from "./codes";
import { catalog } from "./catalog";

const SCALE = 1 / 24;

export async function build(figure: HTMLElement) {
  const stage = figure.querySelector<HTMLElement>(".brick-stage")!;
  let look = savedLook();
  const shapes = await loadShapes(true);
  look = await fetchFor(shapes, look);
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

  let { root: me, parts, arms, look: heads, plastic, mesh, group } = makeFigure(shapes, look);
  const plate = plastic("#d8d0c0");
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

  const stand = () => {
    me.rotation.x = Math.PI;
    me.scale.setScalar(SCALE);
    me.position.y = FEET * SCALE + 0.02;
    scene.add(me);
  };
  stand();

  // Dragging turns the figure. The wheel and vertical swipes stay with the page.
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false, minPolarAngle: 0.9, maxPolarAngle: 1.5, autoRotateSpeed: 1 });
  renderer.domElement.style.touchAction = "pan-y";
  controls.autoRotate = motionAllowed();

  let apart = false;
  let distance = 15;
  let height = 2.1;
  let waving = 0;
  let turnTo: number | null = null;
  let tilt: number | null = null;
  let pointer = 0;
  controls.target.set(0, height, 0);
  camera.position.set(0, height + 2.4, distance);
  // The neighbouring parts, faded, either side of the picked one.
  const shelf = new THREE.Group();
  scene.add(shelf);
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
    turnTo = tilt = null;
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
    figure.classList.toggle("is-apart", apart);
    button("apart").setAttribute("aria-pressed", String(apart));
    controls.autoRotate = false;
    distance = apart ? 21 : 15;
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
    for (const turned of heads) turned.rotation.y += (look - turned.rotation.y) * ease;

    controls.target.y += (height - controls.target.y) * ease;
    spot.setFromVector3(offset.copy(camera.position).sub(controls.target));
    spot.radius += (distance - spot.radius) * ease;
    if (tilt !== null) {
      spot.phi += (tilt - spot.phi) * ease;
      if (Math.abs(tilt - spot.phi) < 0.005) tilt = null;
    }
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
    place();
  };

  // Building your own, as in a game: each part has arrows beside it, and picking one (on the
  // figure or its dot) zooms in and shows its colours. Every choice is remembered for the town.
  const panel = figure.querySelector<HTMLElement>("[data-brick-creator]")!;
  const spots = figure.querySelector<HTMLElement>("[data-brick-spots]")!;
  const back = spots.querySelector<HTMLButtonElement>("[data-spot-back]")!;
  const named = spots.querySelector<HTMLElement>("[data-spot-name]")!;
  const hint = figure.querySelector<HTMLElement>("[data-brick-hint]")!;
  type Slot = "hair" | "face" | "top" | "legs";
  let browse: ReturnType<typeof catalog> | undefined;
  /** Where each part sits (LDraw units below the neck joint) and how close the camera comes. */
  const SLOTS: Record<Slot, { y: number; distance: number }> = {
    hair: { y: -28, distance: 7 },
    face: { y: -6, distance: 6.5 },
    top: { y: 16, distance: 8 },
    legs: { y: 54, distance: 9 },
  };
  let picked: Slot | null = null;
  const heightOf = (slot: Slot) => me.position.y - SLOTS[slot].y * SCALE;

  const name = () => {
    named.hidden = !picked;
    if (!picked) return;
    const made = look ?? START;
    const section = panel.querySelector<HTMLElement>(`[data-slot-panel="${picked}"]`)!;
    const index = {
      hair: (HAIRS as readonly string[]).indexOf(made.hair),
      face: (FACES as readonly string[]).indexOf(made.face),
      top: swatches.torso.findIndex(([, c]) => c === made.torso),
      legs: swatches.legs.findIndex(([, c]) => c === made.legs),
    }[picked];
    const typed = picked === "hair" ? made.hair : picked === "face" ? made.face : picked === "top" ? made.print : "";
    const label = (picked === "top" && typed ? undefined : section.dataset.names!.split("|")[index]) ?? partName(typed);
    named.textContent = `${section.dataset.name}: ${label.replace(/^Minifig (?:(?:Hair|Head|Torso) )?(?:with )?/, "").replace(/ Pattern$/, "")}`;
  };
  const pick = (slot: Slot | null) => {
    picked = slot;
    controls.autoRotate = false;
    distance = slot ? SLOTS[slot].distance * Math.max(1, 1.25 / (stage.clientWidth / stage.clientHeight)) : 15;
    height = slot ? heightOf(slot) : 2.1;
    tilt = slot ? 1.45 : 1.38;
    if (slot) turnTo = 0; // face the part
    back.hidden = !slot;
    panel.querySelector<HTMLElement>("[data-slot-none]")!.hidden = Boolean(slot);
    panel.querySelectorAll<HTMLElement>("[data-slot-panel]").forEach((section) => (section.hidden = section.dataset.slotPanel !== slot));
    spots.querySelectorAll<HTMLElement>("[data-spot]").forEach((row) => {
      row.classList.toggle("is-away", slot !== null && row.dataset.spot !== slot);
      row.querySelector("[data-pick]")!.setAttribute("aria-pressed", String(row.dataset.spot === slot));
    });
    name();
    stock();
    // The catalogue shows the picked part's kind; legs only come in colours.
    if (slot === "legs") browse?.close();
    else if (slot) browse?.open(slot);
  };

  // The arrows and dots follow their parts on screen.
  const at = new THREE.Vector3();
  const right = new THREE.Vector3();
  const rows = [...spots.querySelectorAll<HTMLElement>("[data-spot]")];
  function place() {
    if (spots.hidden) return;
    const { clientWidth, clientHeight } = stage;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    // Half the width of the picture at the figure, in world units.
    const wide = camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    shelf.rotation.y = controls.getAzimuthalAngle();
    if (picked) {
      for (const side of shelf.children) {
        side.position.set(side.userData.by * wide * 0.8, heightOf(picked) + SLOTS[picked].y * SCALE * SMALL, -0.6);
      }
    }
    for (const row of rows) {
      at.set(0, heightOf(row.dataset.spot as Slot), 0.4).project(camera);
      const x = ((at.x + 1) / 2) * clientWidth;
      const y = ((1 - at.y) / 2) * clientHeight;
      at.set(0, heightOf(row.dataset.spot as Slot), 0.4).addScaledVector(right, picked ? wide * 0.5 : 2.3).project(camera);
      const reach = THREE.MathUtils.clamp(((at.x + 1) / 2) * clientWidth - x, 90, clientWidth / 2 - 28);
      row.style.transform = `translate(${x}px, ${y}px)`;
      row.style.setProperty("--reach", `${reach}px`);
    }
  }

  /** The next or previous choice of a slot, going round. */
  const neighbour = (slot: Slot, by: number): Partial<Look> => {
    const made = look ?? START;
    const next = <T,>(list: readonly T[], from: number) => list[(Math.max(from, by > 0 ? -1 : 0) + by + list.length) % list.length];
    if (slot === "hair") return { hair: next(HAIRS, (HAIRS as readonly string[]).indexOf(made.hair)) };
    if (slot === "face") return { face: next(FACES, (FACES as readonly string[]).indexOf(made.face)) };
    const key = slot === "top" ? "torso" : "legs";
    const colour = next(swatches[key], swatches[key].findIndex(([, c]) => c === made[key]))[1];
    return key === "torso" ? { torso: colour, print: "" } : { legs: colour };
  };
  const step = (slot: Slot, by: number) => choose(neighbour(slot, by));
  const release = (object: THREE.Object3D) => object.traverse((node) => {
    const material = (node as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
    material?.map?.dispose();
    material?.dispose();
  });
  const SMALL = 0.7;
  function stock() {
    release(shelf);
    shelf.clear();
    if (!picked || panel.hidden) return;
    for (const by of [-1, 1]) {
      const { root } = makeFigure(shapes, valid({ ...(look ?? START), ...neighbour(picked, by) }));
      root.traverse((node) => {
        const piece = node as THREE.Mesh;
        if (!piece.isMesh) return;
        let holder: THREE.Object3D | null = piece;
        while (holder && !holder.userData.slot) holder = holder.parent;
        piece.visible = holder?.userData.slot === picked;
        piece.castShadow = piece.receiveShadow = false;
        const material = piece.material as THREE.Material;
        material.transparent = true;
        material.opacity = 0.32;
      });
      root.rotation.x = Math.PI;
      root.scale.setScalar(SCALE * SMALL);
      root.userData.by = by;
      shelf.add(root);
    }
  }

  const rebuild = () => {
    scene.remove(me);
    release(me);
    ({ root: me, parts, arms, look: heads } = makeFigure(shapes, look));
    stand();
    if (apart) for (const { group: piece, out } of parts) piece.position.copy(out);
    hint.textContent = look ? hint.dataset.yours! : hint.dataset.mine!;
    panel.querySelectorAll<HTMLButtonElement>("[data-choose]").forEach((choice) => {
      const [key, value] = [choice.dataset.choose as keyof Look, choice.dataset.value!];
      choice.setAttribute("aria-pressed", String(String((look ?? START)[key]) === value));
    });
    // Each hair only comes in the colours it was made in.
    panel.querySelectorAll<HTMLElement>("[data-hair-colours]").forEach((row) => (row.hidden = row.dataset.hairColours !== (look ?? START).hair));
    if (swatches.hair[(look ?? START).hair]) panel.querySelector<HTMLElement>("[data-typed-colours]")!.hidden = true;
    name();
    stock();
    browse?.mark();
  };
  const choose = (change: Partial<Look>) => {
    look = valid({ ...(look ?? START), ...change });
    saveLook(look);
    rebuild();
    clack(520, 0.4);
    clack(700, 0.35, 0.06);
  };
  panel.addEventListener("click", (event) => {
    const choice = (event.target as Element).closest<HTMLButtonElement>("[data-choose]");
    if (!choice) return;
    const key = choice.dataset.choose as keyof Look;
    choose({ [key]: key === "glasses" ? choice.getAttribute("aria-pressed") !== "true" : choice.dataset.value });
  });
  spots.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    const slot = button.closest<HTMLElement>("[data-spot]")?.dataset.spot as Slot | undefined;
    if (button.dataset.step && slot) step(slot, Number(button.dataset.step));
    else {
      clack(600, 0.35);
      pick(slot ?? null);
    }
  });
  // A click on the figure picks the part; a click beside it zooms out. A drag only turns.
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector2();
  renderer.domElement.addEventListener("pointerdown", (event) => down.set(event.clientX, event.clientY));
  renderer.domElement.addEventListener("pointerup", (event) => {
    if (panel.hidden || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
    const box = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    const side = picked && ray.intersectObject(shelf, true).find(({ object }) => object.visible)?.object;
    if (side && picked) {
      let top: THREE.Object3D = side;
      while (top.parent && top.parent !== shelf) top = top.parent;
      step(picked, top.userData.by);
      return;
    }
    let hit: THREE.Object3D | null = ray.intersectObject(me, true)[0]?.object ?? null;
    while (hit && !hit.userData.slot) hit = hit.parent;
    if (!hit && !picked) return;
    clack(600, 0.35);
    pick((hit?.userData.slot as Slot | undefined) ?? null);
  });
  figure.addEventListener("keydown", (event) => {
    if ((event.target as Element).matches("input")) return;
    if (event.key === "Escape" && picked) pick(null);
    else if (picked && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      step(picked, event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  // A part from the catalogue or a typed code: it is fetched, put on and shown up close.
  const said = panel.querySelector<HTMLElement>("[data-code-said]")!;
  const wear = async (typed: string) => {
    if (!typed.trim()) return;
    said.textContent = said.dataset.loading!;
    try {
      const found = await find(shapes, typed);
      if ("problem" in found) {
        said.textContent = said.dataset[found.problem]!;
        return;
      }
      const made = found.change;
      // A typed hair offers the colours it was really made in.
      if (made.hair && !swatches.hair[made.hair]) {
        const colours = await coloursOf(made.hair);
        const row = panel.querySelector<HTMLElement>("[data-typed-colours]")!;
        row.replaceChildren(...colours.map((colour) => {
          const swatch = document.createElement("button");
          Object.assign(swatch, { type: "button", className: "swatch", title: colour });
          swatch.setAttribute("aria-label", colour);
          Object.assign(swatch.dataset, { choose: "hairColour", value: colour });
          swatch.style.setProperty("--swatch", colour);
          return swatch;
        }));
        row.hidden = false;
        if (!made.hairColour && colours.length && !colours.includes((look ?? START).hairColour)) made.hairColour = colours[0];
      }
      choose(made);
      pick(found.slot);
      said.textContent = `✓ ${found.name}`;
    } catch {
      said.textContent = said.dataset.offline!;
    }
  };
  browse = catalog(panel.querySelector<HTMLElement>("[data-code]")!, wear, (category) => {
    const made = look ?? START;
    return category === "top" ? made.print : made[category];
  });
  const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
  button("random").addEventListener("click", () => {
    const hair = any(HAIRS);
    choose({
      skin: any(swatches.skin)[1], face: any(FACES), hair, hairColour: any(swatches.hair[hair] ?? [["", ""]])[1],
      torso: any(swatches.torso)[1], legs: any(swatches.legs)[1], glasses: Math.random() < 0.3,
    });
  });
  button("mine").addEventListener("click", () => {
    look = null;
    saveLook(null);
    pick(null);
    rebuild();
    clack(440, 0.5);
  });
  button("build").addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    spots.hidden = panel.hidden;
    button("build").setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden && apart) button("apart").click();
    if (!panel.hidden && !look) choose({});
    pick(null);
  });
  rebuild();

  // Only draws while the figure is on screen.
  new IntersectionObserver(([entry]) => {
    clock.getDelta();
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  }).observe(stage);
}
