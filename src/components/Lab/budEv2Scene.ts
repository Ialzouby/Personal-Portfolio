/* BUD-E v2 in the tour: the print kit's own parts, standing where the kit's CAD puts them, and the
   build played step by step. Every piece a step adds waits at the edge of the screen, flies to
   the start of the path it really goes on by, and slides home along it; every screw, insert and
   dowel goes to its own hole. What is not on the robot yet is a faint outline.

   The model (public/models/bud-e-v2.glb) is one mesh per part, already at its assembled place in
   metres, y up, the robot facing +z; the right arm's and right leg's prints are the left's mirrored. Actuators
   are placed from budEv2Placement.ts, as are the fasteners. Steps and their order are in budEv2.ts. */
import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { creasedNormals } from "./creased";
import { ACTUATORS, FASTENERS, JOINTS, KIT } from "./budEv2Placement";
import { BOARD, DEMO, DEMO_SECONDS, FIX_LINK, FIX_STEP, FLAT, GROUND, INSERT_HOST, ITEMS, ITEM_STEP, PART, PROPS, TIME, TOPICS, TRAY, spreadOf, type Cue, type JointId, type Look, type Side } from "./budEv2";

export type BudEv2 = {
  group: THREE.Group;
  /** where the tour's numbered pins sit */
  anchors: Record<string, { o: THREE.Object3D }>;
  /** fetch the model; safe to call every frame */
  load: () => void;
  /** show the build as it stands at this step and play the step; null is the finished robot */
  setStep: (index: number | null) => void;
  /** the finished robot with one topic picked out; null is the plain robot */
  setTopic: (id: string | null) => void;
  /** `show`: 0 hidden to 1 fully there. `tags`: the page's name tags, which follow what waits beside the robot */
  update: (o: { real: number; time: number; show: number; camera: THREE.PerspectiveCamera; dist: number; width: number; height: number; /** the share of the canvas's height the picture is composed for: under 1 on a phone whose browser bars are showing */ frame: number; tags: Record<number, HTMLElement | null> }) => void;
};

const OFF = 0, LATER = 1, DONE = 2, NOW = 3;
const SIDES: Side[] = ["L", "R"];
const NO_POSE: [JointId, Side, number][] = [];
const JOINT_LINK: Record<JointId, string> = { waist: "chest", pitch: "shoulder", roll: "upper", twist: "lower", elbow: "fore", ftwist: "wrist" };
/** which way is positive: the kit's own sweeps raise the arm forward and swing it out to the side */
const SIGN: Record<JointId, number> = { waist: 1, pitch: 1, roll: -1, twist: 1, elbow: 1, ftwist: 1 };
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ss = (x: number) => x * x * (3 - 2 * x);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/* ---- fastener shapes, at their true size: the shank runs from the origin along +y, the head sits behind it ---- */
const cyl = (r: number, y0: number, y1: number, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg); g.translate(0, (y0 + y1) / 2, 0); return g; };
const hex = (flats: number, y0: number, y1: number) => cyl(flats / Math.sqrt(3), y0, y1, 6);
function fastenerShape(kind: string, len: number): THREE.BufferGeometry {
  const mm = 0.001, screw = /^m(\d)(?:x\d+)?(_button|_socket)?$/.exec(kind);
  if (screw) {
    const d = +screw[1], socket = screw[2] === "_socket" || d === 6;
    const shank = cyl((d / 2) * mm, 0, len, 10);
    if (screw[2] === "_button") {
      const dome = new THREE.SphereGeometry(0.95 * d * mm, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1, 0.58, 1);
      dome.rotateX(Math.PI);
      return mergeGeometries([shank, dome])!;
    }
    return mergeGeometries([shank, cyl(d * 0.92 * mm, -(socket ? d : d * 0.8) * mm, 0, 16)])!;
  }
  if (kind === "insert_m3") return cyl(1.95 * mm, -0.15 * mm, len, 14);
  if (kind === "insert_m4") return cyl(2.75 * mm, -0.15 * mm, len, 14);
  if (kind === "dowel_3") return cyl(1.5 * mm, 0, len, 10);
  if (kind === "dowel_4") return cyl(2 * mm, 0, len, 10);
  if (kind === "pin_2x110") return cyl(1 * mm, 0, len, 8);
  if (kind === "nut_m3") return hex(5.5 * mm, 0, len);
  if (kind === "standoff_m3x30") return hex(5.5 * mm, 0, len);
  return cyl(3 * mm, 0, len, 20); // the 6 x 2 mm magnet
}
const fastenerLook = (kind: string): THREE.MeshStandardMaterialParameters =>
  /^insert|^standoff/.test(kind) ? { color: 0xd3a544, roughness: 0.34, metalness: 1 }
    : /^dowel|^pin|^magnet/.test(kind) ? { color: 0xe4e7ea, roughness: 0.2, metalness: 1 }
      : { color: 0xb9c0c7, roughness: 0.3, metalness: 1 };

