/* The 3D scene behind the garage: the humanoid robot, the motion model living inside its head,
   and a Mixamo character beside it performing the same motion.
   Plain three.js, no React wrapper, so the whole thing mounts and disposes in one place.
   The animation is an illustration of the pipeline, not live model output. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { creasedNormals } from "./creased";
import { PROMPTS } from "./prompts";
import { buildHardware, type Hardware, type HardwareId } from "./hardware";
import { buildMinE, type MinE } from "./minE";
import { buildBudEv2 } from "./budEv2Scene";
import { ALL_VIEW as BUDE_ALL, FLAT as BUDE_FLAT, TOPICS as BUDE_TOPICS } from "./budEv2";
import { FLAT, PLAY, REGION_START, SPOTS, STAGGER, TRAY, regionOf, settleSeconds, type Demo, type FlatStep, type Region } from "./minEAssembly";
import { SCALE as MINE_SCALE, WAIST as MINE_WAIST, WAIST_FULL, bodyPose, type GroupId } from "./minEPlan";
import { buildGarage, type GarageData } from "./garage";
import { EXHIBIT_PAGE_IDS, type ExhibitPage } from "./content";
import type { BrowseSection } from "./exhibitItems";
import { buildArchitecture } from "./architecture";
import { ASSEMBLY_COMPLETE, buildRobotAssembly } from "./assembly";


const ACCENT = 0x4b9cd3; // Carolina blue
const ACCENT_CSS = "#4b9cd3";
const PALETTE = {
  ink: 0xffffff, dim: 0x34383e, cover: 0xecebe6, frame: 0x9a9c9f, stand: 0x1b1d20, skin: 0xdedcd5,
  tokenBg: "#0a0a0a", tokenInk: "#ffffff", tokenLine: "rgba(255,255,255,0.45)", tokenSide: 0x2a2a2a,
};
type Palette = typeof PALETTE;
const HIP_H = 0.93;

const JOINTS = [
  "spine", "chest", "head",
  "shL", "elL", "shR", "elR",
  "hipL", "knL", "anL", "hipR", "knR", "anR",
] as const;
type JointName = (typeof JOINTS)[number];
type Pose = { y: number; z: number; ry: number; r: Record<JointName, [number, number, number]> };

const newPose = (): Pose => {
  const r = {} as Pose["r"];
  JOINTS.forEach((j) => (r[j] = [0, 0, 0]));
  return { y: 0, z: 0, ry: 0, r };
};

/* Rotation conventions: the figure faces +z (the camera), its left side is +x.
   Negative rx swings a limb forward; +rz lifts a left limb outward, -rz a right one.
   Motions 0-3 are the prompts; anything else (REST) is standing still. */
const REST = 4;
function poseFor(motion: number, t: number, out: Pose) {
  out.y = 0; out.z = 0; out.ry = 0;
  JOINTS.forEach((j) => { const a = out.r[j]; a[0] = 0; a[1] = 0; a[2] = 0; });
  const r = out.r;
  if (motion === REST) return; // every joint at zero: the pose the tour's hardware and cables are laid out in
  r.shL[2] = 0.09; r.shR[2] = -0.09;
  r.elL[0] = -0.12; r.elR[0] = -0.12;
  r.chest[0] = Math.sin(t * 1.6) * 0.015;

  if (motion === 0) {
    // wave: right arm up, forearm swings about vertical
    r.shR[2] = -1.15 + Math.sin(t * 2.2) * 0.05;
    r.elR[0] = 0;
    r.elR[2] = -1.8 + Math.sin(t * 6) * 0.35;
    r.spine[2] = 0.04;
    r.head[2] = 0.07 + Math.sin(t * 7) * 0.02;
    r.head[1] = -0.12;
    r.shL[2] = 0.14;
  } else if (motion === 1) {
    // double-biceps flex: upper arms level, forearms curl up and in, held then eased off
    const p = 0.5 - 0.5 * Math.cos(t * 3.4);
    const f = p * p * (3 - 2 * p);
    r.shL[2] = 1.38 + 0.14 * f; r.shR[2] = -(1.38 + 0.14 * f);
    r.elL[0] = 0; r.elR[0] = 0;
    r.elL[2] = 1.35 + 0.8 * f; r.elR[2] = -(1.35 + 0.8 * f);
    r.chest[0] = -0.05 - 0.06 * f; r.spine[0] = -0.03 * f;
    const look = Math.sin(t * 0.85); // admire one arm, then the other
    r.head[1] = look * 0.45; r.chest[1] = look * 0.1;
    r.hipL[2] = 0.1; r.hipR[2] = -0.1; r.anL[2] = -0.1; r.anR[2] = 0.1;
    out.y = -0.86 * (1 - Math.cos(0.1));
  } else if (motion === 2) {
    // deep squat
    const raw = 0.5 - 0.5 * Math.cos(t * 2.2);
    const s = raw * raw * (3 - 2 * raw);
    const hip = 1.25 * s, shin = 0.95 * s;
    r.hipL[0] = -hip; r.hipR[0] = -hip;
    r.knL[0] = hip + shin; r.knR[0] = hip + shin;
    r.anL[0] = -shin; r.anR[0] = -shin;
    out.y = -(0.44 * (1 - Math.cos(hip)) + 0.42 * (1 - Math.cos(shin)));
    out.z = -(0.44 * Math.sin(hip) - 0.42 * Math.sin(shin));
    r.spine[0] = 0.45 * s; r.chest[0] = 0.15 * s; r.head[0] = -0.3 * s;
    r.shL[0] = -1.45 * s; r.shR[0] = -1.45 * s;
  } else if (motion === 3) {
    // dance: knees bounce on every beat while the arms trade places, one pointing up, one tucked in
    const w = t * 5, s = Math.sin(w);
    const beat = 0.5 + 0.5 * Math.cos(w * 2);
    const h = 0.5 + 0.5 * s, a = h * h * (3 - 2 * h), b = 1 - a; // a: right arm up, b: left arm up
    const k = 0.14 + 0.16 * beat;
    r.hipL[0] = -k; r.hipR[0] = -k; r.knL[0] = 2 * k; r.knR[0] = 2 * k; r.anL[0] = -k; r.anR[0] = -k;
    out.y = -0.86 * (1 - Math.cos(k));
    out.ry = s * 0.14;
    r.spine[2] = s * 0.1; r.chest[2] = s * 0.05; r.chest[1] = -s * 0.18;
    r.head[1] = -s * 0.3; r.head[0] = 0.07 * beat; r.head[2] = s * 0.06;
    r.shR[2] = -(0.35 + 2.2 * a); r.shR[0] = -0.5 * b;
    r.elR[0] = -(1.5 + 0.2 * beat) * b; r.elR[2] = -0.2 * a;
    r.shL[2] = 0.35 + 2.2 * b; r.shL[0] = -0.5 * a;
    r.elL[0] = -(1.5 + 0.2 * beat) * a; r.elL[2] = 0.2 * b;
  }
}

/* A figure's smoothed pose. The same Pose drives both real models below. */
type Figure = { cur: Pose; motion: number; follow: number };
const newFigure = (follow: number): Figure => ({ cur: newPose(), motion: 0, follow });

function smoothPose(fig: Figure, target: Pose, k: number) {
  const c = fig.cur;
  c.y += (target.y - c.y) * k;
  c.z += (target.z - c.z) * k;
  c.ry += (target.ry - c.ry) * k;
  for (const j of JOINTS) {
    const a = c.r[j], b = target.r[j];
    a[0] += (b[0] - a[0]) * k; a[1] += (b[1] - a[1]) * k; a[2] += (b[2] - a[2]) * k;
  }
}

const _e = new THREE.Euler(), _r = new THREE.Quaternion(), _t = new THREE.Quaternion();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const rot = (a: [number, number, number]) => _r.setFromEuler(_e.set(a[0], a[1], a[2], "XYZ"));

/* ---- the human: Mixamo "X Bot" character, a real skinned mesh ----
   The pose is authored for an arms-down figure whose joints are world-aligned at rest.
   Each Mixamo bone gets  local = restLocal * W^-1 * R * W  where W is the bone's rest
   orientation in the character's frame, which makes R act as if the bone were world-aligned. */
type Human = {
  root: THREE.Group;
  skin?: THREE.MeshStandardMaterial;
  accent?: THREE.MeshStandardMaterial;
  ready: boolean;
  bones: Record<string, { bone: THREE.Object3D; L: THREE.Quaternion; W: THREE.Quaternion; Wi: THREE.Quaternion }>;
  hipsRest: THREE.Vector3;
  toHips: THREE.Matrix3;
  scale: number;
};
const HUMAN_BONES: Record<string, string> = {
  hips: "Hips", spine: "Spine", chest: "Spine2", head: "Head",
  shL: "LeftArm", elL: "LeftForeArm", haL: "LeftHand", shR: "RightArm", elR: "RightForeArm", haR: "RightHand",
  hipL: "LeftUpLeg", knL: "LeftLeg", anL: "LeftFoot", hipR: "RightUpLeg", knR: "RightLeg", anR: "RightFoot",
};
function loadHuman(loader: GLTFLoader, url: string, pal: () => Palette): Human {
  const h: Human = { root: new THREE.Group(), ready: false, bones: {}, hipsRest: new THREE.Vector3(), toHips: new THREE.Matrix3(), scale: 1 };
  loader.load(url, (gltf) => {
    const model = gltf.scene;
    const skin = (h.skin = new THREE.MeshStandardMaterial({ color: pal().skin, roughness: 0.55, metalness: 0.05 }));
    const joint = (h.accent = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.5, metalness: 0.1, emissive: ACCENT, emissiveIntensity: 0.25 }));
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.frustumCulled = false; // it is a projection: it stands on its own pad of light and casts no shadow in the room
      const old = m.material as THREE.Material;
      m.material = /joint/i.test(old.name) ? joint : skin;
      old.dispose();
    });
    h.root.add(model);
    h.root.updateWorldMatrix(true, true);
    const rootInv = h.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    for (const [key, name] of Object.entries(HUMAN_BONES)) {
      const bone = model.getObjectByName("mixamorig" + name);
      if (!bone) return;
      const W = rootInv.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
      h.bones[key] = { bone, L: bone.quaternion.clone(), W, Wi: W.clone().invert() };
    }
    const hips = h.bones.hips.bone;
    h.hipsRest.copy(hips.position);
    h.toHips.setFromMatrix4(new THREE.Matrix4().copy(hips.parent!.matrixWorld).invert().multiply(h.root.matrixWorld));
    h.scale = (hips.getWorldPosition(new THREE.Vector3()).y - h.root.getWorldPosition(new THREE.Vector3()).y) / HIP_H;
    h.ready = true;
  });
  return h;
}
const DOWN = { L: new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -Math.PI / 2), R: new THREE.Quaternion().setFromAxisAngle(Z_AXIS, Math.PI / 2) };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
function driveHuman(h: Human, c: Pose, lookX: number, lookY: number) {
  if (!h.ready) return;
  const set = (key: string, R: THREE.Quaternion) => {
    const b = h.bones[key];
    b.bone.quaternion.copy(b.L).multiply(b.Wi).multiply(R).multiply(b.W);
  };
  set("hips", _q.setFromAxisAngle(_v.set(0, 1, 0), c.ry));
  h.bones.hips.bone.position.copy(h.hipsRest).add(_v.set(0, c.y * h.scale, c.z * h.scale).applyMatrix3(h.toHips));
  set("spine", rot(c.r.spine));
  set("chest", rot(c.r.chest));
  set("head", rot([c.r.head[0] + lookY * 0.2, c.r.head[1] + lookX * 0.35, c.r.head[2]]));
  for (const s of ["L", "R"] as const) {
    const down = DOWN[s];
    set("sh" + s, _q.copy(rot(c.r[("sh" + s) as JointName])).multiply(down));
    set("el" + s, _q.copy(_t.copy(down).invert()).multiply(rot(c.r[("el" + s) as JointName])).multiply(down));
    set("hip" + s, rot(c.r[("hip" + s) as JointName]));
    set("kn" + s, rot(c.r[("kn" + s) as JointName]));
    set("an" + s, rot(c.r[("an" + s) as JointName]));
  }
}

/* ---- the humanoid, assembled from printed-part meshes with each servo joint kept
   as a named node. It uses the upper body of each motion. */
/* The model's torso, chest plate and two stomach sections each arrive as one big shell, but on
   the real robot each was printed as several smaller pieces and joined. This cuts a shell the
   way a print bed forces you to: left and right halves, bands about a bed tall, and front and
   back when it is deep. `toBody` maps the geometry into the robot's own frame (x forward,
   y left, z up), where the cuts are straight. Returns one geometry per piece. */
