// The figure editor. A part of the figure is picked (on the left, or by clicking it), the grid on
// the right shows everything that fits it, and turning the figure turns the pictures with it.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { FEET, loadShapes, makeFigure } from "./figure";
import { coloursOf, ensure, fetchFor, find, partName } from "./codes";
import { partsList, toCsv } from "../lib/parts-list";
import { studded } from "./bricks";
import { idle } from "./idle";
import { play, soundSwitch } from "./brick-sound";
import { moveIn } from "./move-in";
import { motionAllowed } from "./motion";
import { START, savedLook, saveLook, swatches, valid, type Look } from "../lib/figure-look";

const SCALE = 1 / 24;
const TILE_PAGE = 60;
type Slot = "hair" | "face" | "top" | "legs";
const SLOTS: Slot[] = ["hair", "face", "top", "legs"];
/** Where each part sits (LDraw units below the neck joint) and how close the camera comes. */
const FRAME: Record<Slot | "all", { y: number; distance: number }> = {
  all: { y: 18, distance: 15 },
  hair: { y: -22, distance: 9 },
  face: { y: -8, distance: 8.5 },
  top: { y: 18, distance: 10.5 },
  legs: { y: 38, distance: 12.5 },
};

interface Index {
  perSheet: number;
  columns: number;
  parts: Record<"hair" | "face" | "top", [string, string][]>;
}
/** One thing the grid can put on: a part, or for legs a colour. */
interface Choice {
  value: string;
  name: string;
  /** Its place among the drawn pictures; absent for "none", "plain" and colours. */
  at?: number;
}