export function buildBudEv2(scene: THREE.Scene, loader: GLTFLoader, opts: { accent: number; reducedMotion: boolean; layers: THREE.Texture }): BudEv2 {
  const group = new THREE.Group();
  group.position.y = GROUND; // the kit measures up from the underside of the chest
  group.visible = false;
  scene.add(group);

  /* the moving sections, each hung on the one before it: turning a link turns everything past its joint */
  const links: Record<string, THREE.Group> = {};
  const link = (name: string, parent: THREE.Object3D) => { const g = new THREE.Group(); g.name = `bude_${name}`; parent.add(g); return (links[name] = g); };
  link("base", group);
  link("chest", links.base);
  for (const s of SIDES) { let up = links.chest; for (const n of ["shoulder", "upper", "lower", "fore", "wrist"]) up = link(`${n}_${s}`, up); }
  const _at = new THREE.Vector3(), _ax = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
  // the right arm is the left's mirror image: its joints sit across the body and turn the other way
  const swing = (g: THREE.Group, joint: JointId, angle: number, side: number) => {
    const j = JOINTS[joint];
    _at.set(j.at[0] * side, j.at[1], j.at[2]);
    _ax.set(j.axis[0] * side, j.axis[1], j.axis[2]).normalize();
    g.quaternion.setFromAxisAngle(_ax, angle * side);
    g.position.copy(_at).sub(_v.copy(_at).applyQuaternion(g.quaternion));
  };
  const turnSide = (joint: JointId, s: Side, angle: number) => swing(links[`${JOINT_LINK[joint]}_${s}`], joint, angle * SIGN[joint], s === "L" ? 1 : -1);
  const turn = (joint: JointId, angle: number) => {
    if (joint === "waist") swing(links.chest, joint, angle, 1);
    else for (const s of SIDES) turnSide(joint, s, angle);
  };
  const rest = () => { for (const g of Object.values(links)) { g.position.set(0, 0, 0); g.quaternion.identity(); } };

  const anchors: BudEv2["anchors"] = {};
  for (const t of TOPICS) {
    const o = new THREE.Object3D();
    o.position.set(t.pin[0], t.pin[1] - GROUND, t.pin[2]);
    group.add(o);
    anchors[t.id] = { o };
  }

  /* ---- looks ---- */
  const accent = new THREE.Color(opts.accent);
  const printed = (color: number) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, bumpMap: opts.layers, bumpScale: 0.14 });
  const TONE: Record<string, () => THREE.MeshStandardMaterial> = {
    white: () => printed(0xeeeeea),
    dark: () => printed(0x353a41),
    gloss: () => new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 }),
    glow: () => new THREE.MeshStandardMaterial({ color: 0xe6f4ff, roughness: 0.35, emissive: accent, emissiveIntensity: 0.85 }),
    metal: () => new THREE.MeshStandardMaterial({ color: 0xcdd2d7, roughness: 0.36, metalness: 1 }),
    steel: () => new THREE.MeshStandardMaterial({ color: 0xb4bbc2, roughness: 0.22, metalness: 1 }),
    black: () => new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.55, metalness: 0.1 }),
    actuator: () => new THREE.MeshStandardMaterial({ color: 0x40454c, roughness: 0.4, metalness: 0.75 }),
    wood: () => new THREE.MeshStandardMaterial({ color: 0xc4a473, roughness: 0.82, metalness: 0 }),
  };
  const ghostLater = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.6, transparent: true, opacity: 0.05, depthWrite: false });
  const ghostTarget = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5, roughness: 0.6, transparent: true, opacity: 0.2, depthWrite: false });

  type Piece = {
    id: string; step: number; prop: boolean; shell: boolean; actuator: boolean;
    pivot: THREE.Group; meshes: THREE.Mesh[]; mats: THREE.MeshStandardMaterial[]; ghost: THREE.Group;
    home: THREE.Vector3; quat: THREE.Quaternion; mirror: boolean; r: number;
    state: number; cue: Extract<Cue, { kind: "item" }> | null; rig: string | null; glass: boolean; lit: boolean; landed: boolean; op: number; glow: number;
  };
  type Fix = {
    id: string; kind: string; len: number; mesh: THREE.InstancedMesh; first: number; n: number;
    p: THREE.Vector3[]; d: THREE.Vector3[]; q: THREE.Quaternion[];
    state: Uint8Array; depart: Float32Array; slot: Int8Array; rig: (string | null)[]; live: boolean;
  };
  type Insert = { id: string; index: number; mesh: THREE.Mesh; host: Piece; inv: THREE.Matrix4; homeLocal: THREE.Matrix4; p: THREE.Vector3; d: THREE.Vector3; q: THREE.Quaternion; len: number; state: number; depart: number; slot: number };
  const pieces: Piece[] = [], byId: Record<string, Piece> = {}, fixes: Fix[] = [], inserts: Insert[] = [];
  const fixMats = new Map<string, THREE.MeshStandardMaterial>(), fixGeos = new Map<string, THREE.BufferGeometry>();
  const matOf = (kind: string) => {
    const key = /^insert|^standoff/.test(kind) ? "brass" : /^dowel|^pin|^magnet/.test(kind) ? "bright" : "steel";
    let m = fixMats.get(key);
    if (!m) { fixMats.set(key, (m = new THREE.MeshStandardMaterial({ ...fastenerLook(kind), emissive: accent, emissiveIntensity: 0, transparent: true }))); }
    return m;
  };
  const geoOf = (kind: string, len: number) => {
    const key = `${kind}:${len}`;
    let g = fixGeos.get(key);
    if (!g) { fixGeos.set(key, (g = fastenerShape(kind, len))); g.computeBoundingSphere(); }
    return g;
  };

  /* The robot is small against the workbench behind it, so the room is dimmed while it is on show:
     a dark sheet across the whole view, drawn after everything in the room and before the robot.
     For that order to hold, all of the robot is drawn in the blended pass, solid parts included. */
  const SHEET = 20, SOLID = 21, CLEAR = 22, OVER = 23;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0x0b0e12, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  sheet.frustumCulled = false;
  sheet.renderOrder = SHEET;
  sheet.visible = false;
  scene.add(sheet);

  /* what waits beside the robot: a step's pieces themselves, and one enlarged fastener for each group of them */
  const noGeo = new THREE.BufferGeometry();
  const icons = Array.from({ length: TRAY }, () => {
    const mesh = new THREE.Mesh(noGeo, ghostLater);
    mesh.visible = false;
    mesh.renderOrder = OVER;
    group.add(mesh);
    return mesh;
  });
  const trayAt = Array.from({ length: TRAY }, () => new THREE.Vector3());
  // a ring on every hole the step's fasteners have yet to reach
  const MARKS = 96;
  const markGeo = new THREE.BufferGeometry();
  markGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MARKS * 3), 3));
  const markTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d")!;
    c.strokeStyle = "#fff"; c.lineWidth = 7;
    c.beginPath(); c.arc(32, 32, 24, 0, Math.PI * 2); c.stroke();
    return new THREE.CanvasTexture(cv);
  })();
  const markMat = new THREE.PointsMaterial({ color: accent, map: markTex, size: 13, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false });
  const marks = new THREE.Points(markGeo, markMat);
  marks.frustumCulled = false;
  marks.renderOrder = OVER + 1;
  group.add(marks);

  /* ---- loading ---- */
  let asked = false, loaded = false;
  const load = () => {
    if (asked) return;
    asked = true;
    loader.load("/models/bud-e-v2.glb", (gltf) => {
      const found: Record<string, { geo: THREE.BufferGeometry; tone: string }> = {};
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        // creased normals, and UVs that stack the print's layer lines upward
        const geo = creasedNormals(mesh.geometry, 0.7), pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) { uv[i * 2] = (pos.getX(i) + pos.getZ(i)) * 30; uv[i * 2 + 1] = pos.getY(i) / 0.008; }
        geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        mesh.geometry.dispose();
        found[mesh.name] = { geo, tone: (mesh.userData.tone as string) ?? "dark" };
      });
      // each part turns about its own middle; a part of two meshes shares the first one's
      const centre: Record<string, THREE.Vector3> = {};
      for (const item of ITEMS) item.nodes.forEach((name) => {
        if (centre[name] || !found[name]) return;
        const lead = found[item.nodes[0]].geo;
        if (!centre[item.nodes[0]]) { lead.computeBoundingBox(); centre[item.nodes[0]] = lead.boundingBox!.getCenter(new THREE.Vector3()); }
        centre[name] = centre[item.nodes[0]];
      });
      const moved = new Set<string>();
      for (const name in centre) if (!moved.has(name)) { moved.add(name); const c = centre[name]; found[name].geo.translate(-c.x, -c.y, -c.z); found[name].geo.computeBoundingSphere(); }

      for (const item of ITEMS) {
        const srcs = item.nodes.map((n) => found[n]).filter(Boolean);
        const board = item.id === "board";
        if (!srcs.length && !board) continue;
        const home = new THREE.Vector3(), quat = new THREE.Quaternion();
        if (board) home.set(0, KIT.floor - BOARD.thick / 2, KIT.footMid); // under the middle of the feet
        else if (item.act) {
          _m.fromArray(ACTUATORS[item.act].at);
          home.copy(centre[item.nodes[0]]).applyMatrix4(_m);
          quat.setFromRotationMatrix(_m);
        } else home.copy(centre[item.nodes[0]]).multiply(_v.set(item.mirror ? -1 : 1, 1, 1));
        const parent = links[item.link];
        const pivot = new THREE.Group(), ghost = new THREE.Group();
        for (const g of [pivot, ghost]) { g.position.copy(home); g.quaternion.copy(quat); if (item.mirror) g.scale.x = -1; parent.add(g); }
        const meshes: THREE.Mesh[] = [], mats: THREE.MeshStandardMaterial[] = [];
        let r = 0.01;
        const add = (geo: THREE.BufferGeometry, tone: string) => {
          const mat = TONE[tone]();
          if (tone === "glow") mat.userData.glows = true; else { mat.emissive = accent.clone(); mat.emissiveIntensity = 0; }
          mat.transparent = true;
          const mesh = new THREE.Mesh(geo, mat), outline = new THREE.Mesh(geo, ghostLater);
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.renderOrder = SOLID;
          outline.renderOrder = CLEAR;
          pivot.add(mesh);
          ghost.add(outline);
          meshes.push(mesh); mats.push(mat);
          r = Math.max(r, geo.boundingSphere!.radius);
        };
        if (board) { const geo = new THREE.BoxGeometry(BOARD.wide, BOARD.thick, BOARD.deep); geo.computeBoundingSphere(); add(geo, "wood"); }
        else srcs.forEach((s) => add(s.geo, s.tone));
        const piece: Piece = {
          id: item.id, step: ITEM_STEP[item.id] ?? 0, prop: PROPS.has(item.id), shell: PART[item.part]?.kind === "print", actuator: !!item.act && !PROPS.has(item.id),
          pivot, meshes, mats, ghost, home, quat, mirror: !!item.mirror, r,
          state: DONE, cue: null, rig: null, glass: false, lit: false, landed: true, op: 1, glow: 0,
        };
        pieces.push(piece);
        byId[item.id] = piece;
      }

      for (const [id, g] of Object.entries(FASTENERS)) {
        const host = INSERT_HOST[id];
        if (host) {
          // inserts are pressed into a print and travel with it from then on
          const sided = host.endsWith("_L"), geo = geoOf(g.kind, g.length);
          g.at.forEach((a, index) => {
            const h = byId[sided && index >= g.at.length / 2 ? host.replace(/_L$/, "_R") : host];
            if (!h) return;
            const p = new THREE.Vector3(...a.p), d = new THREE.Vector3(...a.d), q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, d);
            const inv = new THREE.Matrix4().compose(h.home, h.quat, _s.set(h.mirror ? -1 : 1, 1, 1)).invert();
            const mesh = new THREE.Mesh(geo, matOf(g.kind));
            mesh.matrixAutoUpdate = false;
            mesh.renderOrder = SOLID;
            const homeLocal = new THREE.Matrix4().compose(p, q, _s.set(1, 1, 1)).premultiply(inv);
            mesh.matrix.copy(homeLocal);
            h.pivot.add(mesh);
            inserts.push({ id, index, mesh, host: h, inv, homeLocal, p, d, q, len: g.length, state: DONE, depart: 0, slot: 0 });
          });
          continue;
        }
        const where = FIX_LINK[id], arm = !(where in links);
        for (const side of arm ? SIDES : [null]) {
          const n = arm ? g.at.length / 2 : g.at.length, first = side === "R" ? n : 0;
          const mesh = new THREE.InstancedMesh(geoOf(g.kind, g.length), matOf(g.kind), n);
          mesh.frustumCulled = false;
          mesh.castShadow = true;
          mesh.renderOrder = SOLID;
          links[arm ? `${where}_${side}` : where].add(mesh);
          const at = g.at.slice(first, first + n);
          fixes.push({
            id, kind: g.kind, len: g.length, mesh, first, n,
            p: at.map((a) => new THREE.Vector3(...a.p)), d: at.map((a) => new THREE.Vector3(...a.d)), q: at.map((a) => new THREE.Quaternion().setFromUnitVectors(Y_AXIS, _v.set(...a.d))),
            state: new Uint8Array(n).fill(DONE), depart: new Float32Array(n), slot: new Int8Array(n), rig: new Array(n).fill(null), live: false,
          });
        }
      }
      loaded = dirty = true;
    });
  };

  /* ---- a step, laid out ---- */
  let cur: number | null = null, topic: string | null = null, dirty = false, tt = 99, fixGlow = 0, fixGlowGoal = 0;
  let rigVec: Record<string, [number, number, number]> = {}, seatAt: Record<string, number> = {};
  /* Joints a step holds turned, so its parts go on the way they really do: an arm goes onto its
     shoulder held out to the side, because the hip and the thigh are under it when it hangs. Each
     eases to where the step wants it, so the arm swings out and then hangs. Keys are "joint side". */
  const poseNow = new Map<string, number>(), poseGoal = new Map<string, number>();
  let posed = false, poseSet: unknown = null;
  const _a = new THREE.Vector3(), _up = new THREE.Vector3(), _q3 = new THREE.Quaternion();
  /** a point of the robot's own frame, as a turned section of the robot sees it */
  const pointIn = (parent: THREE.Object3D, v: THREE.Vector3, out: THREE.Vector3) => (posed ? parent.worldToLocal(group.localToWorld(out.copy(v))) : out.copy(v));
  const dirIn = (parent: THREE.Object3D, v: THREE.Vector3, out: THREE.Vector3) => (posed ? out.copy(v).applyQuaternion(parent.getWorldQuaternion(_q3).invert()) : out.copy(v));
  const rigK = (rig: string) => { const at = seatAt[rig]; return at === undefined ? 1 : 1 - ss(clamp01((tt - at) / TIME.seat)); };
  const rigOff = (rig: string | null, out: THREE.Vector3) => (rig && rigVec[rig] ? out.fromArray(rigVec[rig]).multiplyScalar(rigK(rig)) : out.set(0, 0, 0));
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const apply = () => {
    dirty = false;
    rest();
    const step = cur === null ? null : FLAT[cur];
    const look: Look = (step ? undefined : TOPICS.find((t) => t.id === topic)?.look) ?? {};
    rigVec = step?.rigs ?? {};
    poseSet = null; // the pose itself is chosen in update(): a step can change it part-way through
    seatAt = {};
    step?.seats.forEach((s) => { seatAt[s.rig] = s.at; });
    fixGlowGoal = look.lit === "fasteners" ? 0.75 : 0;
    // when each of the step's fasteners leaves the edge of the screen, and which pile it leaves from
    const sched = new Map<string, { depart: number; slot: number; rig: string | null }>();
    icons.forEach((icon) => { icon.visible = false; icon.geometry = noGeo; });
    step?.cues.forEach((c) => {
      if (c.kind !== "fix") return;
      let k = 0;
      const over = spreadOf(c.count), first = FASTENERS[c.ranges[0].id];
      icons[c.slot].geometry = geoOf(first.kind, first.length);
      icons[c.slot].material = matOf(first.kind);
      for (const r of c.ranges) for (let i = 0; i < r.count; i++) sched.set(`${r.id}:${r.from + i}`, { depart: c.at + (k++ / c.count) * over, slot: c.slot, rig: c.rig });
    });
    const asideOf = (s: number) => !!step?.aside?.includes(FLAT[s].stage);
    const lifted = (s: number) => (step?.lift && FLAT[s].stage === step.lift.stage ? step.lift.rig : null);
    for (const p of pieces) {
      p.cue = null; p.rig = null; p.landed = true;
      if (!step) {
        p.state = p.prop ? OFF : DONE;
        p.glass = look.glass === "shells" ? p.shell : !!look.glass?.includes(p.id);
        p.lit = look.lit === "actuators" ? p.actuator : Array.isArray(look.lit) && look.lit.includes(p.id);
      } else {
        p.state = p.prop ? (p.step === cur ? NOW : OFF) : p.step > cur! || asideOf(p.step) ? LATER : p.step === cur ? NOW : DONE;
        p.glass = !!step.glass?.includes(p.id);
        p.lit = false;
        if (p.state === NOW) {
          p.cue = (step.cues.find((c) => c.kind === "item" && c.id === p.id) as Piece["cue"]) ?? null;
          p.rig = p.cue?.rig ?? null;
          p.landed = false;
        } else if (p.state === DONE) p.rig = lifted(p.step);
      }
      p.pivot.position.copy(p.home);
      p.pivot.quaternion.copy(p.quat);
      p.pivot.scale.set(p.mirror ? -1 : 1, 1, 1);
      p.pivot.visible = p.state !== OFF;
      p.ghost.visible = p.state === LATER || p.state === NOW;
      for (const g of p.ghost.children) (g as THREE.Mesh).material = p.state === NOW ? ghostTarget : ghostLater;
      for (const m of p.meshes) { m.visible = p.state >= DONE; m.castShadow = p.state === DONE; }
    }
    for (const f of fixes) {
      f.live = false;
      for (let i = 0; i < f.n; i++) {
        const at = FIX_STEP[f.id][f.first + i], s = sched.get(`${f.id}:${f.first + i}`);
        f.rig[i] = null;
        if (!step) f.state[i] = DONE;
        else if (s && at === cur) { f.state[i] = NOW; f.depart[i] = s.depart; f.slot[i] = s.slot; f.rig[i] = s.rig; f.live = true; }
        else if (at < 0 || at >= cur! || asideOf(at)) f.state[i] = OFF;
        else { f.state[i] = DONE; f.rig[i] = lifted(at); if (f.rig[i]) f.live = true; }
        if (f.state[i] === DONE) f.mesh.setMatrixAt(i, _m.compose(f.p[i], f.q[i], _s.set(1, 1, 1))); else f.mesh.setMatrixAt(i, hide);
      }
      f.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const n of inserts) {
      const at = FIX_STEP[n.id][n.index], s = sched.get(`${n.id}:${n.index}`);
      if (!step) n.state = DONE;
      else if (s && at === cur) { n.state = NOW; n.depart = s.depart; n.slot = s.slot; }
      else n.state = at >= 0 && at < cur! && n.host.state >= DONE ? DONE : OFF;
      n.mesh.matrix.copy(n.homeLocal);
      n.mesh.visible = n.state === DONE;
    }
    tt = step && !opts.reducedMotion ? 0 : 99;
  };

  const camFwd = new THREE.Vector3(), camUp = new THREE.Vector3(), pre = new THREE.Vector3(), pos = new THREE.Vector3(), off = new THREE.Vector3(), iconQ = new THREE.Quaternion();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, 0, Math.PI + 0.6, "ZXY"));
  const place = (el: HTMLElement, x: number, y: number) => { el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; };
  const sweep = (d: (typeof DEMO)[number], u: number) => {
    const A = Math.abs(d.to), B = Math.abs(d.to - d.from), C = Math.abs(d.from);
    let s = u * (A + B + C);
    if (s < A) return d.to * ss(s / A);
    s -= A;
    if (s < B) return d.to + (d.from - d.to) * ss(s / B);
    return C ? d.from * (1 - ss(clamp01((s - B) / C))) : 0;
  };

  const update: BudEv2["update"] = ({ real, time, show, camera, dist, width, height, frame, tags }) => {
    const on = loaded && show > 0.01;
    group.visible = sheet.visible = on;
    if (!on) { for (let i = 0; i < TRAY; i++) tags[i]?.classList.add("is-hidden"); return; }
    if (dirty) apply();
    if (show > 0.9 && tt < 90) tt += real;
    const step = cur === null ? null : FLAT[cur], ease = opts.reducedMotion ? 1 : 1 - Math.exp(-real * 6);
    const tall = camera.aspect < 0.9;
    camera.getWorldDirection(camFwd);
    sheet.position.copy(camera.position).addScaledVector(camFwd, 2);
    sheet.quaternion.copy(camera.quaternion);
    (sheet.material as THREE.MeshBasicMaterial).opacity = 0.78 * show;

    // the step's pose: what it starts with, then whatever it has changed to by now
    let pose = step?.pose ?? NO_POSE;
    for (const s of step?.swings ?? []) if (tt >= s.at) pose = s.pose;
    if (pose !== poseSet) { poseSet = pose; poseGoal.clear(); pose.forEach(([joint, side, angle]) => poseGoal.set(`${joint} ${side}`, angle)); }
    rest();
    posed = false;
    const swingEase = opts.reducedMotion ? 1 : 1 - Math.exp(-real * 3.5);
    for (const key of new Set([...poseNow.keys(), ...poseGoal.keys()])) {
      const goal = poseGoal.get(key) ?? 0;
      let now = poseNow.get(key) ?? 0;
      now += (goal - now) * swingEase;
      if (Math.abs(goal - now) < 2e-4) now = goal;
      if (now === 0) { poseNow.delete(key); continue; }
      poseNow.set(key, now);
      const [joint, side] = key.split(" ") as [JointId, Side];
      turnSide(joint, side, now);
      posed = true;
    }
    if (posed) group.updateMatrixWorld(true);

    // where things wait: a column down the right edge of a wide screen, a row across the top of a tall one
    const n = step?.demo ? 0 : step?.cues.length ?? 0;
    let Rw = 0.02, R = 0.1;
    if (n) {
      camera.updateMatrixWorld();
      camera.getWorldDirection(camFwd);
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      iconQ.copy(camera.quaternion).multiply(tilt);
      const cols = tall ? (n > 4 ? Math.ceil(n / 2) : n) : n > 7 ? 2 : 1, rows = Math.ceil(n / cols);
      R = tall ? Math.min(0.062, 0.34 / cols) : Math.min(0.13, 0.56 / rows); // a piece's radius on screen, as a share of half the height
      const depth = dist * 0.7;
      Rw = R * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      for (let i = 0; i < n; i++) {
        const c = tall ? i % cols : Math.floor(i / rows), r = tall ? Math.floor(i / cols) : i % rows;
        const nx = tall ? ((c + 0.5) / cols - 0.5) * Math.min(1.7, 0.46 * cols) : 0.8 - ((cols - 1 - c) * R * 2.8) / camera.aspect;
        const ny = tall ? 0.74 - r * 0.2 : 0.02 + ((rows - 1) / 2 - r) * Math.min(R * 2.9, 1.5 / rows);
        const a = trayAt[i].set(nx, 1 - (1 - ny) * frame, 0.5).unproject(camera).sub(camera.position);
        a.multiplyScalar(depth / a.dot(camFwd)).add(camera.position);
        const tag = tags[i], cue = step!.cues[i], waiting = tt - 0.1 - i * 0.05 >= 0 && tt < cue.at + 0.03;
        if (tag) {
          _v.copy(a).project(camera);
          place(tag, (_v.x * 0.5 + 0.5) * width, (-_v.y * 0.5 + 0.5) * height + R * height * frame * 0.5 + 6);
          tag.classList.toggle("is-hidden", tall || !waiting);
        }
        a.y -= GROUND; // from here on, in the robot's own frame
      }
    }
    for (let i = n; i < TRAY; i++) if (!step?.demo) tags[i]?.classList.add("is-hidden");

    // the printed and bought pieces
    for (const p of pieces) {
      if (p.state === OFF) continue;
      let op = p.glass && p.landed ? 0.26 : 1, glow = p.lit ? 0.55 + 0.12 * Math.sin(time * 1.5) : 0;
      if (p.state === NOW && p.cue) {
        const c = p.cue, tIn = tt - 0.1 - c.slot * 0.05, go = clamp01((tt - c.at) / TIME.fly);
        const seated = !p.rig || rigK(p.rig) < 0.02;
        pre.copy(p.home).add(rigOff(p.rig, off));
        if (c.from) pre.add(_v.fromArray(c.from));
        let scale = 1;
        if (go < 1) {
          const e = ss(go), a = pointIn(p.pivot.parent!, trayAt[c.slot], _a), grow = clamp01(tIn / 0.35), pop = 1 - Math.pow(1 - grow, 3) * (1 - 1.6 * grow);
          pos.lerpVectors(a, pre, e).addScaledVector(dirIn(p.pivot.parent!, camUp, _up), Math.sin(Math.PI * e) * 0.1 * a.distanceTo(pre));
          scale = THREE.MathUtils.lerp(Math.min(6, Rw / p.r) * pop, 1, ss(clamp01(go / 0.85)));
          p.pivot.quaternion.setFromAxisAngle(Y_AXIS, (1 - e) * 0.32 * Math.sin(time * 0.7 + c.slot * 1.3)).multiply(p.quat);
          p.landed = false;
          glow = 0.05;
        } else {
          const k = c.from ? clamp01((tt - c.at - TIME.fly) / TIME.slide) : 1;
          pos.copy(pre);
          if (c.from) pos.addScaledVector(_v.fromArray(c.from), -ss(k));
          p.pivot.quaternion.copy(p.quat);
          p.landed = k >= 1;
          glow = p.landed ? 0 : 0.05;
        }
        p.pivot.position.copy(pos);
        p.pivot.scale.set(p.mirror ? -scale : scale, scale, scale);
        const there = tIn >= 0;
        for (const m of p.meshes) { m.visible = there; m.castShadow = p.landed && seated; }
        p.ghost.visible = !(p.landed && seated);
        if (!there) p.op = 1;
      } else if (p.state === DONE && p.rig) p.pivot.position.copy(p.home).add(rigOff(p.rig, off));
      p.op += (op - p.op) * ease;
      p.glow += (glow - p.glow) * ease;
      // what can be seen through is drawn after what cannot, so it always tints what is behind it
      const o = p.op * show, order = p.op < 0.98 ? CLEAR : SOLID;
      for (const m of p.meshes) m.renderOrder = order;
      for (const m of p.mats) {
        m.opacity = o;
        m.depthWrite = o > 0.55;
        if (!m.userData.glows) m.emissiveIntensity = p.glow;
      }
    }

    // screws, dowels and the rest: each from its pile to its own hole, then driven in
    let mark = 0;
    const markAt = markGeo.attributes.position as THREE.BufferAttribute;
    const fly = (parent: THREE.Object3D, depart: number, slot: number, p: THREE.Vector3, d: THREE.Vector3, q: THREE.Quaternion, len: number, r: number, rig: string | null) => {
      const go = clamp01((tt - depart) / TIME.fixFly), reach = len + 0.004, k = ss(clamp01((tt - depart - TIME.fixFly) / TIME.drive));
      pre.copy(p).add(rigOff(rig, off));
      if (k < 1 && mark < MARKS) { // its hole stays ringed until it is home
        if (posed) group.worldToLocal(parent.localToWorld(_a.copy(pre))); else _a.copy(pre);
        markAt.setXYZ(mark++, _a.x, _a.y, _a.z);
      }
      if (tt < depart) return -1; // still in its pile
      pre.addScaledVector(d, -reach);
      if (go < 1) {
        const e = ss(go), a = pointIn(parent, trayAt[slot], _a);
        pos.lerpVectors(a, pre, e).addScaledVector(dirIn(parent, camUp, _up), Math.sin(Math.PI * e) * 0.08 * a.distanceTo(pre));
        _q.copy(iconQ);
        if (posed) _q.premultiply(parent.getWorldQuaternion(_q3).invert());
        _q.slerp(q, e);
        return THREE.MathUtils.lerp(Math.min(14, (Rw * 0.8) / r), 1, ss(clamp01(go / 0.8)));
      }
      pos.copy(pre).addScaledVector(d, reach * k);
      _q.copy(q);
      return 1;
    };
    for (const f of fixes) {
      if (!f.live) continue;
      const r = f.mesh.geometry.boundingSphere!.radius;
      for (let i = 0; i < f.n; i++) {
        if (f.state[i] === NOW) {
          const s = fly(f.mesh.parent!, f.depart[i], f.slot[i], f.p[i], f.d[i], f.q[i], f.len, r, f.rig[i]);
          f.mesh.setMatrixAt(i, s < 0 ? hide : _m.compose(pos, _q, _s.setScalar(s)));
        } else if (f.state[i] === DONE && f.rig[i]) f.mesh.setMatrixAt(i, _m.compose(pos.copy(f.p[i]).add(rigOff(f.rig[i], off)), f.q[i], _s.set(1, 1, 1)));
      }
      f.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const ins of inserts) {
      if (ins.state !== NOW) continue;
      const s = fly(ins.host.pivot.parent!, ins.depart, ins.slot, ins.p, ins.d, ins.q, ins.len, ins.mesh.geometry.boundingSphere!.radius, null);
      ins.mesh.visible = s >= 0;
      if (s >= 0) ins.mesh.matrix.compose(pos, _q, _s.setScalar(s)).premultiply(ins.inv);
    }
    markAt.needsUpdate = true;
    markGeo.setDrawRange(0, mark);
    marks.visible = mark > 0;
    markMat.opacity = show * (0.75 + 0.25 * Math.sin(time * 4));
    ghostTarget.opacity = show * (0.17 + 0.05 * Math.sin(time * 3));
    ghostLater.opacity = show * 0.05;
    fixGlow += (fixGlowGoal - fixGlow) * ease;
    fixMats.forEach((m) => {
      m.opacity = show;
      m.emissiveIntensity = fixGlow;
    });
    // the pile each group leaves from: one fastener drawn large, until the last has gone
    step?.cues.forEach((c) => {
      if (c.kind !== "fix" || step.demo) return;
      const icon = icons[c.slot], tIn = tt - 0.1 - c.slot * 0.05, grow = clamp01(tIn / 0.35), left = clamp01((tt - c.at) / spreadOf(c.count));
      icon.visible = tIn >= 0 && left < 1;
      if (!icon.visible) return;
      const pop = 1 - Math.pow(1 - grow, 3) * (1 - 1.6 * grow);
      icon.position.copy(trayAt[c.slot]);
      icon.quaternion.copy(iconQ).multiply(_q2.setFromAxisAngle(Y_AXIS, time * 0.6));
      icon.scale.setScalar(Math.min(14, (Rw * 0.8) / icon.geometry.boundingSphere!.radius) * pop * (1 - 0.5 * left));
    });

    // the last step: each joint in turn through the range the kit checked
    if (step?.demo) {
      const s = opts.reducedMotion ? -1 : tt - step.end - 0.4;
      let active = -1;
      if (s >= 0) {
        let u = s % DEMO_SECONDS;
        for (let i = 0; i < DEMO.length; i++) {
          const d = DEMO[i];
          if (u < d.seconds) {
            const k = u / d.seconds;
            active = i;
            turn(d.joint, sweep(d, k));
            // a twist is shown with the arm held out: hanging, the hand would turn into the thigh
            if (d.hold) turn(d.hold[0], d.hold[1] * ss(clamp01(k / 0.1)) * ss(clamp01((1 - k) / 0.1)));
            break;
          }
          u -= d.seconds;
        }
      }
      // its name rides beside the joint that is moving
      for (let i = 0; i < TRAY; i++) {
        const tag = tags[i];
        if (!tag) continue;
        if (i !== active) { tag.classList.add("is-hidden"); continue; }
        const j = JOINTS[DEMO[i].joint];
        group.localToWorld(_w.set(j.at[0], j.at[1], j.at[2])).project(camera);
        place(tag, (_w.x * 0.5 + 0.5) * width - (DEMO[i].joint === "waist" ? 0 : 0.11 * height), (-_w.y * 0.5 + 0.5) * height + (DEMO[i].joint === "waist" ? 0.1 * height : 0));
        tag.classList.remove("is-hidden");
      }
    }
  };

  return {
    group, anchors, load, update,
    setStep: (index) => { cur = index !== null && FLAT[index] ? index : null; dirty = true; },
    setTopic: (id) => { topic = id; if (cur === null) dirty = true; },
  };
}