const PRINTED_IN_PIECES = new Set(["torso_link", "chestplate_link", "top_stomach_link", "mid_stomach_link"]);
function slicePrinted(geo: THREE.BufferGeometry, toBody: THREE.Matrix4, band = 0.105) {
  type P = { l: THREE.Vector3; b: THREE.Vector3 }; // a point in the mesh's frame and in the body's
  const pos = geo.attributes.position, idx = geo.index;
  const pts: P[] = [];
  for (let i = 0; i < pos.count; i++) { const l = new THREE.Vector3().fromBufferAttribute(pos, i); pts.push({ l, b: l.clone().applyMatrix4(toBody) }); }
  let tris: [P, P, P][] = [];
  for (let i = 0, n = idx ? idx.count : pos.count; i < n; i += 3) tris.push([pts[idx ? idx.getX(i) : i], pts[idx ? idx.getX(i + 1) : i + 1], pts[idx ? idx.getX(i + 2) : i + 2]]);
  const box = new THREE.Box3().setFromPoints(pts.map((p) => p.b)), size = box.getSize(new THREE.Vector3());
  const cuts: [number, number][] = []; // [axis, where]
  if (box.min.y < -0.03 && box.max.y > 0.03) cuts.push([1, 0]);
  const bands = Math.max(1, Math.round(size.z / band));
  for (let i = 1; i < bands; i++) cuts.push([2, box.min.z + (size.z * i) / bands]);
  if (size.x > 0.13) cuts.push([0, box.min.x + size.x / 2]);
  if (!cuts.length) return [geo];
  const mix = (a: P, b: P, t: number): P => ({ l: a.l.clone().lerp(b.l, t), b: a.b.clone().lerp(b.b, t) });
  for (const [axis, at] of cuts) {
    const next: [P, P, P][] = [];
    for (const tri of tris) {
      const d = tri.map((p) => p.b.getComponent(axis) - at);
      const above = d.map((x) => x > 1e-6), n = above.filter(Boolean).length;
      if (n === 0 || n === 3) { next.push(tri); continue; }
      // rotate so `a` is the corner alone on its side, then cut the two edges that leave it
      const k = above.findIndex((x) => x === (n === 1));
      const a = tri[k], b = tri[(k + 1) % 3], c = tri[(k + 2) % 3];
      const da = d[k], ab = mix(a, b, da / (da - d[(k + 1) % 3])), ac = mix(a, c, da / (da - d[(k + 2) % 3]));
      next.push([a, ab, ac], [ab, b, c], [ab, c, ac]);
    }
    tris = next;
  }
  // which piece a triangle belongs to: the cell its centre falls in
  const pieces = new Map<string, number[]>();
  const c = new THREE.Vector3();
  for (const [p, q, r] of tris) {
    c.copy(p.b).add(q.b).add(r.b).divideScalar(3);
    const key = cuts.map(([axis, at]) => (c.getComponent(axis) > at ? 1 : 0)).join("");
    let out = pieces.get(key);
    if (!out) pieces.set(key, (out = []));
    out.push(p.l.x, p.l.y, p.l.z, q.l.x, q.l.y, q.l.z, r.l.x, r.l.y, r.l.z);
  }
  return [...pieces.values()].filter((v) => v.length >= 9 * 12).map((v) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    return g;
  });
}

/* A printed part from one of min-E's own models (metres at min-E's size, y up): creased normals,
   and UVs that stack the layer lines upward at the pitch they have on the robot. */
function printed(geo: THREE.BufferGeometry) {
  const g = creasedNormals(geo, 0.7);
  const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = ((pos.getX(i) + pos.getZ(i)) * 30) / MINE_SCALE; uv[i * 2 + 1] = pos.getY(i) / (0.012 * MINE_SCALE); }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/* Heavy work on a model, in slices: hand the browser a turn whenever a slice has run past a few
   milliseconds, so scrolling and drawing go on while it is done. */
let sliceStart = 0;
const breathe = async () => {
  if (performance.now() - sliceStart < 10) return;
  await new Promise((resolve) => setTimeout(resolve, 0));
  sliceStart = performance.now();
};

type Robot = { root: THREE.Group; ready: boolean; model?: THREE.Object3D; mats?: Record<string, THREE.MeshStandardMaterial>; joints: Record<string, { node: THREE.Object3D; rest: THREE.Quaternion; axis: THREE.Vector3 }> };
function loadRobot(loader: GLTFLoader, url: string, pal: () => Palette, onReady?: (r: Robot) => void): Robot {
  const r: Robot = { root: new THREE.Group(), ready: false, joints: {} };
  loader.load(url, (gltf) => {
    const mats: Record<string, THREE.MeshStandardMaterial> = (r.mats = {
      cover: new THREE.MeshPhysicalMaterial({ color: pal().cover, roughness: 0.46, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: layerLines(), bumpScale: 0.16 }),
      frame: new THREE.MeshStandardMaterial({ color: pal().frame, roughness: 0.6, metalness: 0.1 }),
      eyeball: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
      iris: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.2, emissive: ACCENT, emissiveIntensity: 0.6 }),
      kinect: new THREE.MeshStandardMaterial({ color: 0x1d4a6b, roughness: 0.3, metalness: 0.5 }),
    });
    return (async () => {
      // split the big body shells into the pieces they were printed as, so each one joins on its own
      gltf.scene.updateWorldMatrix(true, true);
      const toBody = new THREE.Matrix4().copy(gltf.scene.matrixWorld).invert();
      const shells: THREE.Mesh[] = [];
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && PRINTED_IN_PIECES.has(o.parent?.name ?? "")) shells.push(o as THREE.Mesh); });
      for (const shell of shells) {
        await breathe();
        const pieces = slicePrinted(shell.geometry, new THREE.Matrix4().multiplyMatrices(toBody, shell.matrixWorld));
        if (pieces.length < 2) continue;
        pieces.forEach((g, i) => {
          const piece = new THREE.Mesh(g, shell.material);
          piece.name = `${shell.name || shell.parent!.name}_piece${i + 1}`;
          piece.position.copy(shell.position);
          piece.quaternion.copy(shell.quaternion);
          piece.scale.copy(shell.scale);
          shell.parent!.add(piece);
        });
        shell.parent!.remove(shell);
        shell.geometry.dispose();
      }
      const creased = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
      const meshes: THREE.Mesh[] = [];
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      for (const m of meshes) {
          if (!creased.has(m.geometry)) {
            await breathe();
            const g = creasedNormals(m.geometry, 0.7);
            // the STL parts carry no UVs; map v to print height so the layer lines stack upward
            const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
            for (let i = 0; i < pos.count; i++) { uv[i * 2] = (pos.getX(i) + pos.getY(i)) * 30; uv[i * 2 + 1] = pos.getZ(i) / 0.012; }
            g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
            creased.set(m.geometry, g);
            m.geometry.dispose();
          }
          m.geometry = creased.get(m.geometry)!;
          m.castShadow = m.receiveShadow = true;
          const old = m.material as THREE.Material;
          m.material = mats[old.name] ?? mats.frame;
      }
      gltf.scene.traverse((o) => {
        const axis = o.userData?.axis as number[] | undefined;
        if (axis) r.joints[o.name] = { node: o, rest: o.quaternion.clone(), axis: new THREE.Vector3().fromArray(axis) };
      });
      // URDF is z-up, facing +x; the scene is y-up with figures facing +z
      const zUp = new THREE.Group();
      zUp.rotation.x = -Math.PI / 2;
      zUp.add(gltf.scene);
      r.root.add(zUp);
      r.root.rotation.y = -Math.PI / 2;
      r.model = gltf.scene;
      r.ready = true;
      onReady?.(r);
    })();
  });
  return r;
}
function driveRobot(r: Robot, c: Pose, lookX: number, lookY: number, live = 1) {
  if (!r.ready) return;
  const set = (name: string, angle: number) => {
    const j = r.joints[name];
    if (j) j.node.quaternion.copy(j.rest).multiply(_q.setFromAxisAngle(j.axis, angle * live));
  };
  set("waist_pan_joint", c.ry + c.r.chest[1]);
  set("waist_roll_joint", c.r.spine[2]);
  set("head_pan_joint", c.r.head[1] + lookX * 0.45);
  set("head_tilt_joint", c.r.head[0] + lookY * 0.25);
  set("head_roll_joint", -c.r.head[2]); // this joint frame is yawed half a turn
  for (const s of ["l", "r"] as const) {
    const sh = c.r[(s === "l" ? "shL" : "shR") as JointName], el = c.r[(s === "l" ? "elL" : "elR") as JointName];
    set(s + "_shoulder_out_joint", sh[2]);
    set(s + "_shoulder_lift_joint", sh[0]);
    const side = Math.min(1, Math.abs(el[2]) / 1.2);
    set(s + "_upper_arm_roll_joint", sh[1] + (s === "l" ? 1 : -1) * side * (Math.PI / 2));
    set(s + "_elbow_flex_joint", el[0] - Math.abs(el[2]));
  }
}

function tokenMesh(word: string, hot: boolean, font: string, pal: Palette) {
  const H = 192, pad = 60;
  const canvas = document.createElement("canvas");
  let ctx = canvas.getContext("2d")!;
  const f = `500 100px ${font}`;
  ctx.font = f;
  const W = Math.ceil(ctx.measureText(word).width) + pad * 2;
  canvas.width = W; canvas.height = H;
  ctx = canvas.getContext("2d")!;
  ctx.font = f;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  if (hot) {
    ctx.fillStyle = ACCENT_CSS;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#04121c";
  } else {
    ctx.fillStyle = pal.tokenBg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.tokenLine;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.fillStyle = pal.tokenInk;
  }
  ctx.fillText(word, W / 2, H / 2 + 6);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const scale = 0.34 / H;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(W * scale, 0.34, 0.05),
    [0, 1, 2, 3, 4, 5].map((i) =>
      i === 4
        ? new THREE.MeshBasicMaterial({ map: tex })
        : new THREE.MeshBasicMaterial({ color: hot ? 0x3a7fb0 : pal.tokenSide })
    )
  );
  return { mesh, width: W * scale };
}

/* A flat spur gear: toothed outline with a bore, extruded. */
function gearGeometry(radius: number, teeth: number, thickness: number) {
  const shape = new THREE.Shape();
  const root = radius * 0.8, pitch = (Math.PI * 2) / teeth;
  // one tooth: root land, rising flank, flat tip, falling flank
  const profile: [number, number][] = [[0, root], [0.2, root], [0.33, radius], [0.62, radius], [0.75, root]];
  for (let k = 0; k < teeth; k++)
    for (const [f, r] of profile) {
      const a = (k + f) * pitch;
      if (k === 0 && f === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  shape.closePath();
  const hole = (x: number, y: number, r: number) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); shape.holes.push(h); };
  hole(0, 0, radius * 0.18);
  if (radius > 0.028) for (let k = 0; k < 5; k++) hole(Math.cos((k / 5) * 6.2832) * radius * 0.5, Math.sin((k / 5) * 6.2832) * radius * 0.5, radius * 0.14);
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: thickness * 0.14, bevelSize: radius * 0.018, bevelSegments: 2, curveSegments: 18 });
  g.translate(0, 0, -thickness / 2);
  return g;
}

/* Small tiling textures drawn on a canvas: print layer lines and brushed metal. */
function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D, n: number) => void, repeat = 1) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d")!, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  return tex;
}
const layerLines = () => canvasTexture(64, (c, n) => {
  for (let y = 0; y < n; y++) { const g = Math.round(128 + 110 * Math.sin((y / n) * Math.PI * 2 * 4)); c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(0, y, n, 1); }
});
const brushed = () => canvasTexture(256, (c, n) => {
  c.fillStyle = "#808080"; c.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const g = 90 + Math.floor(Math.random() * 90); c.fillStyle = `rgba(${g},${g},${g},0.35)`; c.fillRect(0, Math.random() * n, n, 1); }
});

export type LabScene = {
  /** stage: 0 hero, 1-4 story steps, 5 after. local: 0-1 progress through the current step's hold. */
  setStage: (s: number, local?: number) => void;
  travelToStage: (destination: number, onComplete: () => void) => boolean;
  setDuckView: (follow: boolean) => void;
  setProjects: (projects: GarageData["projects"]) => void;
  highlightProject: (key: string | null) => void;
  openExhibitPage: (page: ExhibitPage, onComplete: () => void) => boolean;
  setBrowseLayout: (section: BrowseSection, index: number) => void;
  selectExhibitItem: (section: BrowseSection, index: number) => void;
  setPrompt: (i: number) => void;
  setPointer: (x: number, y: number) => void;
  setOrbit: (yaw: number, pitch: number) => void;
  /** the "inside the robot" tour: the story steps aside and the camera orbits the robot freely */
  setInspect: (on: boolean) => void;
  /** which robot the tour shows: the InMoov as built, the plan for min-E at 64% of its size, or BUD-E v2 from its print kit */
  setTour: (which: Tour) => void;
  /** fly to one part and light it up; null goes back to the whole robot */
  inspectPart: (id: string | null) => void;
  /** min-E and BUD-E v2: show the build as it stands at this assembly step; null goes back to the finished robot */
  inspectStep: (index: number | null) => void;
  /** play the current step's arrival again */
  inspectReplay: () => void;
  /** page elements for a step: rings the scene keeps on the step's spots, and name tags under its waiting pieces */
  setStepMarks: (spots: Record<number, HTMLElement | null>, tags: Record<number, HTMLElement | null>) => void;
  inspectOrbit: (dYaw: number, dPitch: number) => void;
  inspectZoom: (factor: number) => void;
  /** page elements the scene keeps pinned over each part while the tour is open */
  setPins: (pins: Record<string, HTMLElement | null>) => void;
  /** how much of the screen's width the tour's card covers on the left, and how much is kept clear on the right, 0 to 1 */
  setInspectFrame: (left: number, right: number) => void;
  dispose: () => void;
};
export type Tour = "inmoov" | "mine" | "budev2";

