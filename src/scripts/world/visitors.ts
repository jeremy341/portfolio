// The other figures in town: visitors from the guest book, each with a name tag and a few words, and
// a few neighbours while there are not many of those. Two that meet stop for a chat.
import * as THREE from "three";
import { fetchFor } from "../codes";
import { FEET, loadShapes, makeFigure } from "../figure";
import { flatten } from "./flatten";
import { START, swatches, valid, type Look } from "../../lib/figure-look";
import { motionAllowed } from "../motion";
import { bumpsInto, ELBOW_ROOM } from "./crowd";
import { hallSheet, type HallWords } from "./hall";
import { profileSheet, type Profile, type ProfileWords } from "./profile";

const MOST = 12; // figures walking at once, to keep the town quick
const POSE = 1 / 12;
const SPEED = 3.5;

interface Entry extends Profile {
  look: Look;
}

// Who lives here anyway. Their clothes are picked afresh on every visit.
const NEIGHBOURS = ["Ada", "Ben", "Cleo"];
const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const neighbour = (): Look =>
  valid({
    ...START,
    skin: any(swatches.skin)[1],
    torso: any(swatches.torso)[1],
    legs: any(swatches.legs)[1],
    hair: any(["3901", "87995", "62810", "92081"]),
  });

export function visitors(api: string | undefined, town: {
  scene: THREE.Scene;
  holder: HTMLElement;
  camera: THREE.PerspectiveCamera;
  player: THREE.Vector3;
  free: (x: number, z: number) => boolean;
  floor: (x: number, z: number) => number;
  /** The door of the visitors' house, where they gather at first. */
  home: THREE.Vector3;
  /** Lines said when two figures meet, in pairs: one says, the other answers. */
  chatter: string[];
  /** What a figure says when spoken to, and when walked into. */
  speech: { replies: string[]; bump: string; profile: ProfileWords; hall: HallWords; neighbours: Pick<Entry, "age" | "pronouns" | "knows" | "phrase">[] };
  /** Whether the player is waving, so a neighbour can wave back. */
  waving: () => boolean;
  scale: number;
}) {
  const folk: ((dt: number) => void)[] = [];
  const bodies: THREE.Vector3[] = []; // where each one is, so they keep apart
  const voices: {
    at: THREE.Vector3;
    show: () => void;
    speak: () => void;
    grumble: () => void;
    face: (x: number, z: number) => void;
    celebrate: (seconds: number, dance: boolean) => void;
  }[] = [];
  interface Talker {
    at: THREE.Vector3;
    line: string;
    face: THREE.Vector3 | null; // who it is talking to
    quiet: number; // seconds before it will chat again
  }
  const talkers: Talker[] = [];
  let parts: Record<string, THREE.BufferGeometry>;
  const openProfile = profileSheet(town.holder, () => parts, town.speech.profile, town.scale);
  let talk: { pair: [Talker, Talker]; lines: string[]; time: number } | null = null;
  function chat(dt: number) {
    for (const t of talkers) t.quiet = Math.max(0, t.quiet - dt);
    if (talk) {
      talk.time += dt;
      const turn = Math.floor(talk.time / 2.6);
      talk.pair.forEach((t, i) => (t.line = turn < talk!.lines.length && turn % 2 === i ? talk!.lines[turn] : ""));
      if (turn >= talk.lines.length) {
        for (const t of talk.pair) (t.face = null), (t.quiet = 20);
        talk = null;
      }
      return;
    }
    const free = talkers.filter((t) => !t.quiet && t.at.distanceTo(town.player) > 8);
    for (const a of free)
      for (const b of free)
        if (a !== b && a.at.distanceTo(b.at) < 5 && town.chatter.length > 1) {
          const i = 2 * Math.floor(Math.random() * Math.floor(town.chatter.length / 2));
          talk = { pair: [a, b], lines: town.chatter.slice(i, i + 2), time: 0 };
          a.face = b.at;
          b.face = a.at;
          return;
        }
  }
  const anywhere = (near?: THREE.Vector3) => {
    for (let i = 0; i < 40; i++) {
      const x = near ? near.x + (Math.random() - 0.5) * 16 : (Math.random() - 0.5) * 124;
      const z = near ? near.z + (Math.random() - 0.5) * 16 : Math.random() * 82 - 30;
      if (town.free(x, z)) return new THREE.Vector3(x, town.floor(x, z), z);
    }
    return null;
  };
  /** The roomiest of a handful of places: the one furthest from everyone. */
  const apart = () => {
    let best: THREE.Vector3 | null = null;
    let room = -1;
    for (let i = 0; i < 12; i++) {
      const spot = anywhere();
      if (!spot) continue;
      const nearest = bodies.reduce((least, o) => Math.min(least, Math.hypot(o.x - spot.x, o.z - spot.z)), Infinity);
      if (nearest > room) (room = nearest), (best = spot);
    }
    return best;
  };

  const residents: Entry[] = NEIGHBOURS.map((name, i) => ({ name, look: neighbour(), ...town.speech.neighbours[i] }));
  const shapesReady = loadShapes(true).then((loaded) => (parts = loaded));
  const openHall = hallSheet(town.holder, town.speech.hall, {
    /** Everyone approved; the neighbours stand in while nobody has moved in. */
    async residents() {
      try {
        const response = api ? await fetch(`${api}/visitors/all`) : null;
        const everyone = response?.ok ? ((await response.json()) as Entry[]) : [];
        if (everyone.length) return everyone.map((entry) => ({ ...entry, look: valid(entry.look) }));
      } catch {} // the neighbours are always at home
      return residents;
    },
    async shapes(look) {
      await shapesReady;
      await fetchFor(parts, look);
      return parts;
    },
    show: (who) => openProfile(who, who.look),
  });

  async function arrive() {
    let entries: Entry[] = [];
    try {
      const response = api ? await fetch(`${api}/visitors`) : null;
      if (response?.ok) entries = ((await response.json()) as Entry[]).sort(() => Math.random() - 0.5).slice(0, MOST);
    } catch {} // the neighbours come either way
    if (entries.length < NEIGHBOURS.length) entries = [...entries, ...residents.slice(entries.length)];
    const shapes = await shapesReady;
    for (const [i, entry] of entries.entries()) {
      // One waits by the visitors' house; everyone else is spread over the island.
      const at = (i === 0 ? anywhere(town.home) : null) ?? apart();
      if (!at) continue;
      try {
        const look = await fetchFor(shapes, valid(entry.look));
        add(makeFigure(shapes, look), { ...entry, look: look ?? START }, at);
      } catch {} // a figure whose parts can't be fetched stays away
    }
  }

  function add(figure: ReturnType<typeof makeFigure>, entry: Entry, at: THREE.Vector3) {
    flatten(figure.root);
    const size = { w: 0, h: 0 }; // of the name tag
    figure.root.rotation.x = Math.PI;
    figure.root.scale.setScalar(1 / 20);
    figure.root.position.y = FEET / 20;
    const walker = new THREE.Group();
    walker.add(figure.root);
    walker.scale.setScalar(town.scale);
    walker.position.copy(at);
    town.scene.add(walker);
    bodies.push(walker.position);

    const tag = document.createElement("div");
    tag.className = "town-tag";
    const note = Object.assign(document.createElement("p"), { hidden: true });
    // Over their head, only who they are; the rest is in the profile.
    const show = () => openProfile(entry, entry.look);
    const name = Object.assign(document.createElement("button"), { type: "button" });
    name.append(Object.assign(document.createElement("strong"), { textContent: entry.name }));
    if (entry.pronouns) name.append(Object.assign(document.createElement("span"), { textContent: entry.pronouns }));
    name.addEventListener("click", show);
    let shown = "";
    // The words type themselves out; the rest is already there, unseen, so the bubble keeps its size.
    const typed = document.createElement("span");
    const unsaid = Object.assign(document.createElement("span"), { className: "unsaid" });
    note.append(typed, unsaid);
    let spoken = 0; // letters shown so far
    tag.append(name, note);
    town.holder.append(tag);

    let goal: THREE.Vector3 | null = null;
    let rest = Math.random() * 3;
    let held = 0;
    let step = 0;
    let greet = 0; // poses left of a wave
    let met = false;
    const me: Talker = { at: walker.position, line: "", face: null, quiet: Math.random() * 6 };
    talkers.push(me);
    const spot = new THREE.Vector3();
    // Spoken to, they answer: their own phrase first, then small talk, one line at a time.
    const lines = [entry.phrase, ...town.speech.replies.slice((voices.length * 2) % town.speech.replies.length), ...town.speech.replies].filter(Boolean) as string[];
    let said = "";
    let heard = 0; // seconds the answer stays up
    let next = 0;
    let dancing = 0;
    let shocked = 0;
    let musing = 8 + Math.random() * 20; // seconds until the quote comes out again
    voices.push({
      at: walker.position,
      show,
      face(x: number, z: number) {
        walker.rotation.y = Math.atan2(x - walker.position.x, z - walker.position.z);
      },
      celebrate(seconds: number, dance: boolean) {
        (dancing = dance ? seconds : 0), (greet = dance ? 0 : seconds * 12), (goal = null), (rest = seconds);
      },
      speak() {
        (said = lines[next++ % lines.length]), (heard = 4), (greet = 8), (goal = null), (rest = 4);
      },
      grumble() {
        if (heard <= 0) (said = town.speech.bump), (heard = 1.5), (shocked = 1.5), (goal = null), (rest = 2);
      },
    });
    folk.push((dt) => {
      heard = Math.max(0, heard - dt);
      const near = walker.position.distanceTo(town.player) < 8;
      let walking = false;
      dancing = Math.max(0, dancing - dt);
      shocked = Math.max(0, shocked - dt);
      // Now and then, unasked, they say the thing they always say.
      if (entry.phrase && !near && !me.face && heard <= 0 && (musing -= dt) <= 0) (said = entry.phrase), (heard = 3.5), (musing = 18 + Math.random() * 30);
      // A wave for whoever walks up, and one back whenever they wave.
      if (near && (!met || town.waving())) greet = Math.max(greet, met ? 8 : 12);
      met = near;
      if (near) {
        // Stop and face whoever came over.
        walker.rotation.y = Math.atan2(town.player.x - walker.position.x, town.player.z - walker.position.z);
      } else if (me.face) {
        goal = null;
        walker.rotation.y = Math.atan2(me.face.x - walker.position.x, me.face.z - walker.position.z);
      } else if (!motionAllowed()) {
        goal = null;
      } else if (goal) {
        spot.subVectors(goal, walker.position).setY(0);
        const left = spot.length();
        spot.normalize();
        const x = walker.position.x + spot.x * SPEED * dt;
        const z = walker.position.z + spot.z * SPEED * dt;
        const crowded = bodies.some((o) => o !== walker.position && Math.hypot(o.x - x, o.z - z) < 2.2 && o.distanceTo(walker.position) > Math.hypot(o.x - x, o.z - z));
        const inTheWay = Math.hypot(town.player.x - x, town.player.z - z) < ELBOW_ROOM;
        if (left < 0.3 || crowded || inTheWay || !town.free(x, z)) (goal = null), (rest = 1 + Math.random() * 4);
        else {
          walker.position.set(x, town.floor(x, z), z);
          walker.rotation.y = Math.atan2(spot.x, spot.z);
          walking = true;
        }
      } else if ((rest -= dt) <= 0) {
        // Now and then to someone else, so that they meet and talk; otherwise off on their own.
        const others = bodies.filter((o) => o !== walker.position);
        goal = others.length && Math.random() < 0.25 ? anywhere(any(others)) : Math.random() < 0.5 ? apart() : anywhere(walker.position);
      }

      held += dt;
      if (held >= POSE) {
        held %= POSE;
        step = walking ? step + (SPEED * POSE) / 1.6 : 0; // 1.6 studs to a step
        const swing = Math.sin(step * Math.PI) * 0.6;
        figure.legs.forEach((leg, i) => (leg.rotation.x = i ? -swing : swing));
        figure.arms.forEach((arm, i) => (arm.rotation.x = i ? swing * 0.8 : -swing * 0.8));
        if (greet > 0) figure.arms[1].rotation.x = -2.5 + (greet-- % 4 < 2 ? 0.25 : -0.25);
        if (dancing > 0) {
          const beat = Math.floor(dancing * 4) % 4;
          figure.arms.forEach((arm, i) => (arm.rotation.x = beat % 2 === i ? -2.7 : -0.6));
          figure.root.rotation.y = [0.35, 0, -0.35, 0][beat];
        } else figure.root.rotation.y = 0;
        figure.face.show(shocked > 0 ? "surprised" : greet > 0 || dancing > 0 ? "happy" : "rest", shown !== "" && shocked <= 0, performance.now() / 1000);
      }

      spot.copy(walker.position).setY(walker.position.y + 6).project(town.camera);
      const away = town.camera.position.distanceTo(walker.position);
      tag.hidden = spot.z > 1 || Math.abs(spot.x) > 1.05 || Math.abs(spot.y) > 1.05 || away < 4;
      // Kept on screen and clear of the top bar. Its size is only read when it changes, as asking
      // the page on every frame makes it lay itself out again and again.
      if (!size.w && !tag.hidden) size.w = tag.offsetWidth, (size.h = tag.offsetHeight);
      const half = size.w / 2 + 8;
      tag.style.left = `${THREE.MathUtils.clamp(((spot.x + 1) / 2) * town.holder.clientWidth, half, town.holder.clientWidth - half)}px`;
      tag.style.top = `${Math.max(((1 - spot.y) / 2) * town.holder.clientHeight, size.h + 84)}px`;
      const words = heard > 0 ? said : me.line;
      if (words !== shown) {
        shown = words;
        spoken = motionAllowed() ? 0 : words.length;
        typed.textContent = "";
        unsaid.textContent = words;
        note.hidden = !words;
        tag.classList.toggle("is-talking", !!words);
        size.w = 0;
      }
      if (spoken < words.length || (words && !typed.textContent)) {
        spoken = Math.min(words.length, spoken + dt * 40);
        typed.textContent = words.slice(0, Math.ceil(spoken));
        unsaid.textContent = words.slice(Math.ceil(spoken));
      }
    });
  }

  void arrive().catch(() => {}); // the town works without its guests
  return {
    hall: () => void openHall(),
    update(dt: number) {
      chat(dt);
      folk.forEach((move) => move(dt));
    },
    /** Speaks to whoever is nearest, if anyone is close enough. */
    talk() {
      const away = (v: (typeof voices)[number]) => v.at.distanceTo(town.player);
      const who = voices.filter((v) => away(v) < 4.5).sort((a, b) => away(a) - away(b))[0];
      who?.speak();
      return !!who;
    },
    /** Whether someone stands within reach of a point that is being moved towards. */
    hit(x: number, z: number, reach: number, fromX: number, fromZ: number) {
      const who = bodies.findIndex((o) => Math.hypot(o.x - x, o.z - z) < reach && Math.hypot(o.x - x, o.z - z) < Math.hypot(o.x - fromX, o.z - fromZ));
      if (who >= 0) voices[who].grumble();
      return who >= 0;
    },
    /** Opens the profile of whoever is nearest. */
    profile() {
      const away = (v: (typeof voices)[number]) => v.at.distanceTo(town.player);
      voices.filter((v) => away(v) < 8).sort((a, b) => away(a) - away(b))[0]?.show();
    },
    /** Everyone close by joins the dance, or stops with it. */
    dance(on: boolean) {
      for (const v of voices) if (v.at.distanceTo(town.player) < 12) v.celebrate(on ? 8 : 0, on);
    },
    /** A high five with whoever is nearest: they turn and raise a hand. Answers where they stand. */
    highFive() {
      const who = voices.filter((v) => v.at.distanceTo(town.player) < 5).sort((a, b) => a.at.distanceTo(town.player) - b.at.distanceTo(town.player))[0];
      who?.face(town.player.x, town.player.z);
      who?.celebrate(1.2, false);
      return who?.at ?? null;
    },
    /** Whether a step there would walk into someone, who then says so. */
    blocks(x: number, z: number) {
      const who = bumpsInto(town.player, x, z, bodies);
      if (who >= 0) voices[who].grumble();
      return who >= 0;
    },
  };
}
