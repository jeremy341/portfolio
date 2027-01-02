// The homepage seen from above: a baseplate as the ground, with the name, the intro and one
// build per project standing on it. Everything can be picked up, snapped to the studs and
// stacked. The HTML hero stays in the page for screen readers, keyboards and browsers
// without WebGL; this only draws over it.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { builds, letters, type Grid } from "./brick-builds";
import { play, soundSwitch } from "./brick-sound";

const colors: Record<string, string> = {
  K: "#27333a", D: "#646e72", G: "#a6abae", W: "#f6f5f0", R: "#cf2a1b",
  B: "#0a62c9", Y: "#f7ce33", N: "#26894a", C: "#8fd0f5", O: "#c99a35", M: "#755945",
};
const BRICK = 1.2; // height of a brick, in studs
const PLATE = 0.5;

/** A thing on the ground that can be moved. x and z are its back left corner, y its bottom. */
type Item = { group: THREE.Group; x: number; z: number; y: number; w: number; d: number; h: number; href?: string; home: THREE.Vector3 };

export async function start(hero: HTMLElement) {
  // The printed tiles are measured and drawn with the web fonts, so those come first.
  await Promise.all(['500 32px "Figtree Variable"', '700 32px "Figtree Variable"'].map((f) => document.fonts.load(f))).catch(() => {});
  const holder = hero.querySelector<HTMLElement>("[data-ground]")!;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  holder.prepend(canvas);
  hero.classList.add("is-3d");
  document.documentElement.classList.add("has-ground");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e9ebe6");
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 1000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8d897c, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  const materials = new Map<string, THREE.Material>();
  const plastic = (color: string) => {
    let m = materials.get(color);
    if (!m) materials.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.45 })));
    return m;
  };
  const stud = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 20);
  const boxes = new Map<string, THREE.BufferGeometry>();
  const box = (w: number, h: number, d: number) => {
    const key = `${w},${h},${d}`;
    let g = boxes.get(key);
    if (!g) boxes.set(key, (g = new RoundedBoxGeometry(w - 0.04, h, d - 0.04, 2, 0.06)));
    return g;
  };
  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // Lays a grid of stud letters as bricks, joining neighbours of one colour into longer ones.
  const lay = (group: THREE.Group, grid: Grid, y: number, h: number, covered?: Grid) => {
    const used = new Set<string>();
    grid.forEach((row, z) => {
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        if (c === "." || used.has(`${x},${z}`)) continue;
        const free = (i: number, j: number) => grid[j]?.[i] === c && !used.has(`${i},${j}`);
        let w = 1;
        while (w < 4 && free(x + w, z)) w++;
        const d = free(x, z + 1) && Array.from({ length: w }, (_, i) => free(x + i, z + 1)).every(Boolean) ? 2 : 1;
        for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) used.add(`${x + i},${z + j}`);
        mesh(group, box(w, h, d), plastic(colors[c]), x + w / 2, y + h / 2, z + d / 2);
        for (let j = 0; j < d; j++) {
          for (let i = 0; i < w; i++) {
            if (covered && covered[z + j][x + i] !== ".") continue;
            mesh(group, stud, plastic(colors[c]), x + i + 0.5, y + h + 0.11, z + j + 0.5);
          }
        }
      }
    });
  };

  const items: Item[] = [];
  const add = (w: number, d: number, h: number, href?: string) => {
    const group = new THREE.Group();
    scene.add(group);
    const item: Item = { group, x: 0, y: 0, z: 0, w, d, h, href, home: new THREE.Vector3() };
    group.userData.item = item;
    items.push(item);
    return item;
  };
  const put = (item: Item, x = item.x, y = item.y, z = item.z) => {
    Object.assign(item, { x, y, z });
    item.group.position.set(x, y, z);
  };

  // A flat tile with printed text, like a printed LEGO tile.
  type Zone = { x: number; y: number; w: number; h: number; href: string };
  const printed = (parent: THREE.Object3D, w: number, d: number, face: string, draw: (g: CanvasRenderingContext2D, unit: number) => void) => {
    const unit = 64;
    const sheet = document.createElement("canvas");
    sheet.width = w * unit;
    sheet.height = d * unit;
    const g = sheet.getContext("2d")!;
    g.fillStyle = face;
    g.fillRect(0, 0, sheet.width, sheet.height);
    draw(g, unit);
    const texture = new THREE.CanvasTexture(sheet);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    mesh(parent, box(w, PLATE, d), plastic(face), w / 2, PLATE / 2, d / 2);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, d - 0.2), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
    top.rotation.x = -Math.PI / 2;
    top.position.set(w / 2, PLATE + 0.01, d / 2);
    top.receiveShadow = true;
    parent.add(top);
    return top;
  };
  const font = (size: number, weight = 700, head = false) =>
    `${weight} ${size}px ${head ? '"Bricolage Grotesque Variable"' : '"Figtree Variable"'}, system-ui, sans-serif`;

  // The name, letter by letter, so each one can be moved.
  const words = (hero.querySelector("h1")!.textContent ?? "").trim().toUpperCase().split(/\s+/);
  const name = words.map((word, line) =>
    [...word].map((letter) => {
      const colour = line ? "R" : "K";
      const grid = (letters[letter] ?? letters.O).map((row) => row.replaceAll("#", colour));
      const item = add(grid[0].length, grid.length, BRICK);
      lay(item.group, grid, 0, BRICK);
      return item;
    }));
  const nameWidth = Math.max(...name.map((line) => line.reduce((sum, l) => sum + l.w + 1, -1)));

  // The intro, printed on one big tile. Its underlined phrases are links.
  const story = hero.querySelector<HTMLElement>(".hero-story")!;
  const parts = [...story.childNodes].map((node) => ({
    text: (node.textContent ?? "").replace(/\s+/g, " "),
    link: node instanceof HTMLAnchorElement ? node : null,
  }));
  const zones: Zone[] = [];
  const introW = nameWidth;
  const hi = hero.querySelector(".hero-hi")?.textContent ?? "";
  // Break the words into lines first: the tile is as deep as the text needs.
  const unit = 64;
  const pad = unit * 1.4;
  const textSize = unit * 1.55;
  const measure = document.createElement("canvas").getContext("2d")!;
  const set: { word: string; x: number; line: number; link: HTMLAnchorElement | null }[] = [];
  let x = pad;
  let line = 0;
  const tokens = parts.flatMap((part) => part.text.split(/(?<= )/).map((word) => ({ word, link: part.link })));
  tokens.forEach(({ word, link }, i) => {
    if (!word.trim() && x === pad) return;
    // A full stop or comma after a link stays on the link's line.
    measure.font = font(textSize, link ? 700 : 500);
    const glued = word.endsWith(" ") ? "" : (tokens[i + 1]?.word ?? "").match(/^[.,;:!?]+/)?.[0] ?? "";
    if (x + measure.measureText(word.trimEnd() + glued).width > introW * unit - pad) {
      x = pad;
      line++;
    }
    set.push({ word, x, line, link });
    x += measure.measureText(word).width;
  });
  const baseline = (n: number) => pad + textSize * (2.2 + n * 1.45);
  const introD = Math.ceil((baseline(line) + pad) / unit);
  const intro = add(introW, introD, PLATE);
  const introTop = printed(intro.group, introW, introD, "#ffffff", (g) => {
    g.fillStyle = "#414b52";
    g.font = font(textSize, 600);
    g.fillText(hi, pad, pad + textSize * 0.6);
    for (const { word, x, line, link } of set) {
      const y = baseline(line);
      g.font = font(textSize, link ? 700 : 500);
      if (link) {
        zones.push({ x, y: y - textSize, w: g.measureText(word).width, h: textSize * 1.45, href: link.href });
      }
      g.fillStyle = link ? getComputedStyle(link).color : "#1b2a34";
      g.fillText(word, x, y);
    }
  });

  // One build per section, with its name on a tile in front of it.
  const pieces = [...hero.querySelectorAll<HTMLElement>(".pile .piece:not(.loose)")].map((li) => {
    const id = [...li.classList].find((c) => c.startsWith("piece-"))!.slice(6);
    const spec = builds[id];
    const link = li.querySelector("a")!;
    const label = li.querySelector(".build-name")!.textContent!.trim();
    const w = spec.base[0].length;
    const d = spec.base.length;
    const item = add(w, d + 3, BRICK + PLATE, link.href);
    lay(item.group, spec.base, 0, BRICK, spec.top);
    lay(item.group, spec.top, BRICK, PLATE);
    const tag = new THREE.Group();
    const tagW = Math.min(w, Math.max(7, Math.ceil(label.length * 0.75) + 2));
    tag.position.set((w - tagW) / 2, 0, d + 0.6);
    item.group.add(tag);
    printed(tag, tagW, 2, "#1b2a34", (g, unit) => {
      g.fillStyle = "#ffffff";
      g.font = font(unit * 1.15, 700);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(label, (tagW * unit) / 2, unit * 1.05, tagW * unit - unit);
    });
    return item;
  });

  // Loose bricks to stack.
  const loose = ([[4, 2, "R"], [2, 2, "Y"], [4, 2, "B"], [2, 2, "N"], [4, 1, "K"], [2, 2, "R"], [4, 2, "Y"], [2, 2, "B"]] as const).map(([w, d, c]) => {
    const item = add(w, d, BRICK);
    lay(item.group, Array(d).fill(c.repeat(w)), 0, BRICK);
    return item;
  });

  // The ground: a baseplate reaching past every edge of the view.
  const size = 220;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), plastic("#dfe2dc"));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12), plastic("#dfe2dc"), size * size);
  const at = new THREE.Matrix4();
  for (let i = 0, n = 0; i < size; i++) {
    for (let j = 0; j < size; j++) studs.setMatrixAt(n++, at.makeTranslation(i - size / 2 + 0.5, 0.1, j - size / 2 + 0.5));
  }
  studs.receiveShadow = true;
  scene.add(studs);

  const draw = () => renderer.render(scene, camera);

  // Where everything starts: beside each other on a wide screen, one below the other on a phone.
  let area = { w: 0, d: 0 };
  const arrange = (wide: boolean) => {
    const set = (item: Item, x: number, z: number) => {
      put(item, x, 0, z);
      item.home.set(x, 0, z);
    };
    let z = wide ? 5 : 0;
    for (const line of name) {
      let x = 0;
      for (const letter of line) {
        set(letter, x, z);
        x += letter.w + 1;
      }
      z += 9;
    }
    set(intro, 0, z + 1);
    const textDepth = z + 1 + introD;
    const [work, blog, about] = pieces;
    if (wide) {
      const left = nameWidth + 6;
      set(work, left, 2);
      set(blog, left + 22, 2);
      set(about, left + 11, 21);
      area = { w: left + 36, d: Math.max(textDepth + 5, 38) };
      [[left + 1, 22], [left + 4, 28], [left + 28, 22], [left + 30, 29], [left + 2, 34], [left + 27, 34], [6, textDepth + 2], [14, textDepth + 3]]
        .forEach(([x, lz], i) => set(loose[i], x, lz));
    } else {
      const top = textDepth + 3;
      set(work, 0, top);
      set(blog, nameWidth - blog.w, top);
      set(about, Math.round((nameWidth - about.w) / 2), top + 18);
      area = { w: nameWidth, d: top + 37 };
      [[1, top + 19], [3, top + 25], [nameWidth - 6, top + 19], [nameWidth - 4, top + 26], [2, top + 32], [nameWidth - 7, top + 33], [5, top + 36], [nameWidth - 10, top + 36]]
        .forEach(([x, lz], i) => set(loose[i], x, lz));
    }
  };

  // Look down from above and in front, from just far enough to see the whole layout.
  // 90 degrees would be straight down; the camera needs to stay a little short of that.
  const towards = new THREE.Vector3();
  const lookFrom = (degrees: number) => {
    const angle = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(degrees, 30, 89));
    towards.set(0, Math.sin(angle), Math.cos(angle));
  };
  lookFrom(57);
  let wide: boolean | undefined;
  const resize = () => {
    const width = holder.clientWidth;
    const isWide = width >= 760;
    if (isWide !== wide) arrange((wide = isWide));
    document.documentElement.classList.toggle("ground-only", isWide);
    const height = isWide ? window.innerHeight : Math.round(width * 2.25);
    // Room kept free for the top bar and the buttons.
    const [above, below] = isWide ? [86, 66] : [70, 10];
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.setViewOffset(width, height, 0, (below - above) / 2, width, height);
    camera.updateProjectionMatrix();
    const centre = new THREE.Vector3(area.w / 2, 0, area.d / 2);
    const corners = [0, area.w].flatMap((x) => [0, area.d].flatMap((z) => [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 2, z)]));
    let distance = 20;
    for (; distance < 600; distance += 1) {
      camera.position.copy(centre).addScaledVector(towards, distance);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      if (corners.every((c) => {
        const p = c.clone().project(camera);
        const y = ((1 - p.y) / 2) * height;
        return Math.abs(p.x) < 0.96 && y > above && y < height - below;
      })) break;
    }
    sun.target.position.copy(centre);
    sun.position.copy(centre).add(new THREE.Vector3(18, 45, 14));
    const reach = Math.max(area.w, area.d) * 0.75;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 160 });
    sun.shadow.camera.updateProjectionMatrix();
    draw();
  };

  // Picking up.
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const aim = (event: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
  };
  const hit = () => {
    const found = ray.intersectObjects(items.map((i) => i.group), true)[0];
    if (!found) return;
    let o: THREE.Object3D = found.object;
    while (!o.userData.item) o = o.parent!;
    const item = o.userData.item as Item;
    let href = item.href;
    if (item === intro) {
      const u = found.object === introTop && found.uv;
      href = u ? zones.find((z) => {
        const x = u.x * introW * 64;
        const y = (1 - u.y) * introD * 64;
        return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
      })?.href : undefined;
    }
    return { item, href, point: found.point };
  };
  const overlap = (a: Item, b: Item) =>
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z) > 0.5;

  let held: { stack: Item[]; from: { x: number; z: number }[]; plane: THREE.Plane; start: THREE.Vector3; px: number; py: number; href?: string; moved: boolean } | undefined;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    aim(event);
    const found = hit();
    if (!found) return;
    event.preventDefault();
    const stack = [found.item];
    for (const other of [...items].sort((a, b) => a.y - b.y)) {
      if (stack.some((under) => other.y > under.y && overlap(other, under))) stack.push(other);
    }
    held = {
      stack,
      from: stack.map(({ x, z }) => ({ x, z })),
      plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -found.point.y),
      start: found.point,
      px: event.clientX,
      py: event.clientY,
      href: found.href,
      moved: false,
    };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    aim(event);
    if (!held) {
      const found = hit();
      canvas.style.cursor = found?.href ? "pointer" : found ? "grab" : "";
      return;
    }
    if (!held.moved) {
      if (Math.hypot(event.clientX - held.px, event.clientY - held.py) < 6) return;
      held.moved = true;
      play("pick", 0.6);
      canvas.style.cursor = "grabbing";
    }
    const to = ray.ray.intersectPlane(held.plane, new THREE.Vector3());
    if (!to) return;
    const dx = to.x - held.start.x;
    const dz = to.z - held.start.z;
    held.stack.forEach((item, i) => {
      item.x = held!.from[i].x + dx;
      item.z = held!.from[i].z + dz;
      item.group.position.set(item.x, item.y + 1.5, item.z);
    });
    draw();
  });
  const drop = (event: PointerEvent) => {
    if (!held) return;
    const { stack, moved, href } = held;
    held = undefined;
    canvas.style.cursor = "";
    if (!moved) {
      if (href && event.type === "pointerup") location.assign(href);
      return;
    }
    const [base] = stack;
    const sx = Math.round(base.x) - base.x;
    const sz = Math.round(base.z) - base.z;
    for (const item of stack) put(item, item.x + sx, item.y, item.z + sz);
    const under = items.filter((o) => !stack.includes(o) && stack.some((item) => overlap(item, o)));
    const level = under.length ? Math.max(...under.map((o) => o.y + o.h)) : 0;
    const lift = level - base.y;
    for (const item of stack) put(item, item.x, item.y + lift);
    play("snap", 1, 0, level ? 1.15 : 1);
    if (level) play("click", 0.5, 0.045);
    draw();
  };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);
  // A finger on a brick moves the brick; anywhere else it scrolls the page.
  canvas.addEventListener("touchstart", (event) => {
    aim(event.touches[0]);
    if (hit()) event.preventDefault();
  }, { passive: false });

  hero.querySelector("[data-tidy]")?.addEventListener("click", () => {
    for (const item of items) put(item, item.home.x, 0, item.home.z);
    draw();
    play("click", 0.7);
    play("snap", 0.7, 0.07);
  });

  // Lets a preview page try other viewing angles.
  hero.addEventListener("view-angle", (event) => {
    lookFrom((event as CustomEvent<number>).detail);
    resize();
  });

  new ResizeObserver(resize).observe(holder);
  window.addEventListener("resize", resize);
  resize();
  soundSwitch(hero.querySelector<HTMLButtonElement>("[data-sound]"));
}