/* One stage: the humanoid robot at the origin with the Mixamo character beside it.
   Page stages: 0 hero (robot), 1 language (words arriving at its head), 2 model (inside the
   head), 3 motion (the character), 4 robot (see-through, gears turning), 5 pulled back. */
export function createLabScene(canvas: HTMLCanvasElement, opts: {
  monoFont: string;
  reducedMotion: boolean;
  bubble?: HTMLElement | null;
  onDuckReady?: () => void;
  room: Omit<GarageData, "font">;
  projects: { stage: number; elements: Map<string, HTMLButtonElement> };
  exhibits: {
    stages: Record<ExhibitPage, number>;
    target: { current: HTMLAnchorElement | null };
    items: Map<number, HTMLButtonElement>;
    overlay: { current: HTMLDivElement | null };
  };
}): LabScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  // a phone's small, dense screen looks the same at 1.5 pixels per point, for little more than half the work of 2
  const phone = matchMedia("(pointer: coarse) and (max-width: 900px), (pointer: coarse) and (max-height: 500px)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
  const pal = PALETTE;
  renderer.setClearColor(0x000000, 0); // the page paints the backdrop behind the canvas
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const ink = <T extends THREE.LineBasicMaterial | THREE.MeshBasicMaterial>(m: T) => { m.color.set(pal.ink); return m; };

  const m4 = new THREE.Matrix4();
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 80);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3.5, 7, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -3.6, right: 7.6, top: 3.6, bottom: -3.6, near: 1, far: 26 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfdcf2, 0.7);
  fill.position.set(-5, 3, 2);
  scene.add(fill);
  const rim = new THREE.PointLight(ACCENT, 10, 6);
  rim.position.set(-1.3, 1.8, -1.3);
  scene.add(rim);

  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const q = new THREE.Quaternion(), sc = new THREE.Vector3();
  /* Loading without a stall. A material's shaders are compiled the first time it is drawn, and the
     frame waits for them; so a model is compiled in the background (compileAsync, on the GPU
     driver's own threads where the browser allows) and stays hidden until its shaders are ready.
     The robot on the stand is what the first screen shows, so its file is fetched first and the
     rest wait for it, rather than sharing the connection with it. */
  const loader = new GLTFLoader();
  const warming = new Set<THREE.Object3D>();
  /** compile everything under `root`, the hidden parts too, without drawing it */
  const warm = (root: THREE.Object3D) => {
    const hidden: THREE.Object3D[] = [];
    root.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    let materials: Set<THREE.Material>;
    try { materials = renderer.compile(root, camera, scene) as unknown as Set<THREE.Material>; } catch { materials = new Set(); }
    for (const o of hidden) o.visible = false;
    // wait until every program reports it is linked (three's own compileAsync throws on a material
    // that got no program), and never longer than a few seconds
    return new Promise<void>((resolve) => {
      const until = performance.now() + 4000;
      const check = () => {
        for (const m of materials) {
          const program = (renderer.properties.get(m) as { currentProgram?: { isReady: () => boolean } }).currentProgram;
          if (!program || program.isReady()) materials.delete(m);
        }
        if (!materials.size || performance.now() > until) resolve(); else setTimeout(check, 16);
      };
      check();
    });
  };
  const inScene = (o: THREE.Object3D | null) => { while (o && o !== scene) o = o.parent; return o === scene; };
  const reveal = (model: THREE.Object3D) => {
    if (!inScene(model) || !model.visible) return;
    const ready = warm(model);
    model.visible = false;
    warming.add(model);
    ready.then(() => { if (warming.delete(model)) model.visible = true; });
  };
  const FIRST = "/models/humanoid.glb";
  let firstDone = false;
  const waiting: (() => void)[] = [];
  const letRestIn = () => { if (firstDone) return; firstDone = true; for (const go of waiting.splice(0)) go(); };
  setTimeout(letRestIn, 5000); // never hold the rest for long if the robot is slow
  const loadNow = loader.load.bind(loader);
  loader.load = (url, onLoad, onProgress, onError) => {
    const go = () => loadNow(url, (gltf) => {
      // a loader may hand back a promise when it splits its work into slices (see loadRobot)
      void Promise.resolve(onLoad(gltf) as unknown).then(() => { reveal(gltf.scene); if (url === FIRST) letRestIn(); });
    }, onProgress, (err) => { if (url === FIRST) letRestIn(); onError?.(err); });
    if (url === FIRST || firstDone) go(); else waiting.push(go);
  };

  /* ---- the room: the garage's wall, floor, ceiling and everything hung on it (garage.ts) ---- */
  const garage = buildGarage(scene, loader, { ...opts.room, font: opts.monoFont }, opts.onDuckReady);
  const LAST = 5 + garage.stops.length; // the stage the page ends on: after the story's four come the wall's stops
  // painted bay markings around the stand
  const bayMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.75, depthWrite: false });
  const bay = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.045, 128), bayMat);
  bay.rotation.x = -Math.PI / 2;
  bay.position.y = 0.003;
  scene.add(bay);
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.012, 0.07), bayMat, 48);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    m4.compose(new THREE.Vector3(Math.cos(a) * 1.12, 0.003, Math.sin(a) * 1.12), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -a + Math.PI / 2, "YXZ")), new THREE.Vector3(1, i % 4 ? 0.5 : 1, 1));
    ticks.setMatrixAt(i, m4);
  }
  scene.add(ticks);

  /* ---- the brain: the motion model's architecture, mounted inside the robot's head ---- */
  const brain = new THREE.Group();
  brain.visible = false;
  let brainHead: THREE.Object3D | null = null;
  const arch = buildArchitecture(opts.monoFont, ACCENT);
  arch.setTheme(pal.ink, pal.dim);
  brain.add(arch.group);
  const poseVec: number[] = new Array(JOINTS.length * 3).fill(0); // the character's pose, for the decoder's read-out
  // while the camera is in the head, a dark sheet stands just behind the diagram so the room does not show through it
  const hush = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0, depthWrite: false }));
  hush.visible = false;
  scene.add(hush);
  const headCenter = new THREE.Vector3(0, 1.74, 0.03); // refined once the robot has loaded

  /* ---- the robot, with gears on its joints and "nerves" from the head to each arm ---- */
  type Gear = { joint: string; main: THREE.Mesh; pinion: THREE.Mesh; ratio: number; axis: THREE.Vector3; phase: number };
  const gears: Gear[] = [];
  const steel = new THREE.MeshStandardMaterial({ color: 0xa9b0b8, roughness: 0.32, metalness: 1, roughnessMap: brushed(), bumpMap: brushed(), bumpScale: 0.15 });
  const blue = new THREE.MeshPhysicalMaterial({ color: ACCENT, roughness: 0.3, metalness: 0.75, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: ACCENT, emissiveIntensity: 0.12 });
  const visor = new THREE.Group();
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0e2233, roughness: 0.2, metalness: 0.4, transparent: true });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true });
  const leds: THREE.Mesh[] = [];
  let assembly: ReturnType<typeof buildRobotAssembly> | undefined;
  const GEAR_SPECS: [string, number, number, [number, number, number]][] = [
    // joint, main radius, pinion radius, direction from the joint to the pinion (joint frame)
    ["r_shoulder_lift_joint", 0.055, 0.02, [0.7, 0, 0.7]], ["l_shoulder_lift_joint", 0.055, 0.02, [0.7, 0, 0.7]],
    ["r_shoulder_out_joint", 0.044, 0.017, [0, 0, 1]], ["l_shoulder_out_joint", 0.044, 0.017, [0, 0, 1]],
    ["r_elbow_flex_joint", 0.042, 0.016, [0.4, 0, 0.9]], ["l_elbow_flex_joint", 0.042, 0.016, [0.4, 0, 0.9]],
    ["waist_pan_joint", 0.06, 0.02, [-1, 0, 0]], ["head_pan_joint", 0.03, 0.012, [-1, 0, 0]],
  ];
  const NERVE_LINKS = ["head_base_link", "_shoulder_base_link", "_forearm_link", "_hand_link"];
  let nerveNodes: THREE.Object3D[][] = [];
  let hardware: Hardware | null = null;
  let minE: MinE | null = null;
  const robot = loadRobot(loader, "/models/humanoid.glb", () => pal, (r) => {
    r.root.updateWorldMatrix(true, true);
    const head = r.model!.getObjectByName("head_link"), skull = r.model!.getObjectByName("skull_link");
    if (head && skull) {
      new THREE.Box3().setFromObject(skull).getCenter(headCenter);
      brain.position.copy(head.worldToLocal(headCenter.clone()));
      brain.scale.setScalar(0.032);
      head.add(brain);
      brainHead = head;
    }
    // The head keeps its own materials so it only turns see-through for the dive inside it.
    const headRoot = r.model!.getObjectByName("head_tilt_link");
    if (headRoot && r.mats) {
      const hc = (r.mats.headCover = r.mats.cover.clone()), hf = (r.mats.headFrame = r.mats.frame.clone());
      headRoot.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = m.material === r.mats!.cover ? hc : m.material === r.mats!.frame ? hf : m.material;
        if (/_(eye|iris)_link$/.test(o.name)) o.visible = false; // the bare eyeballs read as creepy
      });
      // a visor over the eye sockets with two soft LED eyes that blink and follow the cursor
      const eyeL = r.model!.getObjectByName("l_eyesupport_link"), eyeR = r.model!.getObjectByName("r_eyesupport_link");
      if (head && eyeL && eyeR) {
        const a = head.worldToLocal(eyeL.getWorldPosition(new THREE.Vector3())), b = head.worldToLocal(eyeR.getWorldPosition(new THREE.Vector3()));
        visor.position.copy(a).add(b).multiplyScalar(0.5);
        visor.position.x += 0.03;
        const band = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.074, 8, 24), visorMat);
        band.scale.set(0.5, 1, 1);
        visor.add(band);
        const half = a.distanceTo(b) / 2;
        for (const sgn of [1, -1]) {
          const led = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 16, 12), ledMat);
          led.position.set(0.0095, sgn * half, 0);
          led.scale.set(0.4, 1, 1.25);
          visor.add(led);
          leds.push(led);
        }
        head.add(visor);
      }
    }
    assembly = buildRobotAssembly(r.model!, garage.assemblyArea);
    scene.add(assembly.group);
    for (const [name, R, rp, dir] of GEAR_SPECS) {
      const j = r.joints[name];
      if (!j || !j.node.parent) continue;
      const align = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, j.axis);
      const main = new THREE.Mesh(gearGeometry(R, Math.round(R * 420), 0.012), steel);
      main.castShadow = true;
      main.quaternion.copy(align);
      j.node.add(main); // turns with the joint
      const holder = new THREE.Group(); // fixed to the parent link, beside the joint
      holder.position.copy(j.node.position);
      holder.quaternion.copy(j.rest);
      const off = new THREE.Vector3().fromArray(dir);
      off.addScaledVector(j.axis, -off.dot(j.axis)).normalize().multiplyScalar(R * 0.91 + rp * 0.91);
      const pinion = new THREE.Mesh(gearGeometry(rp, Math.max(7, Math.round(rp * 420)), 0.014), blue);
      pinion.position.copy(off);
      pinion.quaternion.copy(align);
      holder.add(pinion);
      j.node.parent.add(holder);
      pinion.castShadow = true;
      gears.push({ joint: name, main, pinion, ratio: R / rp, axis: Z_AXIS, phase: rand() * 6 });
    }
    nerveNodes = ["l", "r"].map((s) =>
      NERVE_LINKS.map((n) => r.model!.getObjectByName(n.startsWith("_") ? s + n : n)).filter(Boolean) as THREE.Object3D[]
    );
    // the tour's models wait for a quiet moment, or for the tour to open, whichever comes first
    const idle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 2000));
    idle(() => { buildHardwareNow(); idle(buildMinENow); });
  });
  // the real hardware, shown only in the "inside the robot" tour
  const buildHardwareNow = () => {
    if (hardware || !robot.ready) return;
    hardware = buildHardware(scene, robot.model!, ACCENT);
    hardware.groups.forEach((g) => { g.visible = false; });
  };
  // the plan for the next build, shown as the tour's second robot
  const buildMinENow = () => {
    if (minE || !robot.ready) return;
    minE = buildMinE(scene, ACCENT, opts.monoFont);
  };
  const robotFig = newFigure(6);
  scene.add(robot.root);
  // the third robot of the tour stands in the InMoov's place, on its own board; its model loads when it is first asked for
  const budE = buildBudEv2(scene, loader, { accent: ACCENT, reducedMotion: opts.reducedMotion, layers: layerLines() });
  const standMat = new THREE.MeshStandardMaterial({ color: pal.stand, roughness: 0.4, metalness: 0.85, roughnessMap: brushed() });
  const lathe: [number, number][] = [[0, 0], [0.33, 0], [0.342, 0.012], [0.342, 0.046], [0.326, 0.062], [0.075, 0.066], [0.055, 0.092], [0.036, 0.104], [0, 0.104]];
  const base = new THREE.Mesh(new THREE.LatheGeometry(lathe.map(([x, y]) => new THREE.Vector2(x, y)), 96), standMat);
  base.castShadow = base.receiveShadow = true;
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 6), standMat, 6);
  for (let i = 0; i < 6; i++) bolts.setMatrixAt(i, m4.makeTranslation(Math.cos(i * 1.0472) * 0.27, 0.069, Math.sin(i * 1.0472) * 0.27));
  bolts.castShadow = true;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.18, metalness: 1 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0254, 0.0254, 1.06, 32), poleMat);
  pole.position.y = 0.6;
  pole.castShadow = true;
  const ringMat = new THREE.MeshBasicMaterial({ color: ACCENT });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.005, 8, 128), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.068;
  scene.add(base, bolts, pole, ring);

  /* ---- min-E's legs ----
     Lecagnois's 64% leg files, one mesh per printed section, standing as the sections were
     fitted to each other. min-e-legs.glb holds the right leg (metres, x to the robot's left,
     y up from the underside of the waist, z forward); the left is its mirror image. They hang
     under the robot's waist and take its size, so they shrink with the body when the tour
     changes robot. Loaded the first time the tour shows min-E. */
  type LegPart = { mesh: THREE.Mesh; region: Region; base: THREE.MeshStandardMaterial };
  let legs: { group: THREE.Group; cover: THREE.MeshStandardMaterial; frame: THREE.MeshStandardMaterial; parts: LegPart[] } | null = null;
  let legsAsked = false;
  const loadLegs = () => {
    if (legsAsked || !robot.ready || !robot.mats) return;
    legsAsked = true;
    const cover = robot.mats.cover.clone(), frame = robot.mats.frame.clone();
    cover.transparent = frame.transparent = true;
    loader.load("/models/min-e-legs.glb", (gltf) => {
      const group = new THREE.Group(), parts: LegPart[] = [], found: THREE.Mesh[] = [];
      group.rotation.y = Math.PI / 2;        // the root is turned a quarter; the legs are drawn in the room's frame
      group.scale.setScalar(1 / MINE_SCALE); // drawn at min-E's size, under a root that shrinks to it
      group.position.y = WAIST_FULL;
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh); });
      for (const src of found) {
        const geo = printed(src.geometry), base = src.userData.dark ? frame : cover;
        src.geometry.dispose();
        for (const side of [1, -1]) {
          const mesh = new THREE.Mesh(geo, base);
          mesh.name = `${src.name}_${side > 0 ? "r" : "l"}`;
          mesh.scale.x = side;
          mesh.castShadow = mesh.receiveShadow = true;
          group.add(mesh);
          parts.push({ mesh, region: src.userData.region as Region, base });
        }
      }
      group.visible = false;
      robot.root.add(group);
      legs = { group, cover, frame, parts };
      if (buildMeshes) { buildMeshes.push(...parts.map((p) => buildMesh(p.mesh, p.region, p.base))); buildDirty = true; }
    });
  };

  // nerves: head -> neck -> shoulder -> elbow -> hand on each side, plus words -> head
  const NERVE_PTS = 5, PER_NERVE = 14;
  const nerveMat = ink(new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthTest: false }));
  const nerves = [0, 1, 2].map(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(NERVE_PTS * 3), 3));
    const line = new THREE.Line(geo, nerveMat);
    line.frustumCulled = false;
    line.renderOrder = 5;
    scene.add(line);
    return { line, pts: Array.from({ length: NERVE_PTS }, () => new THREE.Vector3()), count: NERVE_PTS };
  });
  const pulseMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, depthTest: false });
  const pulses = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), pulseMat, PER_NERVE * 3);
  pulses.frustumCulled = false;
  pulses.renderOrder = 6;
  scene.add(pulses);
  const pulseT = Array.from({ length: PER_NERVE * 3 }, (_, i) => (i % PER_NERVE) / PER_NERVE + rand() * 0.04);

  /* ---- the prompt words, hovering beside the robot's head ---- */
  const tokenGroup = new THREE.Group();
  tokenGroup.scale.setScalar(0.024);
  scene.add(tokenGroup);
  let tokens: { mesh: THREE.Mesh; base: THREE.Vector3; ph: number }[] = [];
  let promptIndex = 0;
  const buildTokens = () => {
    tokens.forEach(({ mesh }) => {
      tokenGroup.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.MeshBasicMaterial[]).forEach((m) => { m.map?.dispose(); m.dispose(); });
    });
    tokens = [];
    const p = PROMPTS[promptIndex];
    const made = p.text.split(" ").map((w, i) => tokenMesh(w, p.hot.includes(i), opts.monoFont, pal));
    const gap = 0.1, maxW = 2.6;
    const lines: (typeof made)[] = [[]];
    let w = 0;
    made.forEach((t) => {
      if (w + t.width > maxW && lines[lines.length - 1].length) { lines.push([]); w = 0; }
      lines[lines.length - 1].push(t);
      w += t.width + gap;
    });
    lines.forEach((line, li) => {
      const total = line.reduce((s, t) => s + t.width, 0) + gap * (line.length - 1);
      let x = -total / 2;
      const y = ((lines.length - 1) / 2 - li) * 0.46;
      line.forEach((t) => {
        const base = new THREE.Vector3(x + t.width / 2, y, 0);
        x += t.width + gap;
        t.mesh.position.copy(base);
        t.mesh.scale.setScalar(0.01);
        tokenGroup.add(t.mesh);
        tokens.push({ mesh: t.mesh, base, ph: tokens.length * 0.9 });
      });
    });
  };
  buildTokens();
  document.fonts?.load(`500 50px ${opts.monoFont}`).then(buildTokens).catch(() => {});

  /* ---- the character, standing beside the robot, with its pose read out as bars ---- */
  // The character is a projection a few steps to the robot's right, in front of the bare
  // stretch of wall. It is only there for its own step of the story: it fades in on its pad
  // of light as the camera arrives and is gone again before the camera is back at the robot,
  // so the two are never seen together.
  const HUMAN_X = -3.8;
  const human = loadHuman(loader, "/models/xbot.glb", () => pal);
  const humanFig = newFigure(11);
  human.root.position.set(HUMAN_X, 0, 0);
  const padPts: THREE.Vector3[] = [];
  for (const r of [0.35, 0.7, 1.05, 1.4])
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2, b = ((i + 1) / 96) * Math.PI * 2;
      padPts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new THREE.Vector3(Math.cos(b) * r, 0, Math.sin(b) * r));
    }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    padPts.push(new THREE.Vector3(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35), new THREE.Vector3(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4));
  }
  const padLineMat = new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0 });
  const padFillMat = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, depthWrite: false });
  const pad = new THREE.Group();
  pad.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(padPts), padLineMat));
  const padFill = new THREE.Mesh(new THREE.CircleGeometry(1.4, 96), padFillMat);
  padFill.rotation.x = -Math.PI / 2;
  pad.add(padFill);
  pad.position.set(HUMAN_X, 0.006, 0);
  scene.add(pad);
  scene.add(human.root);
  const BARS = 68;
  const barMat = ink(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55 }));
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 1, 0.02), barMat, BARS);
  bars.position.copy(human.root.position);
  scene.add(bars);
  const barH = new Float32Array(BARS).fill(0.06);
  const trailMat = new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.7 });
  const trails = [0, 1].map(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
    const line = new THREE.Line(geo, trailMat);
    line.frustumCulled = false;
    scene.add(line);
    return { line, primed: false };
  });

  /* ---- camera: one keyframe per page stage, built around the live head position ---- */
  let stage = 0, local = 1, duckView = false;
  const exhibitForStage = new Map(EXHIBIT_PAGE_IDS.map((page) => [opts.exhibits.stages[page], page]));
  const shortestTurn = (from: number, to: number) =>
    THREE.MathUtils.euclideanModulo(to - from + Math.PI, 2 * Math.PI) - Math.PI;
  type CameraMove = { position: THREE.Vector3; yaw: number; pitch: number; start: number; duration: number };
  let exhibitFlight: (CameraMove & { page: ExhibitPage; onComplete: (() => void) | null }) | null = null;
  let sectionTravel: (CameraMove & { destination: number; onComplete: () => void }) | null = null;
  const screenApproach = new THREE.Vector3();
  function captureCamera(duration: number): CameraMove {
    const direction = camera.getWorldDirection(v);
    return {
      position: camera.position.clone(),
      yaw: Math.atan2(direction.x, direction.z),
      pitch: Math.atan2(direction.y, Math.hypot(direction.x, direction.z)),
      start: performance.now(),
      duration,
    };
  }
  function finishSectionTravel() {
    const travel = sectionTravel;
    sectionTravel = null;
    travel?.onComplete();
  }
  const pointer = new THREE.Vector2(), pointerEase = new THREE.Vector2();
  const orbit = new THREE.Vector2(), orbitEase = new THREE.Vector2();
  const goalP = new THREE.Vector3(), goalT = new THREE.Vector3();
  const camP = new THREE.Vector3(), camT = new THREE.Vector3();
  const H = new THREE.Vector3();
  const keyP = Array.from({ length: LAST + 1 }, () => new THREE.Vector3()), keyT = Array.from({ length: LAST + 1 }, () => new THREE.Vector3());
  let first = true;
  let storyYaw = 0, storyPitch = 0, storyDistance = 1;
  /* The tour's camera is an orbit (yaw 0 is straight on, positive toward the robot's left).
     "return" flies the same orbit back to wherever the story's camera is, so leaving the
     tour from behind the robot swings round it instead of cutting through it. */
  type View = { yaw: number; pitch: number; dist: number; target: THREE.Vector3 };
  const VIEWS: Record<HardwareId | "all", [number, number, number, [number, number, number]]> = {
    all: [0.5, 0.12, 2.35, [0, 1.3, 0]],
    boards: [Math.PI - 0.42, 0.14, 1.1, [0, 1.5, -0.06]],
    breakouts: [Math.PI + 0.5, 0.2, 1.75, [0, 1.5, -0.02]],
    battery: [Math.PI - 0.32, 0.1, 0.9, [0, 1.38, -0.08]],
    speaker: [0.42, 0.06, 0.95, [0, 1.25, 0.05]],
    cameras: [-0.38, 0.03, 0.6, [0, 1.79, 0.05]],
    servos: [0.5, 0.1, 2.0, [0, 1.36, 0]],
    actuators: [-0.6, 0.2, 1.25, [-0.12, 1.45, 0]],
  };
  // a fifth number is how far to step back on a phone, for a view wider than the default allows
  const MINE_VIEWS: Record<GroupId | "all", [number, number, number, [number, number, number], number?]> = {
    all: [0.5, 0.1, 2.55, [0, 0.7, 0]],
    size: [0.3, 0.05, 2.8, [0, 0.69, 0]],
    computers: [Math.PI - 0.22, 0.08, 0.52, [0, 0.956, -0.035]],
    drivers: [Math.PI + 0.35, 0.1, 1.05, [0, 0.9, -0.03]],
    power: [Math.PI + 0.3, 0.08, 0.6, [-0.03, 0.96, -0.04]],
    servos: [0.45, 0.1, 1.5, [0, 0.93, 0]],
    senses: [-0.35, 0.03, 0.7, [0, 1.12, 0.04]],
    wiring: [Math.PI - 0.14, 0.08, 1.18, [0, 0.98, -0.03], 1.62],
  };
  const BUDE_VIEWS: Record<string, [number, number, number, [number, number, number], number?]> = { all: BUDE_ALL, ...Object.fromEntries(BUDE_TOPICS.map((topic) => [topic.id, topic.view])) };
  const viewGoal: View = { yaw: 0, pitch: 0, dist: 3, target: new THREE.Vector3() };
  const viewCur: View = { yaw: 0, pitch: 0, dist: 3, target: new THREE.Vector3() };
  let inspectOn = false, camMode: "story" | "inspect" | "return" = "story", insp = 0, focus: string | null = null;
  let hwShown = false, offsetOn = false, tourT = 0;
  /* A phone's browser bars come and go as the page scrolls. The canvas is as tall as the screen
     with the bars away, so it never changes size and the picture never jumps. The picture is
     composed for the height that is always in view (frameH), at the top of the canvas; the strip
     below it shows more of the floor. On a desktop the two heights are the same. */
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
  canvas.parentElement?.appendChild(probe);
  let frameH = canvas.clientHeight || window.innerHeight;
  /** slide the picture by (x, y) pixels, and keep it filling a canvas taller than its frame */
  const setFrame = (x: number, y: number) => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (x !== 0 || y !== 0 || h - frameH > 1) {
      camera.setViewOffset(w, frameH, x, y, w, h);
      offsetOn = true;
    } else if (offsetOn) {
      camera.clearViewOffset();
      offsetOn = false;
    }
  };
  /** a height on screen, as the frame counts it (1 top, -1 bottom), in the canvas's own terms */
  const frameY = (ny: number) => 1 - (1 - ny) * (frameH / (canvas.clientHeight || frameH));
  // where across the screen the tour's robot stands: the middle of what the card and the waiting pieces leave free
  let frameGoal = 0.65, frameMid = 0.65;
  let tour: Tour = "inmoov", mine = 0, mineShown = false; // `mine`: 0 the InMoov, 1 shrunk to min-E
  // `bude`: 0 the InMoov on its stand, 1 BUD-E v2 in its place; `budeStep`: where its build stands, null for the finished robot
  let bude = 0, budeShown = false, budeStep: number | null = null;

  /* ---- min-E, step by step ----
     The robot's model is one mesh per moving link, so the build is shown link by link: what is
     already built is solid, what is being worked on is see-through so the parts inside it show,
     and what comes later is a faint outline. */
  type BuildMesh = {
    mesh: THREE.Mesh; region: Region | null; base: THREE.MeshStandardMaterial; shown: boolean;
    /** where it sits on its link, the way it comes in, and its middle in the room */
    home: THREE.Vector3; way: THREE.Vector3; at: THREE.Vector3;
    arriving: boolean; delay: number;
  };
  type BuildLook = "done" | "now" | "later";
  // `stepT`: seconds the current step has been playing; `stepEnd`: when its parts have all arrived
  let build: number | null = null, buildDirty = false, stepT = 99, stepEnd = 0;
  let buildMeshes: BuildMesh[] | null = null;
  const buildMesh = (mesh: THREE.Mesh, region: Region | null, base: THREE.MeshStandardMaterial): BuildMesh => {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.updateWorldMatrix(true, false);
    return { mesh, region, base, shown: mesh.visible, home: mesh.position.clone(), way: new THREE.Vector3(), at: mesh.geometry.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), arriving: false, delay: 0 };
  };
  // a thin part that runs inside the shells would be lost as glass: while it is worked on it is solid and lit instead
  const LIT = new Set<Region>(["rods"]);
  // what a step's test moves before it is fitted: a clearer outline than the rest of what comes later, so the movement can be read
  const MOVED: Partial<Record<Demo, Region[]>> = { nod: ["head", "skull", "jaw", "face"] };
  const buildMats = new Map<THREE.Material, Record<BuildLook | "lit" | "hint", THREE.MeshStandardMaterial>>();
  const lookOf = (base: THREE.MeshStandardMaterial) => {
    let v = buildMats.get(base);
    if (!v) {
      const done = base.clone(), now = base.clone(), later = base.clone(), lit = base.clone(), hint = base.clone();
      done.transparent = false; done.opacity = 1; done.depthWrite = true;
      now.transparent = true; now.opacity = 0.36; now.depthWrite = false; now.emissive = new THREE.Color(ACCENT); now.emissiveIntensity = 0.3;
      later.transparent = true; later.opacity = 0.045; later.depthWrite = false;
      lit.transparent = false; lit.opacity = 1; lit.depthWrite = true; lit.color.set(ACCENT); lit.emissive = new THREE.Color(ACCENT); lit.emissiveIntensity = 0.7;
      hint.transparent = true; hint.opacity = 0.17; hint.depthWrite = false; hint.emissive = new THREE.Color(ACCENT); hint.emissiveIntensity = 0.22;
      buildMats.set(base, (v = { done, now, later, lit, hint }));
    }
    return v;
  };
  const applyBuild = () => {
    if (!robot.ready || !robot.mats || !minE) return;
    buildDirty = false;
    if (!buildMeshes) {
      const mats = new Set<THREE.Material>(Object.values(robot.mats));
      const found: BuildMesh[] = [];
      robot.model!.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mats.has(mesh.material as THREE.Material)) return;
        let link: THREE.Object3D | null = mesh;
        while (link && !link.name.endsWith("_link")) link = link.parent;
        found.push(buildMesh(mesh, link ? regionOf(link.name) : null, mesh.material as THREE.MeshStandardMaterial));
      });
      if (legs) found.push(...legs.parts.map((p) => buildMesh(p.mesh, p.region, p.base)));
      buildMeshes = found;
    }
    const step = build === null ? null : FLAT[build];
    const look = (r: Region): BuildLook => (REGION_START[r] < 0 || REGION_START[r] > step!.index ? "later" : step!.focus.includes(r) ? "now" : "done");
    const moved = step?.demo ? MOVED[step.demo] : undefined;
    const coming: BuildMesh[] = [];
    for (const b of buildMeshes) {
      b.mesh.position.copy(b.home);
      b.mesh.visible = b.shown;
      b.arriving = false;
      if (!step || !b.region) { b.mesh.material = b.base; continue; }
      const as = look(b.region);
      b.mesh.material = lookOf(b.base)[as === "now" && LIT.has(b.region) ? "lit" : as === "later" && moved?.includes(b.region) ? "hint" : as];
      if (REGION_START[b.region] !== step.index) continue;
      // it comes in from the stage's side: that way, in the frame of the link the mesh hangs on
      const parent = b.mesh.parent!;
      b.way.set(...step.from).applyQuaternion(parent.getWorldQuaternion(q).invert()).multiplyScalar(0.16 / parent.getWorldScale(v).x);
      b.arriving = true;
      coming.push(b);
    }
    if (step) {
      // the sections come in one after another, the one that goes furthest in first
      const from = v2.set(...step.from);
      coming.sort((a, b) => a.at.dot(from) - b.at.dot(from));
      const gap = Math.min(0.14, STAGGER / Math.max(1, coming.length - 1));
      coming.forEach((b, i) => { b.delay = i * gap; });
    }
    minE.assemble(build);
    loadTray(step);
    stepEnd = step ? settleSeconds(step) : 0;
    stepT = opts.reducedMotion || !step ? 99 : 0;
  };

  /* ---- a step's printed pieces ----
     The real files, as small models at min-E's size (public/minmoov/parts3d). They wait beside
     the robot, drawn large enough to tell apart, then fly to the step's spot one by one and
     shrink to their true size on the way. A piece that is printed now and fitted later stays
     where it is. The page hangs a name tag under each while it waits, and keeps a ring on
     every spot. */
  const trayModels = new Map<string, { geo: THREE.BufferGeometry; r: number } | null>(); // null while it loads
  const trayMat = new THREE.MeshPhysicalMaterial({ color: pal.cover, roughness: 0.46, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: layerLines(), bumpScale: 0.16, transparent: true });
  const noGeo = new THREE.BufferGeometry();
  const tray = Array.from({ length: TRAY }, () => {
    const mesh = new THREE.Mesh(noGeo, trayMat.clone());
    mesh.visible = false;
    mesh.renderOrder = 8;
    scene.add(mesh);
    return { mesh, url: "", r: 0.03, ready: false, landed: false, stays: false, ring: -1, to: new THREE.Vector3(), spin: 0 };
  });
  let trayN = 0, trayWait = 0;
  let spotEls: Record<number, HTMLElement | null> = {}, tagEls: Record<number, HTMLElement | null> = {};
  const wantModel = (url: string) => {
    if (trayModels.has(url)) return;
    trayModels.set(url, null);
    loader.load(url, (gltf) => {
      const found: THREE.Mesh[] = [];
      gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh); });
      if (!found.length) return;
      const geo = printed(found[0].geometry);
      found[0].geometry.dispose();
      geo.computeBoundingSphere();
      trayModels.set(url, { geo, r: geo.boundingSphere!.radius || 0.03 });
    }, undefined, () => { trayModels.delete(url); });
  };
  const loadTray = (step: FlatStep | null) => {
    const pieces = step ? step.tray : [];
    trayN = pieces.length;
    trayWait = 0;
    tray.forEach((s, i) => {
      const item = pieces[i];
      s.mesh.visible = false;
      s.mesh.geometry = noGeo;
      s.ready = s.landed = false;
      s.url = item ? item.piece.model : "";
      if (!item) return;
      wantModel(item.piece.model);
      s.stays = !item.to;
      s.ring = item.ring;
      if (item.to) s.to.fromArray(item.to);
    });
    // have the next step's pieces on hand
    if (step) FLAT[step.index + 1]?.tray.forEach((item) => wantModel(item.piece.model));
  };
  const place = (el: HTMLElement, x: number, y: number) => { el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; };
  const camUp = new THREE.Vector3(), camFwd = new THREE.Vector3(), anchor = new THREE.Vector3(), tilt = new THREE.Quaternion();
  /* Runs once the camera is aimed for the frame, so the waiting pieces keep their place on screen. */
  const updateStepMarks = (real: number, spin: number) => {
    const step = build !== null && inspectOn && mineShown ? FLAT[build] : null;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, tall = camera.aspect < 0.9;
    for (let i = 0; i < SPOTS; i++) {
      const el = spotEls[i], spot = step?.spots[i];
      if (!el) continue;
      if (!spot) { el.classList.add("is-hidden"); continue; }
      v.fromArray(spot).project(camera);
      place(el, (v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h);
      el.classList.toggle("is-hidden", v.z > 1);
    }
    if (!step || !trayN) {
      // BUD-E v2's tags are its own scene's to show and hide: touching them here as well would restart their fade every frame
      for (let i = 0; i < TRAY; i++) { tray[i].mesh.visible = false; if (tour !== "budev2") tagEls[i]?.classList.add("is-hidden"); }
      return;
    }
    // the timeline holds until the pieces have loaded, for a few seconds at most
    let waiting = false;
    for (let i = 0; i < trayN; i++) {
      const s = tray[i], model = s.ready ? undefined : trayModels.get(s.url);
      if (model) { s.mesh.geometry = model.geo; s.r = model.r; s.ready = true; }
      else if (!s.ready) waiting = true;
    }
    if (waiting && trayWait < 3 && stepT < 90) trayWait = Math.min(stepT, trayWait + real);
    const tt = stepT - trayWait;
    camera.updateMatrixWorld();
    camera.getWorldDirection(camFwd);
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    // on a wide screen a column down the right edge, on a tall one a row across the top
    const n = trayN, cols = tall ? (n > 4 ? Math.ceil(n / 2) : n) : n > 4 ? 2 : 1, rows = Math.ceil(n / cols);
    const R = tall ? Math.min(0.062, 0.34 / cols) : Math.min(0.13, 0.56 / rows); // a piece's radius on screen, as a share of half the height
    const depth = viewCur.dist * 0.7, Rw = R * depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (let i = 0; i < TRAY; i++) {
      const s = tray[i], tag = tagEls[i];
      if (i >= n || !s.ready) { s.mesh.visible = false; tag?.classList.add("is-hidden"); continue; }
      const c = tall ? i % cols : Math.floor(i / rows), r = tall ? Math.floor(i / cols) : i % rows;
      const nx = tall ? ((c + 0.5) / cols - 0.5) * Math.min(1.7, 0.46 * cols) : 0.8 - ((cols - 1 - c) * R * 2.8) / camera.aspect;
      const ny = tall ? 0.74 - r * 0.2 : 0.02 + ((rows - 1) / 2 - r) * Math.min(R * 2.9, 1.5 / rows);
      anchor.set(nx, frameY(ny), 0.5).unproject(camera).sub(camera.position);
      anchor.multiplyScalar(depth / anchor.dot(camFwd)).add(camera.position);
      const tIn = tt - 0.1 - i * 0.05, go = s.stays ? 0 : Math.min(1, Math.max(0, (tt - PLAY.hold - i * PLAY.gap) / PLAY.fly));
      if (tIn < 0 || go >= 1) {
        s.mesh.visible = false;
        tag?.classList.add("is-hidden");
        if (go >= 1 && !s.landed) {
          // the ring it lands on answers
          s.landed = true;
          const ring = s.ring >= 0 ? spotEls[s.ring] : null;
          if (ring && stepT < 90) { ring.classList.remove("is-hit"); void ring.offsetWidth; ring.classList.add("is-hit"); }
        }
        continue;
      }
      const grow = Math.min(1, tIn / 0.35), pop = 1 - Math.pow(1 - grow, 3) * (1 - 1.6 * grow); // settles with a small overshoot
      const e = go * go * (3 - 2 * go), mat = s.mesh.material as THREE.MeshPhysicalMaterial;
      s.mesh.visible = true;
      s.mesh.position.lerpVectors(anchor, s.to, e).addScaledVector(camUp, Math.sin(Math.PI * e) * 0.1 * anchor.distanceTo(s.to));
      s.mesh.scale.setScalar(THREE.MathUtils.lerp((Rw / s.r) * pop, 1, e));
      s.spin += spin * 0.55;
      s.mesh.quaternion.copy(camera.quaternion).multiply(tilt.setFromEuler(_e.set(0.5, s.spin + i * 1.3, 0, "XYZ")));
      mat.opacity = go < 0.7 ? 1 : 1 - (go - 0.7) / 0.3;
      mat.depthWrite = mat.opacity > 0.98;
      if (tag) {
        v.copy(anchor).project(camera);
        place(tag, (v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h + R * frameH * 0.5 + 6);
        tag.classList.toggle("is-hidden", tall || go > 0.02 || n > 8); // past eight there is no room for names: the card's pictures carry them
      }
    }
  };

  /* ---- a step's test, shown on the robot ----
     Only joints that carry none of the plan's parts move: the fingers and wrist, the jaw, and
     the neck before anything is fitted above it. */
  const FINGERS = ["index", "index1", "index3", "middle", "middle1", "middle3", "ring", "ring3", "ring4", "pinky", "pinky3", "pinky4", "thumb", "thumb3"].map((n) => `r_${n}_joint`);
  const demoJoints = new Set<string>();
  const turn = (name: string, angle: number) => {
    const j = robot.joints[name];
    if (!j) return;
    j.node.quaternion.copy(j.rest).multiply(_q.setFromAxisAngle(j.axis, angle));
    demoJoints.add(name);
  };
  const runDemo = () => {
    const demo = build !== null && mineShown && !opts.reducedMotion ? FLAT[build].demo : undefined;
    const s = stepT - stepEnd - 0.3;
    if (!demo || s < 0) {
      demoJoints.forEach((name) => { const j = robot.joints[name]; j.node.quaternion.copy(j.rest); });
      demoJoints.clear();
      return;
    }
    const env = Math.min(1, s / 0.6);
    if (demo === "jaw") turn("jaw_joint", env * 0.2 * (0.5 - 0.5 * Math.cos(s * 2.4)));
    else if (demo === "nod") turn("head_tilt_joint", env * 0.2 * Math.sin(s * 1.7));
    else {
      // the fingers close and open, then the wrist turns each way
      const c = s % 7.2, curl = c < 3.4 ? 0.5 - 0.5 * Math.cos((c / 3.4) * Math.PI * 2) : 0, roll = c < 3.4 ? 0 : Math.sin(((c - 3.4) / 3.8) * Math.PI * 2);
      for (const name of FINGERS) turn(name, 0.95 * curl);
      turn("r_wrist_roll_joint", 0.9 * roll);
    }
  };
  let pins: Record<string, HTMLElement | null> = {};
  const toOrbit = (P: THREE.Vector3, T: THREE.Vector3, out: View) => {
    v.subVectors(P, T);
    out.dist = v.length() || 1;
    out.yaw = Math.atan2(v.x, v.z);
    out.pitch = Math.asin(Math.min(1, Math.max(-1, v.y / out.dist)));
    out.target.copy(T);
  };
  const viewsOf = (): Record<string, [number, number, number, [number, number, number], number?]> => (tour === "mine" ? MINE_VIEWS : tour === "budev2" ? BUDE_VIEWS : VIEWS);
  const aimAt = ([yaw, pitch, dist, at, phone = 1.3]: [number, number, number, [number, number, number], number?]) => {
    viewGoal.yaw = yaw;
    viewGoal.pitch = pitch;
    viewGoal.dist = dist * (camera.aspect < 0.9 ? phone : 1); // step back on a phone, where the panel covers the lower part
    viewGoal.target.set(at[0], at[1], at[2]);
  };
  const setView = (key: string) => { const views = viewsOf(); aimAt(views[key] ?? views.all); };
  const aimCamera = (now: number, dt: number, buildProgress: number) => {
    const tall = camera.aspect < 0.9;
    if (tall) {
      keyP[0].set(0.5, 1.5, 6.6); keyT[0].set(0, 0.25, 0);
      keyP[1].set(0.4, 1.6, 8.8); keyT[1].set(0, 0.2, 0);
      keyP[2].set(H.x, H.y, H.z + 0.42); keyT[2].set(H.x, H.y - 0.04, H.z); // far enough back that the prompt words clear the top bar
      keyP[3].set(HUMAN_X - 0.5, 0.9, 8.6); keyT[3].set(HUMAN_X, -0.15, 0);
      keyP[4].set(0.6, 1.5, 3.6); keyT[4].set(0, 0.85, 0);
    } else {
      keyP[0].set(-0.2, 1.4, 4.6); keyT[0].set(-1.45, 1.12, 0);
      keyP[1].set(-0.5, 1.5, 5.7); keyT[1].set(-1.28, 1.22, 0);
      keyP[2].set(H.x - 0.03, H.y + 0.015, H.z + 0.23); keyT[2].set(H.x - 0.04, H.y, H.z);
      keyP[3].set(HUMAN_X - 0.3, 1.25, 5.6); keyT[3].set(HUMAN_X - 1.05, 0.98, 0);
      keyP[4].set(0.6, 1.5, 2.15); keyT[4].set(-0.36, 1.4, 0);
    }
    // Pull back from the printer to keep both ends of the flight in frame, then close in on the stand.
    const [benchP, benchT] = tall ? garage.workbench.tall : garage.workbench.wide;
    const [flightP, flightT] = tall ? garage.assemblyFlight.tall : garage.assemblyFlight.wide;
    const pullBack = THREE.MathUtils.smoothstep(buildProgress, 0.08, 0.41);
    const standWeight = THREE.MathUtils.smoothstep(buildProgress, 0.64, 0.93);
    const benchTarget = v2.fromArray(benchT);
    const benchPosition = v.fromArray(benchP);
    if (camera.aspect < 0.46) benchPosition.sub(benchTarget).multiplyScalar(0.46 / camera.aspect).add(benchTarget);
    benchPosition.lerp(_v.fromArray(flightP), pullBack);
    benchTarget.lerp(_v.fromArray(flightT), pullBack);
    if (!tall && camera.aspect < 1.34) {
      benchPosition.sub(benchTarget).multiplyScalar(THREE.MathUtils.lerp(1, 1.34 / camera.aspect, pullBack)).add(benchTarget);
    }
    keyP[1].lerp(benchPosition, 1 - standWeight);
    keyT[1].lerp(benchTarget, 1 - standWeight);
    garage.stops.forEach((stop, n) => {
      const index = 5 + n;
      const interactive = index === opts.projects.stage || exhibitForStage.has(index);
      const stacked = tall; // the same test the stylesheet uses to put the card under the scene
      const [position, target] = stacked ? stop.tall : stop.wide;
      keyP[index].fromArray(position);
      keyT[index].fromArray(target);
      if (interactive) {
        const fit = Math.max(1, (stacked ? 0.46 : 1.72) / camera.aspect);
        keyP[index].sub(keyT[index]).multiplyScalar(fit).add(keyT[index]);
      }
    });
    keyP[LAST].copy(keyP[LAST - 1]); keyT[LAST].copy(keyT[LAST - 1]);
    const s = Math.min(LAST, Math.max(0, stage));
    const i = Math.min(LAST - 1, Math.floor(s));
    let f = s - i;
    f = f * f * (3 - 2 * f);
    goalP.lerpVectors(keyP[i], keyP[i + 1], f);
    goalT.lerpVectors(keyT[i], keyT[i + 1], f);
    if (i >= 4 && i < LAST - 1) {
      // Stay aligned to the tour direction when moving between walls.
      const from = v.subVectors(keyT[i], keyP[i]);
      const to = v2.subVectors(keyT[i + 1], keyP[i + 1]);
      const startYaw = Math.atan2(from.x, from.z), endYaw = Math.atan2(to.x, to.z);
      const turn = shortestTurn(startYaw, endYaw);
      const yaw = startYaw + turn * f;
      const distance = THREE.MathUtils.lerp(Math.hypot(from.x, from.z), Math.hypot(to.x, to.z), f);
      const height = THREE.MathUtils.lerp(from.y, to.y, f);
      goalT.copy(goalP).add(v.set(Math.sin(yaw) * distance, height, Math.cos(yaw) * distance));
    }
    if (stage >= LAST - 1) {
      // Turn from the photo wall toward the entrance while the closing card stays in view.
      const turn = THREE.MathUtils.smoothstep(local, 0.06, 0.92);
      const [endP, endT] = tall ? garage.entrance.tall : garage.entrance.wide;
      const startOffset = v.subVectors(goalT, goalP);
      const endOffset = v2.set(endT[0] - endP[0], endT[1] - endP[1], endT[2] - endP[2]);
      const startYaw = Math.atan2(startOffset.x, startOffset.z);
      const endYaw = Math.atan2(endOffset.x, endOffset.z);
      const yaw = startYaw + shortestTurn(startYaw, endYaw) * turn;
      const depth = THREE.MathUtils.lerp(Math.hypot(startOffset.x, startOffset.z), Math.hypot(endOffset.x, endOffset.z), turn);
      const height = THREE.MathUtils.lerp(startOffset.y, endOffset.y, turn);
      goalP.lerp(v.set(...endP), turn);
      goalT.copy(goalP).add(v.set(Math.sin(yaw) * depth, height, Math.cos(yaw) * depth));
    }
    if (duckView) garage.duck.follow(goalP, goalT, tall);
    if (!sectionTravel) {
      // Drag to orbit about the current target. The cursor adds a little parallax.
      const dist = goalP.distanceTo(goalT);
      v.subVectors(goalP, goalT).applyAxisAngle(v2.set(0, 1, 0), orbitEase.x);
      v.y += orbitEase.y * dist;
      goalP.copy(goalT).add(v.setLength(dist));
      goalP.x += pointerEase.x * 0.07 * dist;
      goalP.y -= pointerEase.y * 0.04 * dist;
    }
    garage.cameraBounds.clampPoint(goalP, goalP);
    if (camMode === "story") {
      const direction = v.subVectors(goalT, goalP);
      const yaw = Math.atan2(direction.x, direction.z);
      const pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
      const distance = direction.length();
      const travel = sectionTravel;
      if (travel) {
        const k = THREE.MathUtils.smoothstep(now, travel.start, travel.start + travel.duration);
        camP.lerpVectors(travel.position, goalP, k);
        storyYaw = travel.yaw + shortestTurn(travel.yaw, yaw) * k;
        storyPitch = THREE.MathUtils.lerp(travel.pitch, pitch, k);
        storyDistance = distance;
        if (k === 1) finishSectionTravel();
      } else {
        const k = first || opts.reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5);
        camP.lerp(goalP, k);
        storyYaw += shortestTurn(storyYaw, yaw) * k;
        storyPitch = THREE.MathUtils.lerp(storyPitch, pitch, k);
        storyDistance = THREE.MathUtils.lerp(storyDistance, distance, k);
      }
      camT.copy(camP).add(direction.setFromSphericalCoords(storyDistance, Math.PI / 2 - storyPitch, storyYaw));
    } else {
      if (camMode === "return") toOrbit(goalP, goalT, viewGoal);
      const k = opts.reducedMotion ? 1 : 1 - Math.exp(-dt * 4);
      const turn = shortestTurn(viewCur.yaw, viewGoal.yaw);
      viewCur.yaw += turn * k;
      viewCur.pitch += (viewGoal.pitch - viewCur.pitch) * k;
      viewCur.dist += (viewGoal.dist - viewCur.dist) * k;
      viewCur.target.lerp(viewGoal.target, k);
      camT.copy(viewCur.target);
      camP.set(Math.sin(viewCur.yaw) * Math.cos(viewCur.pitch), Math.sin(viewCur.pitch), Math.cos(viewCur.yaw) * Math.cos(viewCur.pitch)).multiplyScalar(viewCur.dist).add(camT);
      storyYaw = viewCur.yaw + Math.PI;
      storyPitch = -viewCur.pitch;
      storyDistance = viewCur.dist;
      if (camMode === "return" && Math.abs(turn) < 0.01 && Math.abs(viewGoal.dist - viewCur.dist) < 0.02 && viewCur.target.distanceTo(viewGoal.target) < 0.02) camMode = "story";
    }
    garage.cameraBounds.clampPoint(camP, camera.position);
    camera.lookAt(camT);
    // the tour's panel covers the left of a wide screen (the bottom of a tall one): slide the picture clear of it
    if (insp > 0.001) {
      frameMid += (frameGoal - frameMid) * (opts.reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
      if (tall) setFrame(0, frameH * 0.2 * insp); else setFrame(-(canvas.clientWidth || 1) * (frameMid - 0.5) * insp, 0);
    } else setFrame(0, 0);
    first = false;
  };

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    const small = probe.clientHeight;
    frameH = small > 0 && h - small > 1 ? small : h;
    renderer.setSize(w, h, false);
    camera.aspect = w / frameH;
    camera.updateProjectionMatrix();
    setFrame(0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  /* ---- frame loop ---- */
  const target = newPose();
  const bump = (x: number, a: number, b: number, edge = 0.35) =>
    Math.min(1, Math.max(0, (x - a) / edge)) * Math.min(1, Math.max(0, (b - x) / edge));
  let t = opts.reducedMotion ? 0.55 : 0;
  let burst = 0, sincePrompt = 99, xray = 0;
  let last = performance.now(), raf = 0, shadowTick = 0, shownBuild = 0;
  const TRAVEL = 1.5; // seconds for a new prompt to get from the words to the robot's arms

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    // a frame stamp can predate `last` (the frame began before setup finished), so clamp at zero
    const real = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const dt = opts.reducedMotion ? 0 : real;
    const ease = (rate: number) => (opts.reducedMotion ? 1 : 1 - Math.exp(-real * rate));
    t += dt;
    sincePrompt += real;
    burst = Math.max(0, burst - real * 0.9);
    pointerEase.lerp(pointer, ease(3));
    orbitEase.lerp(orbit, ease(7));
    // while the tour is open the scene behaves as it does in the hero: robot whole, nothing else on stage
    const S = inspectOn || duckView || exhibitFlight ? 0 : stage;
    insp += ((inspectOn ? 1 : 0) - insp) * ease(5);
    tourT = inspectOn ? tourT + real : 0;
    // The cables are drawn for the rest pose, so the robot holds it for as long as they show:
    // they appear once it has settled, and on the way out they go before it moves again.
    const resting = inspectOn || insp > 0.12;

    const reach = sincePrompt / TRAVEL;
    if (reach > 0.55) humanFig.motion = promptIndex;
    if (reach > 1) robotFig.motion = promptIndex;


    const { smoothstep } = THREE.MathUtils;
    // On the build's card the robot builds itself: the parts fly from the printer to the stand at their
    // own pace, about two and a half seconds for the whole build. Back up to the start and it unbuilds.
    const scrollBuild = S < 0.98 ? 0 : 1;
    const inBuild = S >= 0.86 && S < 2;
    if (!inBuild || first) shownBuild = scrollBuild;
    else {
      const gap = scrollBuild - shownBuild;
      const move = Math.min(Math.abs(gap) * 3.2, 0.42) * real;
      shownBuild = Math.abs(gap) <= move ? scrollBuild : shownBuild + Math.sign(gap) * move;
    }
    // Reduced motion shows the printer and the finished robot as two still views.
    const buildProgress = opts.reducedMotion ? (scrollBuild >= 0.52 ? 1 : 0) : shownBuild;
    const assembling = inBuild && buildProgress < ASSEMBLY_COMPLETE;
    if (assembly) {
      assembly.group.visible = assembling;
      if (assembling) assembly.update(buildProgress);
    }
    // BUD-E v2 takes the InMoov's place in the tour: the InMoov and its stand fade out first, then BUD-E v2 arrives
    bude += ((inspectOn && tour === "budev2" ? 1 : 0) - bude) * ease(4);
    if (bude < 0.002 && !(inspectOn && tour === "budev2")) bude = 0;
    if (inspectOn && tour === "budev2") budE.load();
    const gone = smoothstep(bude, 0, 0.5);
    budeShown = inspectOn && bude > 0.88;
    robot.root.visible = !assembling && gone < 0.999;
    base.visible = bolts.visible = pole.visible = ring.visible = gone < 0.999;
    for (const m of [standMat, poleMat, ringMat]) {
      if (m.transparent !== gone > 0.001) { m.transparent = gone > 0.001; m.needsUpdate = true; }
      m.opacity = 1 - gone;
    }
    const robotMotion = inBuild ? smoothstep(buildProgress, ASSEMBLY_COMPLETE, 1) : 1;

    // Fade the robot shells as the story moves inside the head and to the gears.
    const dive = bump(S, 1.35, 2.75);
    xray += (bump(S, 3.55, 4.6) - xray) * ease(5);
    if (robot.mats) {
      const { cover, frame: frameMat, kinect, headCover, headFrame } = robot.mats;
      const see = xray > 0.01 || dive > 0.01 || insp > 0.01;
      for (const m of [cover, frameMat, kinect, headCover, headFrame]) {
        if (!m) continue;
        if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
        m.depthWrite = insp < 0.5 && dive < 0.5 && (m === headCover || m === headFrame || xray < 0.5);
      }
      // body: glassy covers over a solid frame; head: solid until you go inside it.
      // In the tour everything, frame included, thins to a ghost so the hardware reads through it.
      cover.opacity = (1 - 0.72 * xray) * (1 - 0.7 * dive) * (1 - 0.87 * insp) * (1 - gone);
      frameMat.opacity = (1 - 0.8 * dive) * (1 - 0.74 * insp) * (1 - gone);
      kinect.opacity = (1 - 0.6 * xray) * (1 - 0.8 * dive) * (1 - 0.82 * insp) * (1 - gone);
      if (headCover) headCover.opacity = (1 - 0.94 * dive) * (1 - 0.85 * insp) * (1 - gone);
      if (headFrame) headFrame.opacity = (1 - 0.92 * dive) * (1 - 0.72 * insp) * (1 - gone);
      if (legs) {
        // the legs are min-E's alone: they wear the body's look and fade in as it reaches its size
        const k = smoothstep(mine, 0.05, 0.6);
        legs.cover.opacity = cover.opacity * k;
        legs.frame.opacity = frameMat.opacity * k;
        legs.cover.depthWrite = legs.frame.depthWrite = false;
      }
    }
    // in the tour the visor and its LED eyes step aside for the cameras behind them
    visorMat.opacity = (1 - dive) * (1 - 0.88 * insp);
    ledMat.opacity = (1 - dive) * (1 - insp);
    // min-E: the same robot shrunk to 64% about its waist, on a thinner pole, with its own parts.
    // One robot's hardware leaves before the body changes size and the other's arrives after.
    mine += ((inspectOn && tour === "mine" ? 1 : 0) - mine) * ease(4);
    if (mine < 0.002 && !(inspectOn && tour === "mine")) mine = 0;
    if (robot.ready) {
      const body = bodyPose(mine);
      robot.root.scale.setScalar(body.scale);
      robot.root.position.y = body.y;
      const top = THREE.MathUtils.lerp(1.13, MINE_WAIST - 0.01, mine);
      pole.scale.set(1 - 0.5 * mine, (top - 0.07) / 1.06, 1 - 0.5 * mine);
      pole.position.y = (top + 0.07) / 2;
      // on the centre line a 25 mm pole would cut into the tops of min-E's thighs: it stands just in front of where they meet
      pole.position.z = 0.006 * mine;
    }
    if (hardware) {
      const on = (inspectOn ? tourT > (opts.reducedMotion ? 0 : 0.6) : insp > 0.3) && mine < 0.12 && bude < 0.02;
      if (on !== hwShown) { hwShown = on; hardware.groups.forEach((g) => { g.visible = on; }); }
      if (on) hardware.glow(focus as HardwareId | null, insp * (0.2 + 0.07 * Math.sin(t * 1.5)));
    }
    if (minE) {
      const on = inspectOn && mine > 0.88;
      if (on !== mineShown) { mineShown = on; minE.group.visible = on; }
      if (inspectOn && tour === "mine") loadLegs();
      if (legs) legs.group.visible = mine > 0.02;
      if (buildDirty) applyBuild();
      if (on) minE.glow(build === null ? (focus as GroupId | null) : null, insp * (0.2 + 0.07 * Math.sin(t * 1.5)));
      if (build !== null && buildMeshes) {
        // the step plays out once the body has reached min-E's size: its sections slide in one
        // after another, then its electronics
        if (on && stepT < 90) stepT += real;
        const part = (from: number, over: number) => Math.pow(1 - Math.min(1, Math.max(0, (stepT - from) / over)), 3); // how far it still has to go, 1 to 0
        for (const b of buildMeshes) {
          if (!b.arriving) continue;
          b.mesh.visible = b.shown && stepT >= PLAY.region + b.delay;
          b.mesh.position.copy(b.home).addScaledVector(b.way, part(PLAY.region + b.delay, PLAY.slide));
        }
        minE.arrive(_v.set(...FLAT[build].from).multiplyScalar(0.1 * part(PLAY.kit, PLAY.kitSlide)), 0.22 + 0.07 * Math.sin(t * 1.5), stepT >= PLAY.kit);
      }
    }
    visor.visible = dive < 0.98;
    const blink = (t % 4.3) < 0.13 ? 0.12 : 1;
    leds.forEach((led, n) => {
      led.scale.z += (1.25 * blink - led.scale.z) * 0.5;
      led.position.y = (n ? -1 : 1) * Math.abs(led.position.y);
      led.position.z = -pointerEase.y * 0.004;
    });
    const inside = Math.max(dive, xray);
    brain.visible = dive > 0.02;
    // the character only joins once the camera is inside the head, so it never pops in on screen
    // how present the character is: only around its own step, fading in and out
    const virtual = inspectOn ? 0 : bump(S, 2.5, 3.6, 0.3);
    human.root.visible = bars.visible = virtual > 0.01;
    trails.forEach((tr) => { tr.line.visible = virtual > 0.01; });
    for (const m of [human.skin, human.accent]) {
      if (!m) continue;
      const fading = virtual < 0.995;
      if (m.transparent !== fading) { m.transparent = fading; m.needsUpdate = true; }
      m.opacity = virtual;
    }
    // the room steps back while you are in the head, with the projection, or touring the hardware
    garage.update(t, Math.max(dive, insp * 0.8, virtual * 0.7), buildProgress, camera, opts.reducedMotion);
    garage.duck.update(dt);
    const look = (1 - dive) * (1 - insp);

    for (const fig of [humanFig, robotFig]) {
      poseFor(resting && fig === robotFig ? REST : fig.motion, t, target);
      smoothPose(fig, target, ease(fig.follow));
    }
    driveHuman(human, humanFig.cur, pointerEase.x * look, pointerEase.y * look);
    driveRobot(robot, robotFig.cur, pointerEase.x * look, pointerEase.y * look, robotMotion);
    if (robot.ready) runDemo();

    // gears: each pinion turns against its joint, at the gear ratio
    for (const g of gears) {
      const j = robot.joints[g.joint];
      const angle = 2 * Math.atan2(_q.copy(j.rest).invert().multiply(j.node.quaternion).dot(_t.set(j.axis.x, j.axis.y, j.axis.z, 0)), _q.w);
      g.pinion.visible = g.main.visible = inside > 0.02 && insp < 0.3 && !(dive > 0.15 && g.joint === "head_pan_joint"); // that one would block the view inside the head
      g.pinion.quaternion.setFromUnitVectors(Z_AXIS, j.axis).multiply(_t.setFromAxisAngle(Z_AXIS, -angle * g.ratio + g.phase));
    }

    scene.updateMatrixWorld();
    if (robot.ready) brain.getWorldPosition(H); else H.copy(headCenter);
    // the diagram rides in the head but stays upright and square to the room while the head nods and turns
    if (brainHead) { brain.quaternion.copy(brainHead.getWorldQuaternion(q)).invert(); brain.updateMatrixWorld(true); }

    // the model at work: one generation per prompt, looping. On a tall screen the diagram is
    // drawn smaller and higher, clear of the card.
    const tall = camera.aspect < 0.9;
    if (brain.visible) {
      arch.group.scale.setScalar(tall ? 0.72 : 0.85);
      arch.group.position.set(tall ? -0.1 : 0, tall ? 0.9 : 0.05, 0);
      JOINTS.forEach((j, n) => { const a = humanFig.cur.r[j]; poseVec[n * 3] = a[0]; poseVec[n * 3 + 1] = a[1]; poseVec[n * 3 + 2] = a[2]; });
      arch.update(sincePrompt, promptIndex, poseVec, opts.reducedMotion);
    }

    // the words: above the CLIP block they feed, to the upper left of the diagram
    arch.group.updateMatrixWorld(true);
    arch.group.localToWorld(v.copy(arch.inlet));
    tokenGroup.scale.setScalar(tall ? 0.013 : 0.016);
    tokenGroup.position.set(v.x + (tall ? 0.012 : -0.004), v.y + (tall ? 0.017 : 0.024), v.z + 0.004);
    const wordsOn = bump(S, 1.6, 2.75, 0.3);
    tokenGroup.visible = wordsOn > 0.01;
    tokens.forEach((tk) => {
      tk.mesh.scale.setScalar(Math.min(wordsOn, tk.mesh.scale.x + real * 5));
      tk.mesh.position.set(tk.base.x, tk.base.y + Math.sin(t * 1.3 + tk.ph) * 0.035, Math.sin(t * 0.9 + tk.ph * 1.7) * 0.07);
      tk.mesh.rotation.y = Math.sin(t * 0.7 + tk.ph) * 0.08;
    });

    // nerves and the pulses that run along them
    if (nerveNodes.length) {
      nerveNodes.forEach((chain, n) => {
        const nv = nerves[n];
        nv.pts[0].copy(H);
        chain.forEach((o, i) => o.getWorldPosition(nv.pts[i + 1]));
        nv.count = chain.length + 1;
      });
      nerves[2].pts[0].copy(tokenGroup.position);
      arch.group.localToWorld(nerves[2].pts[1].copy(arch.inlet)); // the words run down into CLIP
      nerves[2].count = 2;
    }
    const nerveOn = inside;
    nerveMat.opacity = 0.3 * nerveOn;
    const pulseSize = 0.0075 * (1 - 0.8 * dive);
    nerves.forEach((nv, n) => {
      const arr = (nv.line.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < NERVE_PTS; i++) nv.pts[Math.min(i, nv.count - 1)].toArray(arr, i * 3);
      nv.line.geometry.attributes.position.needsUpdate = true;
      nv.line.visible = n < 2 ? nerveOn > 0.01 : false;
      const on = n < 2 ? nerveOn : wordsOn * 0.55;
      for (let k = 0; k < PER_NERVE; k++) {
        const id = n * PER_NERVE + k;
        pulseT[id] = (pulseT[id] + dt * (0.28 + burst * 0.9)) % 1;
        const u = pulseT[id] * (nv.count - 1), seg = Math.min(nv.count - 2, Math.floor(u));
        v.lerpVectors(nv.pts[seg], nv.pts[seg + 1], u - seg);
        const size = nerveNodes.length && on > 0.01 ? pulseSize * on * (0.6 + 0.4 * Math.sin(pulseT[id] * Math.PI)) : 0;
        m4.compose(v, q.identity(), sc.setScalar(size));
        pulses.setMatrixAt(id, m4);
      }
    });
    pulses.instanceMatrix.needsUpdate = true;

    // bars: the character's pose read out as a vector; shown with the character
    const motionOn = virtual;
    barMat.opacity = 0.55 * motionOn;
    padLineMat.opacity = 0.5 * motionOn;
    padFillMat.opacity = 0.07 * motionOn;
    pad.rotation.y += dt * 0.08;
    trailMat.opacity = 0.7 * motionOn;
    for (let i = 0; i < BARS; i++) {
      const j = humanFig.cur.r[JOINTS[i % JOINTS.length]];
      const val = Math.abs(j[i % 3] * (0.6 + 0.4 * Math.sin(i * 1.7)) + Math.sin(t * 3 + i) * 0.04);
      barH[i] += (0.05 + Math.min(1.6, val) * 0.36 - barH[i]) * 0.25;
      const ang = Math.PI + 0.3 + (i / (BARS - 1)) * (Math.PI - 0.6);
      m4.compose(v.set(Math.cos(ang) * 1.05, barH[i] / 2, Math.sin(ang) * 1.05), q.identity(), sc.set(1, barH[i], 1));
      bars.setMatrixAt(i, m4);
    }
    bars.instanceMatrix.needsUpdate = true;
    if (human.ready) {
      trails.forEach((tr, n) => {
        human.bones[n ? "haR" : "haL"].bone.getWorldPosition(v);
        const arr = (tr.line.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        if (!tr.primed) { for (let i = 0; i < arr.length; i += 3) v.toArray(arr, i); tr.primed = true; }
        else if (dt > 0) { arr.copyWithin(3, 0, arr.length - 3); v.toArray(arr, 0); }
        tr.line.geometry.attributes.position.needsUpdate = true;
      });
    }

    garage.browseExhibits.update(t, real, opts.reducedMotion);
    const flight = exhibitFlight;
    const flightProgress = flight ? (now - flight.start) / flight.duration : 0;
    if (flight) {
      const screen = garage.exhibitScreens[flight.page];
      const toScreen = smoothstep(flightProgress, 0, 0.58);
      const intoScreen = smoothstep(flightProgress, 0.58, 0.96);
      const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fit = Math.max(screen.width / camera.aspect, screen.height) / span;
      const fill = Math.min(screen.width / camera.aspect, screen.height) / span;
      const distance = THREE.MathUtils.lerp(fit * 1.25, fill * 0.96, intoScreen);
      screenApproach.copy(screen.center).addScaledVector(screen.normal, distance);
      camera.position.lerpVectors(flight.position, screenApproach, toScreen);
      const faceYaw = Math.atan2(-screen.normal.x, -screen.normal.z);
      const yaw = flight.yaw + shortestTurn(flight.yaw, faceYaw) * toScreen;
      const pitch = THREE.MathUtils.lerp(flight.pitch, 0, toScreen);
      camera.lookAt(v.setFromSphericalCoords(1, Math.PI / 2 - pitch, yaw).add(camera.position));
      camera.updateMatrixWorld();
      opts.exhibits.overlay.current?.style.setProperty("opacity", String(smoothstep(flightProgress, 0.8, 0.98)));
    } else aimCamera(now, real, buildProgress);
    updateStepMarks(real, dt);
    budE.update({ real, time: t, show: smoothstep(bude, 0.5, 1), camera, dist: viewCur.dist, width: canvas.clientWidth || 1, height: canvas.clientHeight || 1, frame: frameH / (canvas.clientHeight || frameH), tags: tagEls });
    hush.visible = dive > 0.01;
    if (hush.visible) {
      (hush.material as THREE.MeshBasicMaterial).opacity = 0.93 * dive;
      hush.quaternion.copy(camera.quaternion);
      hush.position.copy(H).addScaledVector(camera.getWorldDirection(v), 0.075);
    }
    // shadows cost a second pass over the whole room: on a phone they are redrawn every third frame
    if (phone) { renderer.shadowMap.autoUpdate = false; if (shadowTick++ % 3 === 0) renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);

    if (flight && flightProgress >= 1 && flight.onComplete) {
      const complete = flight.onComplete;
      flight.onComplete = null;
      complete();
    }

    const exhibitsAvailable = !flight && !sectionTravel && !duckView && camMode === "story";
    const shelfInView = exhibitsAvailable && Math.abs(stage - opts.projects.stage) < 0.3;
    if (shelfInView) {
      for (const { key, corners } of garage.projectShelf.targets) {
        const button = opts.projects.elements.get(key);
        if (button) placeExhibitTarget(button, corners);
      }
    } else {
      for (const button of opts.projects.elements.values()) button.hidden = true;
    }
    const activePage = exhibitForStage.get(Math.round(stage));
    const exhibitInView = exhibitsAvailable && activePage && Math.abs(stage - opts.exhibits.stages[activePage]) < 0.25;
    const exhibitLink = opts.exhibits.target.current;
    if (exhibitLink) {
      if (exhibitInView && activePage === "presentations") {
        placeExhibitTarget(exhibitLink, garage.exhibitScreens.presentations.corners);
      } else exhibitLink.hidden = true;
    }
    if (exhibitInView && activePage !== "presentations") {
      for (const { index, corners } of garage.browseExhibits.getTargets(activePage)) {
        const button = opts.exhibits.items.get(index);
        if (button) placeExhibitTarget(button, corners);
      }
    } else {
      for (const button of opts.exhibits.items.values()) button.hidden = true;
    }

    // the tour's numbered pins ride on their parts; one on the far side of the robot hides
    const anchors: Record<string, { o: THREE.Object3D; normal?: THREE.Vector3 }> | undefined = tour === "mine" ? minE?.anchors : tour === "budev2" ? budE.anchors : hardware?.anchors;
    if (anchors && (insp > 0.01 || hwShown || mineShown || budeShown)) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      for (const id in pins) {
        const el = pins[id];
        if (!el) continue;
        const a = anchors[id];
        if (!a) { el.classList.add("is-hidden"); continue; }
        a.o.getWorldPosition(v);
        let seen = inspectOn && insp > 0.6 && build === null && budeStep === null && (tour === "mine" ? mineShown : tour === "budev2" ? budeShown : mine < 0.12 && bude < 0.02);
        if (seen && a.normal) seen = v2.copy(a.normal).applyQuaternion(a.o.getWorldQuaternion(q)).dot(_v.subVectors(camera.position, v).normalize()) > 0.1;
        v.project(camera);
        el.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px, 0)`;
        el.classList.toggle("is-hidden", !seen || v.z > 1);
      }
    }

    // the "scroll for a brief intro" box rides beside the robot's head in the hero
    if (opts.bubble) {
      const show = robot.ready ? 1 - smoothstep(stage, 0, 0.22) : 0;
      v.set(H.x + 0.17, H.y + 0.13, H.z).project(camera);
      const bw = opts.bubble.offsetWidth, w = canvas.clientWidth, h = canvas.clientHeight;
      const x = Math.min(w - bw - 12, Math.max(12, (v.x * 0.5 + 0.5) * w));
      const y = Math.max(72 + opts.bubble.offsetHeight, (-v.y * 0.5 + 0.5) * h); // clear the header
      opts.bubble.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-100%)`;
      opts.bubble.style.opacity = String(show);
    }
  };
  function placeExhibitTarget(element: HTMLElement, corners: THREE.Vector3[]) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    let left = width, right = 0, top = height, bottom = 0;
    for (const corner of corners) {
      v.copy(corner).project(camera);
      if (v.z < -1 || v.z > 1) {
        element.hidden = true;
        return;
      }
      const x = (v.x * 0.5 + 0.5) * width, y = (-v.y * 0.5 + 0.5) * height;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    left = Math.max(0, left);
    right = Math.min(width, right);
    top = Math.max(0, top);
    bottom = Math.min(height, bottom);
    element.hidden = right - left < 20 || bottom - top < 20;
    if (!element.hidden) {
      element.style.width = `${right - left}px`;
      element.style.height = `${bottom - top}px`;
      element.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }
  }

  const onVisibility = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener("visibilitychange", onVisibility);
  // the first frame waits until the room's shaders are compiled, then the scene fades in
  let disposedEarly = false;
  warm(scene).then(() => {
    if (disposedEarly) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
    requestAnimationFrame(() => canvas.classList.add("is-drawn"));
  });

  return {
    setStage: (s, l = 1) => {
      if (sectionTravel && Math.abs(s - sectionTravel.destination) > 0.25) finishSectionTravel();
      stage = s;
      local = l;
    },
    travelToStage: (destination, onComplete) => {
      const alreadyThere = Math.abs(stage - destination) < 0.02 && !duckView && !sectionTravel;
      finishSectionTravel();
      duckView = false;
      if (first || alreadyThere || opts.reducedMotion || exhibitFlight) return false;
      stage = destination;
      local = 0;
      camMode = "story";
      pointer.set(0, 0); pointerEase.set(0, 0);
      orbit.set(0, 0); orbitEase.set(0, 0);
      sectionTravel = { ...captureCamera(980), destination, onComplete };
      return true;
    },
    setDuckView: (follow) => { duckView = follow; },
    setProjects: garage.projectShelf.setProjects,
    highlightProject: garage.projectShelf.setHighlight,
    setBrowseLayout: garage.setBrowseLayout,
    selectExhibitItem: garage.browseExhibits.select,
    openExhibitPage: (page, onComplete) => {
      if (opts.reducedMotion) return false;
      if (exhibitFlight) return true;
      finishSectionTravel();
      garage.showPageScreen(page);
      const nearScreen = Math.abs(stage - opts.exhibits.stages[page]) < 0.25 && !duckView;
      exhibitFlight = { ...captureCamera(nearScreen ? 1180 : 1640), page, onComplete };
      setFrame(0, 0);
      return true;
    },
    setPrompt: (i) => {
      if (i === promptIndex) return;
      promptIndex = i;
      buildTokens();
      burst = 1;
      sincePrompt = 0;
    },
    setPointer: (x, y) => { if (!sectionTravel && !exhibitFlight) pointer.set(x, y); },
    setOrbit: (yaw, pitch) => { if (!sectionTravel && !exhibitFlight) orbit.set(THREE.MathUtils.clamp(yaw, -0.7, 0.7), pitch); },
    setInspect: (on) => {
      if (on) { buildHardwareNow(); buildMinENow(); }
      if (on === inspectOn) return;
      inspectOn = on;
      focus = null;
      minE?.focus(null);
      if (!on && build !== null) { build = null; buildDirty = true; }
      if (!on) { budeStep = null; budE.setStep(null); budE.setTopic(null); }
      if (on) {
        if (camMode === "story") toOrbit(camP, camT, viewCur); // start the orbit from wherever the camera is
        setView("all");
        camMode = "inspect";
      } else camMode = "return";
    },
    setTour: (which) => {
      if (which === tour) return;
      tour = which;
      focus = null;
      minE?.focus(null);
      if (build !== null) { build = null; buildDirty = true; }
      budeStep = null;
      budE.setStep(null);
      budE.setTopic(null);
      if (inspectOn) setView("all");
    },
    inspectPart: (id) => {
      // a part that belongs to the other robot (picked as the tour was changing) is ignored
      focus = id !== null && id in viewsOf() ? id : null;
      if (tour === "mine") minE?.focus(focus as GroupId | null);
      if (tour === "budev2") budE.setTopic(focus);
      setView(focus ?? "all");
    },
    inspectStep: (index) => {
      if (tour === "budev2") {
        const to = index !== null && BUDE_FLAT[index] ? index : null;
        if (to === budeStep) return;
        const left = budeStep !== null && to === null;
        budeStep = to;
        focus = null;
        budE.setTopic(null);
        budE.setStep(to);
        if (to !== null) aimAt(BUDE_FLAT[to].view); else if (left) setView("all");
        return;
      }
      const next = index !== null && tour === "mine" && FLAT[index] ? index : null;
      if (next === build) return;
      const leaving = build !== null && next === null;
      build = next;
      buildDirty = true;
      focus = null;
      minE?.focus(null);
      if (next !== null) aimAt(FLAT[next].view); else if (leaving) setView("all");
    },
    inspectReplay: () => { if (tour === "budev2") { if (budeStep !== null) budE.setStep(budeStep); } else if (build !== null) buildDirty = true; },
    setStepMarks: (spots, tags) => { spotEls = spots; tagEls = tags; },
    inspectOrbit: (dYaw, dPitch) => {
      viewGoal.yaw += dYaw;
      viewGoal.pitch = Math.min(1.1, Math.max(-0.3, viewGoal.pitch + dPitch));
    },
    inspectZoom: (factor) => { viewGoal.dist = Math.min(4.4, Math.max(tour === "budev2" ? 0.25 : 0.4, viewGoal.dist * factor)); },
    setPins: (p) => { pins = p; },
    setInspectFrame: (left, right) => { frameGoal = Math.min(0.65, Math.max(0.5, (left + 1 - right) / 2)); },
    dispose: () => {
      disposedEarly = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) geometries.add(m.geometry);
        if (Array.isArray(m.material)) m.material.forEach((mat) => materials.add(mat));
        else if (m.material) materials.add(m.material);
      });
      materials.forEach((material) => {
        Object.values(material).forEach((property) => {
          if (property instanceof THREE.Texture) textures.add(property);
        });
        material.dispose();
      });
      trayModels.forEach((model) => { if (model) geometries.add(model.geo); });
      buildMats.forEach((looks) => Object.values(looks).forEach((material) => material.dispose()));
      geometries.forEach((geometry) => geometry.dispose());
      textures.forEach((texture) => texture.dispose());
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      probe.remove();
    },
  };
}