export async function start(editor: HTMLElement) {
  const t = JSON.parse(editor.dataset.strings!);
  const $ = <T extends Element = HTMLElement>(selector: string) => editor.querySelector<T & HTMLElement>(selector)!;
  const status = $("[data-status]");
  const say = (text: string) => (status.textContent = text);
  // Plain: someone else's figure being put right (/figure/). The whole figure stays in view, so there
  // are no neighbouring parts or arrows, and nothing is "saved in this browser".
  const plain = editor.hasAttribute("data-plain");

  const [shapes, index] = await Promise.all([
    loadShapes(true),
    fetch("/lego/catalog/index.json").then((r) => r.json() as Promise<Index>),
  ]);
  // A shared link carries a figure with it; otherwise the last one built here comes back.
  let shared: Look | null = null;
  try {
    const packed = /#me=([\w+/=-]+)/.exec(location.hash)?.[1];
    if (packed) shared = valid(JSON.parse(atob(packed)));
  } catch {}
  let look: Look = (await fetchFor(shapes, shared ?? savedLook())) ?? { ...START };

  const stage = $("[data-stage]");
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

  let figure = makeFigure(shapes, look);
  const plate = figure.plastic("#4b9f4a");
  const floor = figure.group(scene);
  floor.rotation.x = Math.PI;
  floor.scale.setScalar(SCALE);
  figure.mesh(floor, new THREE.BoxGeometry(160, 8, 160), plate).position.y = 4;
  const stud = new THREE.CylinderGeometry(6, 6, 4, 24).rotateX(Math.PI);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) figure.mesh(floor, stud, studded(plate)).position.set(-70 + i * 20, -2, -70 + j * 20);
  const ground = FEET * SCALE + 0.02;
  const stand = () => {
    figure.root.rotation.x = Math.PI;
    figure.root.scale.setScalar(SCALE);
    figure.root.position.y = ground;
    scene.add(figure.root);
  };
  stand();
  const rebuild = () => {
    light((under = undefined));
    scene.remove(figure.root);
    figure.root.traverse((node) => {
      const material = (node as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
      material?.map?.dispose();
      material?.dispose();
    });
    figure = makeFigure(shapes, look);
    stand();
  };

  // --- the camera -----------------------------------------------------------
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 5, maxDistance: 24, minPolarAngle: 0.7, maxPolarAngle: 1.62 });
  let goal: { height: number; distance: number; azimuth: number | null; tilt: number } | null = null;
  const height = (frame: keyof typeof FRAME) => ground - FRAME[frame].y * SCALE;
  controls.target.set(0, height("all"), 0);
  camera.position.set(2.5, height("all") + 3, FRAME.all.distance);
  let framed: Slot | "all" = "all";
  // A close-up shows the arrows, the neighbouring parts and the way back to the whole figure.
  editor.classList.add("is-whole");
  const aim = (frame: Slot | "all", azimuth: number | null = null) => {
    framed = frame;
    editor.classList.toggle("is-whole", frame === "all");
    const fit = Math.max(1, 0.9 / (stage.clientWidth / stage.clientHeight || 1));
    goal = { height: height(frame), distance: FRAME[frame].distance * fit, azimuth, tilt: frame === "all" ? 1.32 : 1.45 };
  };
  controls.addEventListener("start", () => (goal = null));
  const behind = () => Math.abs(controls.getAzimuthalAngle()) > Math.PI / 2;
  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = stage;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  }).observe(stage);

  // --- the previous and next part, faded, either side of the figure -------------
  const shelf = new THREE.Group();
  scene.add(shelf);
  const SMALL = 0.72;
  const release = (object: THREE.Object3D) => object.traverse((node) => {
    const material = (node as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
    material?.map?.dispose();
    material?.dispose();
  });
  const changeFor = (value: string): Partial<Look> =>
    slot === "top" ? { print: value } : slot === "legs" ? { legs: value } : { [slot]: value };
  /** The choice before or after the one being worn, going round the grid. */
  const beside = (by: number) => {
    const now = choices.findIndex((choice) => choice.value === worn(slot));
    return choices[now < 0 ? (by > 0 ? 0 : choices.length - 1) : (now + by + choices.length) % choices.length];
  };
  let stocked = 0;
  async function stock() {
    const mine = ++stocked;
    const of = slot;
    const made = await Promise.all([-1, 1].map(async (by) => {
      const choice = beside(by);
      if (!choice) return null;
      const wanted = valid({ ...look, ...changeFor(choice.value) });
      if ((of === "hair" || of === "face" || of === "top") && choice.at !== undefined) {
        if (!(await ensure(shapes, choice.value).catch(() => false))) return null;
        // A hat is shown in a colour it was made in.
        const real = of === "hair" ? (swatches.hair[choice.value]?.map(([, c]) => c) ?? (await coloursOf(choice.value))) : [];
        if (real.length && !real.includes(wanted.hairColour)) wanted.hairColour = real[0];
      }
      return { by, wanted };
    }));
    if (mine !== stocked) return;
    release(shelf);
    shelf.clear();
    for (const side of made) {
      if (!side) continue;
      const { root } = makeFigure(shapes, side.wanted);
      root.traverse((node) => {
        const piece = node as THREE.Mesh;
        if (!piece.isMesh) return;
        let holder: THREE.Object3D | null = piece;
        while (holder && !holder.userData.slot) holder = holder.parent;
        piece.visible = holder?.userData.slot === of;
        piece.castShadow = piece.receiveShadow = false;
        const material = piece.material as THREE.Material;
        material.transparent = true;
        material.opacity = 0.34;
        piece.renderOrder = 2;
      });
      // Depth is drawn first, so only the near side of a faded part shows, not its far side through it.
      const solid: THREE.Mesh[] = [];
      root.traverseVisible((node) => (node as THREE.Mesh).isMesh && solid.push(node as THREE.Mesh));
      for (const piece of solid) {
        const material = (piece.material as THREE.Material).clone();
        material.colorWrite = false;
        const depth = new THREE.Mesh(piece.geometry, material);
        depth.position.copy(piece.position);
        depth.quaternion.copy(piece.quaternion);
        depth.scale.copy(piece.scale);
        depth.renderOrder = 1;
        piece.parent!.add(depth);
      }
      root.rotation.x = Math.PI;
      root.scale.setScalar(SCALE * SMALL);
      root.userData = { by: side.by, y: FRAME[of].y };
      shelf.add(root);
    }
  }
  // The ghosts and their arrows stay level with the part, wherever the camera goes.
  const right = new THREE.Vector3();
  const point = new THREE.Vector3();
  const arrows = [...editor.querySelectorAll<HTMLElement>("[data-step]")];
  function place() {
    right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    // Half the width of the picture at the figure, in world units.
    const wide = camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    shelf.visible = framed !== "all";
    for (const side of shelf.children) {
      side.position.set(0, ground - side.userData.y * SCALE * (1 - SMALL), 0).addScaledVector(right, side.userData.by * wide * 0.76);
    }
    for (const arrow of arrows) {
      point.set(0, height(slot), 0).addScaledVector(right, Number(arrow.dataset.step) * wide * 0.5).project(camera);
      arrow.style.left = `${((point.x + 1) / 2) * stage.clientWidth}px`;
      arrow.style.top = `${THREE.MathUtils.clamp((1 - point.y) / 2, 0.12, 0.9) * stage.clientHeight}px`;
    }
  }

  // --- the grid -------------------------------------------------------------
  let slot: Slot = "hair";
  let choices: Choice[] = [];
  let shown = TILE_PAGE;
  let back = false;
  const input = $<HTMLInputElement>("#ed-q");
  const grid = $("[data-grid]");
  const more = document.createElement("span");
  const worn = (of: Slot) => (of === "top" ? look.print : of === "legs" ? look.legs : look[of]);
  const colourName = (list: string[][], value: string) => list.find(([, c]) => c === value)?.[0] ?? value;
  const nameOf = (of: Slot, value: string) => {
    if (of === "legs") return colourName(swatches.legs, value);
    if (!value) return t.plain;
    if (value === "none") return t.none;
    const name = index.parts[of].find(([number]) => number === value)?.[1] ?? partName(value);
    return name.replace(/^Minifig (?:(?:Hair|Head|Torso) )?(?:with )?/, "").replace(/ Pattern$/, "");
  };

  function list() {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (text: string) => words.every((word) => text.toLowerCase().includes(word));
    if (slot === "legs") choices = swatches.legs.filter(([name]) => matches(name)).map(([name, value]) => ({ name, value }));
    else {
      choices = index.parts[slot].map(([value, name], at) => ({ value, name, at })).filter(({ value, name }) => matches(`${value} ${name}`));
      if (!words.length && slot !== "face") choices.unshift(slot === "hair" ? { value: "none", name: t.none } : { value: "", name: t.plain });
    }
    $("[data-unit]").textContent = slot === "legs" ? t.colours : t.found;
    $("[data-count]").textContent = String(slot === "legs" ? choices.length : choices.filter((c) => c.at !== undefined).length);
  }

  /** Shows one drawn part picture, placed in percent so the box can be any size. */
  function picture(box: HTMLElement, of: "hair" | "face" | "top", which: number) {
    const place = which % index.perSheet;
    const sheet = Math.floor(which / index.perSheet);
    const rows = Math.ceil(Math.min(index.perSheet, index.parts[of].length - sheet * index.perSheet) / index.columns);
    box.style.backgroundImage = `url(/lego/catalog/${of}-${sheet}${back ? "-back" : ""}.webp)`;
    box.style.backgroundSize = `${index.columns * 100}% ${rows * 100}%`;
    box.style.backgroundPosition = `${((place % index.columns) / (index.columns - 1)) * 100}% ${rows > 1 ? (Math.floor(place / index.columns) / (rows - 1)) * 100 : 0}%`;
  }
  // Each section's row shows what is worn there.
  function thumbs() {
    for (const of of SLOTS) {
      const box = $(`[data-thumb="${of}"]`);
      box.removeAttribute("style");
      if (of === "legs") box.style.background = `linear-gradient(90deg, ${look.legs} 47%, rgb(0 0 0 / 0.35) 47% 53%, ${look.legs} 53%) center / 56% 64% no-repeat #eceef0`;
      else {
        const which = index.parts[of].findIndex(([number]) => number === worn(of));
        if (which >= 0) picture(box, of, which);
        else if (of === "top") box.style.background = `linear-gradient(${look.torso}, ${look.torso}) center / 56% 64% no-repeat #eceef0`;
      }
    }
  }

  function tile(choice: Choice) {
    const button = document.createElement("button");
    button.type = "button";
    button.title = slot === "legs" ? choice.name : nameOf(slot, choice.value);
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(choice.value === worn(slot)));
    button.dataset.value = choice.value;
    if (slot === "legs") {
      button.className = "ed-leg";
      button.style.setProperty("--swatch", choice.value);
    } else if (choice.at === undefined) {
      button.className = "ed-plain";
      button.textContent = choice.name;
    } else picture(button, slot, choice.at);
    return button;
  }

  // More tiles appear as the end of the grid comes into view.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || shown >= choices.length) return;
    const next = choices.slice(shown, shown + TILE_PAGE);
    shown += TILE_PAGE;
    more.before(...next.map(tile));
  }, { root: grid, rootMargin: "300px" });
  function fill(keep = false) {
    const scrolled = grid.scrollTop;
    if (!keep) shown = TILE_PAGE;
    list();
    near.disconnect();
    grid.replaceChildren(...choices.slice(0, shown).map(tile), more);
    near.observe(more);
    grid.scrollTop = keep ? scrolled : 0;
    void stock();
  }

  // --- colours of the picked part --------------------------------------------
  let colourRun = 0;
  async function colours() {
    const run = ++colourRun;
    const row = $("[data-colours]");
    const swatch = (key: keyof Look, [name, value]: string[]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.title = name;
      button.setAttribute("aria-label", name);
      button.setAttribute("aria-pressed", String(look[key] === value));
      button.style.setProperty("--swatch", value);
      Object.assign(button.dataset, { key, value });
      return button;
    };
    const title = (text: string) => Object.assign(document.createElement("b"), { textContent: text });
    let made: Node[] = [];
    if (slot === "top") made = [title(t.colour), ...swatches.torso.map((s) => swatch("torso", s))];
    if (slot === "face") {
      const glasses = Object.assign(document.createElement("button"), { type: "button", className: "ed-toggle", textContent: t.glasses });
      glasses.dataset.key = "glasses";
      glasses.setAttribute("aria-pressed", String(look.glasses));
      made = [title(t.skin), ...swatches.skin.map((s) => swatch("skin", s)), glasses];
    }
    if (slot === "hair" && look.hair !== "none") {
      // Only the colours this very part was made in, where LEGO's records have any.
      let offered = swatches.hair[look.hair];
      if (!offered) {
        const real = await coloursOf(look.hair);
        const known = Object.values(swatches.hair).flat();
        offered = real.map((value) => [colourName(known, value), value]);
        if (!offered.length) offered = swatches.torso;
      }
      made = [title(t.colour), ...offered.map((s) => swatch("hairColour", s))];
    }
    if (run === colourRun) row.replaceChildren(...made);
  }

  // --- what the page shows about the figure -----------------------------------
  function show() {
    for (const of of SLOTS) $(`[data-worn="${of}"]`).textContent = nameOf(of, worn(of));
    editor.querySelectorAll<HTMLElement>("[data-slot]").forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.slot === slot)));
    thumbs();
    $("[data-heading]").textContent = t.sections[slot];
    $("[data-name]").textContent = nameOf(slot, worn(slot));
    grid.querySelectorAll<HTMLElement>("[data-value]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.value === worn(slot))));
    $<HTMLButtonElement>("[data-undo]").disabled = at === 0;
    $<HTMLButtonElement>("[data-redo]").disabled = at === history.length - 1;
    void colours();
    void stock();
  }

  // --- changing the figure, with undo -----------------------------------------
  const history: Look[] = [look];
  let at = 0;
  const apply = (next: Look, remember = true) => {
    look = next;
    if (remember) {
      history.splice(at + 1);
      history.push(look);
      at = history.length - 1;
    }
    saveLook(look);
    editor.dispatchEvent(new CustomEvent("look", { detail: look }));
    rebuild();
    show();
    play("snap", 0.7);
  };
  let run = 0;
  /** Puts changes on, first fetching any part that isn't here yet. */
  async function wear(change: Partial<Look>) {
    const mine = ++run;
    const next = valid({ ...look, ...change });
    const needed = [next.hair, next.face, next.print].filter((number) => number && number !== "none" && !shapes[number]);
    if (needed.length) say(t.loading);
    const got = await Promise.all(needed.map((number) => ensure(shapes, number))).catch(() => [false]);
    if (mine !== run) return;
    if (got.includes(false)) return say(t.offline);
    // A part that wasn't made in the last colour takes one it was made in.
    if (change.hair && !change.hairColour && next.hair !== "none") {
      const real = swatches.hair[next.hair]?.map(([, c]) => c) ?? (await coloursOf(next.hair));
      if (mine !== run) return;
      if (real.length && !real.includes(next.hairColour)) next.hairColour = real[0];
    }
    say(plain ? "" : t.saved);
    apply(next);
  }
  const put = (value: string) => wear(changeFor(value));
  const step = (by: number) => {
    if (!choices.length) return;
    const next = beside(by);
    void put(next.value).then(() => {
      // Keep the picture of what is on in sight.
      const place = choices.indexOf(next);
      if (place >= shown) (shown = place + TILE_PAGE), fill(true);
      grid.querySelector(`[data-value="${next.value}"]`)?.scrollIntoView({ block: "nearest" });
    });
  };

  function pick(next: Slot, zoom = true) {
    if (next !== slot) input.value = "";
    slot = next;
    $("[data-quick]").replaceChildren(...(t.quick[slot] as string[]).map((word) =>
      Object.assign(document.createElement("button"), { type: "button", textContent: word })));
    mark();
    fill();
    show();
    // Keep the side of the figure the visitor is looking at.
    if (zoom && !plain) aim(slot, behind() ? Math.PI : 0);
    play("click", 0.5);
  }
  const mark = () => $("[data-quick]").querySelectorAll("button").forEach((chip) =>
    chip.setAttribute("aria-pressed", String(chip.textContent!.toLowerCase() === input.value.toLowerCase())));

  editor.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button");
    if (!button) return;
    const data = button.dataset;
    if (data.slot) pick(data.slot as Slot);
    else if (data.step) step(Number(data.step));
    else if (data.key) void wear({ [data.key]: data.key === "glasses" ? !look.glasses : data.value } as Partial<Look>);
    else if (data.value !== undefined) void put(data.value);
    else if (button.parentElement === $("[data-quick]")) {
      input.value = input.value.toLowerCase() === button.textContent!.toLowerCase() ? "" : button.textContent!;
      mark();
      fill();
    }
  });
  input.addEventListener("input", () => (mark(), fill()));
  // Enter wears a typed part number or element code.
  $("[data-search]").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!/^\s*\d{3,7}[a-z0-9]*\s*$/i.test(input.value)) return;
    say(t.loading);
    try {
      const found = await find(shapes, input.value);
      if ("problem" in found) return say(t[found.problem]);
      input.value = "";
      pick(found.slot);
      await wear(found.change);
    } catch {
      say(t.offline);
    }
  });

  const travel = (by: number) => {
    if (!history[at + by]) return;
    run++;
    at += by;
    apply(history[at], false);
  };
  const menu = $("[data-menu]");
  const opener = $<HTMLButtonElement>("[data-more]");
  const openMenu = (open: boolean) => {
    menu.hidden = !open;
    opener.setAttribute("aria-expanded", String(open));
  };
  opener.addEventListener("click", () => openMenu(Boolean(menu.hidden)));
  menu.addEventListener("click", (event) => (event.target as Element).closest("button") && openMenu(false));
  addEventListener("pointerdown", (event) => {
    if (!(event.target as Element).closest(".ed-more")) openMenu(false);
  });
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || menu.hidden) return;
    event.stopImmediatePropagation(); // not also "back to the whole figure"
    openMenu(false);
    opener.focus();
  });
  $("[data-undo]").addEventListener("click", () => travel(-1));
  $("[data-redo]").addEventListener("click", () => travel(1));
  $("[data-reset]").addEventListener("click", () => void wear({ ...START }));
  $("[data-whole]").addEventListener("click", () => aim("all", behind() ? Math.PI : 0));
  const turn = () => aim(framed, behind() ? 0 : Math.PI);
  $("[data-turn]").addEventListener("click", turn);
  $("[data-random]").addEventListener("click", () => {
    const any = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
    aim("all", 0);
    void wear({
      hair: any(index.parts.hair)[0], face: any(index.parts.face)[0], print: any(index.parts.top)[0],
      skin: any(swatches.skin)[1], torso: any(swatches.torso)[1], legs: any(swatches.legs)[1], glasses: false,
    });
  });
  $("[data-photo]").addEventListener("click", () => {
    shelf.visible = false;
    renderer.render(scene, camera);
    shelf.visible = true;
    renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "my-figure.png" });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  });
  const partsDialog = document.querySelector<HTMLDialogElement>("[data-parts-dialog]")!;
  $("[data-parts]").addEventListener("click", () => {
    const body = partsDialog.querySelector("[data-parts-rows]")!;
    body.replaceChildren(
      ...partsList(look).map((row) => {
        const line = document.createElement("tr");
        const cell = (text: string) => line.appendChild(Object.assign(document.createElement("td"), { textContent: text }));
        cell(t.parts.names[row.slot]);
        if (!row.part) cell(t.parts.notReal);
        else if (row.checked) {
          const link = Object.assign(document.createElement("a"), { textContent: row.part, href: `https://rebrickable.com/parts/${row.part}/`, target: "_blank", rel: "noopener" });
          cell("").append(link);
        } else cell(`${row.part} *`);
        const colour = cell(row.colour);
        const chip = document.createElement("i");
        chip.style.background = row.hex;
        colour.prepend(chip);
        cell(String(row.quantity));
        return line;
      }),
    );
    partsDialog.showModal();
  });
  partsDialog.querySelector("[data-parts-download]")!.addEventListener("click", () => {
    const blob = new Blob([toCsv(partsList(look))], { type: "text/csv" });
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "my-figure-parts.csv" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  $("[data-share]").addEventListener("click", async () => {
    const link = `${location.origin}${location.pathname}#me=${btoa(JSON.stringify(look))}`;
    try {
      await navigator.clipboard.writeText(link);
      say(t.shared);
    } catch {
      location.hash = `me=${btoa(JSON.stringify(look))}`;
    }
  });
  moveIn(editor.dataset.visitors ?? "", editor, () => look);
  soundSwitch(document.querySelector<HTMLButtonElement>(".site-header [data-sound]"));

  addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey) {
      const key = event.key.toLowerCase();
      if (key === "z" || key === "y") {
        event.preventDefault();
        travel(key === "y" || event.shiftKey ? 1 : -1);
      }
      return;
    }
    if (event.altKey || (event.target as Element).matches?.("input, textarea") || document.querySelector("dialog[open]")) return;
    const number = Number(event.key);
    if (number >= 1 && number <= SLOTS.length) pick(SLOTS[number - 1]);
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
    } else if (event.key.toLowerCase() === "t") turn();
    else if (event.key === "Escape") aim("all", behind() ? Math.PI : 0);
  });

  // A click on the figure picks that part; a drag only turns it.
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector2();
  renderer.domElement.addEventListener("pointerdown", (event) => down.set(event.clientX, event.clientY));
  const aimAt = (event: PointerEvent) => {
    const box = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
  };
  const partUnder = () => {
    let hit: THREE.Object3D | null = ray.intersectObject(figure.root, true)[0]?.object ?? null;
    while (hit && !hit.userData.slot) hit = hit.parent;
    return hit?.userData.slot as Slot | undefined;
  };
  // The part under the pointer lights up, so it is clear it can be clicked.
  let lit: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
  const light = (of?: Slot) => {
    for (const [piece, material] of lit) {
      (piece.material as THREE.Material).dispose();
      piece.material = material;
    }
    lit = [];
    if (!of) return;
    figure.root.traverse((node) => {
      const piece = node as THREE.Mesh;
      let holder: THREE.Object3D | null = piece;
      while (holder && !holder.userData.slot) holder = holder.parent;
      if (!piece.isMesh || holder?.userData.slot !== of) return;
      lit.push([piece, piece.material]);
      const glowing = (piece.material as THREE.MeshPhysicalMaterial).clone();
      glowing.emissive.set("#2b6ea8");
      glowing.emissiveIntensity = 0.55;
      piece.material = glowing;
    });
  };
  let under: Slot | undefined;
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (event.buttons || event.pointerType === "touch") return;
    aimAt(event);
    const of = partUnder();
    renderer.domElement.style.cursor = of || (shelf.visible && shelf.children.some((side) => ray.intersectObject(side, true).length)) ? "pointer" : "";
    if (of === under) return;
    under = of;
    light(of);
  });
  renderer.domElement.addEventListener("pointerleave", () => light((under = undefined)));
  renderer.domElement.addEventListener("pointerup", (event) => {
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
    aimAt(event);
    const ghost = shelf.visible && shelf.children.find((side) => ray.intersectObject(side, true).some((h) => h.object.visible));
    if (ghost) return step(ghost.userData.by);
    const of = partUnder();
    if (of) pick(of);
    else aim("all", behind() ? Math.PI : 0);
  });

  // --- drawing ------------------------------------------------------------------
  const clock = new THREE.Clock();
  const offset = new THREE.Vector3();
  const spot = new THREE.Spherical();
  const still = idle();
  renderer.setAnimationLoop((time) => {
    if (still(time)) return;
    const delta = Math.min(clock.getDelta(), 0.05);
    if (goal) {
      const ease = motionAllowed() ? 1 - Math.exp(-delta * 7) : 1;
      controls.target.y += (goal.height - controls.target.y) * ease;
      spot.setFromVector3(offset.copy(camera.position).sub(controls.target));
      spot.radius += (goal.distance - spot.radius) * ease;
      spot.phi += (goal.tilt - spot.phi) * ease;
      let left = 0;
      if (goal.azimuth !== null) {
        left = Math.atan2(Math.sin(goal.azimuth - spot.theta), Math.cos(goal.azimuth - spot.theta));
        spot.theta += left * ease;
      }
      camera.position.setFromSpherical(spot).add(controls.target);
      if (Math.abs(left) < 0.004 && Math.abs(goal.distance - spot.radius) < 0.01 && Math.abs(goal.height - controls.target.y) < 0.004) goal = null;
    }
    controls.update(delta);
    // The pictures show the same side as the figure.
    if (behind() !== back) {
      back = !back;
      $("[data-turn]").setAttribute("aria-pressed", String(back));
      fill(true);
      thumbs();
    }
    place();
    renderer.render(scene, camera);
  });

  pick(slot, false);
}
