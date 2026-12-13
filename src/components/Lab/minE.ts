/* min-E in 3D: the parts listed in minEPlan.ts, modelled at their real size and standing where
   the plan puts them on a body 64% the size of the InMoov. Nothing here rides on the robot's
   links. The tour holds the robot at rest, so the whole plan sits in the scene's own frame
   (metres, y up, robot facing +z).

   Each part is drawn in its own frame in millimetres: x along its long side, y across it,
   z out of its top face, with a circuit board's middle at the origin. Sizes and connector
   positions follow the makers' drawings where I know them; small components on the boards
   are placed by eye.

   The legs are not here: they are the real 64% leg files, loaded by scene.ts as their own
   model (min-e-legs.glb) and hung under the robot's waist. */
import * as THREE from "three";
import { Kit, boardTexture } from "./hardware";
import { installStep } from "./minEAssembly";
import {
  B, CARRIER, GROUPS, ITEMS, PCA, SERVO, SERVOS, SIZES, TIES, WIRES, cutMm, onItem,
  type GroupId, type Item, type ItemKind, type PlugKind, type ServoClass, type V3,
} from "./minEPlan";

export type MinE = {
  /** boards, servos, cables and their labels */
  group: THREE.Group;
  /** where each list entry's pin sits; `normal` is the side it can be seen from */
  anchors: Record<GroupId, { o: THREE.Object3D; normal?: THREE.Vector3 }>;
  /** light one group up (0-1); the rest go dark */
  glow: (id: GroupId | null, k: number) => void;
  /** the size lines show with "size", the cable lengths with "wiring" */
  focus: (id: GroupId | null) => void;
  /** walk the build: show what has been fitted by this step and light what is fitted in it; null shows it all */
  assemble: (step: number | null) => void;
  /** where the parts fitted in the current step stand on their way in, how bright they are, and whether they have set off yet */
  arrive: (offset: THREE.Vector3, k: number, shown?: boolean) => void;
};

const HALF = Math.PI / 2;
const U = 0.001; // a millimetre
const ONE = new THREE.Vector3(1, 1, 1);
const OUT = new THREE.Vector3(0, 0, -1); // away from the robot's back
const vec = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);
/* orientation with local z along `z` and local x along `x` */
const basis = (z: THREE.Vector3, x: THREE.Vector3) => {
  const Z = z.clone().normalize(), X = x.clone().normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new THREE.Vector3().crossVectors(Z, X), Z));
};

/* One part, built in millimetres in its own frame, then poured into the shared kit at its
   place in the scene, so the whole plan bakes down to one mesh per material. */
class Part {
  private list: [THREE.Material, THREE.BufferGeometry][] = [];
  add(m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) {
    g.translate(x * U, y * U, z * U);
    this.list.push([m, g]);
    return this;
  }
  box(m: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    return this.add(m, new THREE.BoxGeometry(w * U, h * U, d * U), x, y, z);
  }
  cyl(m: THREE.Material, r: number, len: number, axis: "x" | "y" | "z", x = 0, y = 0, z = 0, seg = 16) {
    const g = new THREE.CylinderGeometry(r * U, r * U, len * U, seg);
    if (axis === "x") g.rotateZ(HALF); else if (axis === "z") g.rotateX(HALF);
    return this.add(m, g, x, y, z);
  }
  /** a flat picture facing +z */
  face(m: THREE.Material, w: number, h: number, x = 0, y = 0, z = 0) {
    return this.add(m, new THREE.PlaneGeometry(w * U, h * U), x, y, z);
  }
  /** the same picture on both long sides of a case, reading the right way round on each */
  sides(m: THREE.Material, w: number, h: number, x: number, y: number, z: number) {
    for (const turn of [0, Math.PI]) {
      const g = new THREE.PlaneGeometry(w * U, h * U);
      g.rotateX(HALF);
      g.rotateZ(turn);
      this.add(m, g, x, turn ? y : -y, z);
    }
    return this;
  }
  into(kit: Kit, pos: THREE.Vector3, q: THREE.Quaternion) {
    const M = new THREE.Matrix4().compose(pos, q, ONE);
    for (const [m, g] of this.list) kit.add(m, g.applyMatrix4(M));
  }
}

/* ---- artwork: drawn in millimetres from the middle of the board, y up ---- */
const PX = 12; // texture pixels per millimetre
const art = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) =>
  boardTexture(Math.round(w * PX), Math.round(h * PX), (c) => {
    c.setTransform(PX, 0, 0, -PX, (w * PX) / 2, (h * PX) / 2);
    draw(c);
  });
const fill = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x - w / 2, y - h / 2, w, h); };
const dot = (c: CanvasRenderingContext2D, color: string, x: number, y: number, r: number) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
/* a plated hole: a ring of metal round a dark middle */
const pad = (c: CanvasRenderingContext2D, x: number, y: number, r = 0.8, metal = "#d8c68c") => { dot(c, metal, x, y, r); dot(c, "#141414", x, y, r * 0.5); };
const write = (c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = "#eef2ee", turn = 0, weight = 600) => {
  c.save();
  c.translate(x, y); c.rotate(turn); c.scale(size / 40, -size / 40);
  c.font = `${weight} 40px sans-serif`; c.fillStyle = color; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, 0, 0);
  c.restore();
};
/* copper tracks: right-angled runs between random points */
const tracks = (c: CanvasRenderingContext2D, w: number, h: number, n: number, color: string, seed: number) => {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  c.strokeStyle = color; c.lineWidth = 0.17; c.lineCap = "round"; c.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const x0 = (rnd() - 0.5) * (w - 3), y0 = (rnd() - 0.5) * (h - 3), x1 = (rnd() - 0.5) * (w - 3), y1 = (rnd() - 0.5) * (h - 3);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x1, y1); c.stroke();
  }
  return rnd;
};

/* a small dark tag with a length on it, always facing the camera */
function tag(text: string, font: string, accent: string, tall = 0.03) {
  const cv = document.createElement("canvas");
  const f = `600 44px ${font}`;
  let c = cv.getContext("2d")!;
  c.font = f;
  const w = Math.ceil(c.measureText(text).width) + 48, h = 72, r = 20;
  cv.width = w; cv.height = h;
  c = cv.getContext("2d")!;
  c.beginPath();
  c.moveTo(r, 2); c.arcTo(w - 2, 2, w - 2, h - 2, r); c.arcTo(w - 2, h - 2, 2, h - 2, r); c.arcTo(2, h - 2, 2, 2, r); c.arcTo(2, 2, w - 2, 2, r);
  c.closePath();
  c.fillStyle = "#0d0f12"; c.fill();
  c.lineWidth = 3; c.strokeStyle = accent; c.stroke();
  c.font = f; c.fillStyle = "#ffffff"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, w / 2, h / 2 + 3);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set((tall * w) / h, tall, 1);
  sprite.renderOrder = 12;
  return sprite;
}

/* ---- cables ----
   A cable is one or more round conductors lying side by side. Its route is sampled evenly,
   and the direction the conductors lie across it is carried along without twisting, so a
   flat lead stays flat round a bend. Where a plug fixes that direction, the lead is turned
   to meet it. */
type Path = { C: THREE.Vector3[]; T: THREE.Vector3[]; W: THREE.Vector3[] };
const square = (w: THREE.Vector3, t: THREE.Vector3) => {
  w.addScaledVector(t, -w.dot(t));
  if (w.lengthSq() < 1e-8) w.set(1, 0, 0).addScaledVector(t, -t.x);
  if (w.lengthSq() < 1e-8) w.set(0, 1, 0).addScaledVector(t, -t.y);
  return w.normalize();
};
function trace(P: THREE.Vector3[], a?: V3, b?: V3): Path {
  const curve = new THREE.CatmullRomCurve3(P, false, "centripetal");
  curve.arcLengthDivisions = 600;
  const N = Math.max(10, Math.min(150, Math.round(curve.getLength() / 0.003)));
  const C = curve.getSpacedPoints(N);
  const T = C.map((_, i) => new THREE.Vector3().subVectors(C[Math.min(i + 1, N)], C[Math.max(i - 1, 0)]).normalize());
  const W: THREE.Vector3[] = new Array(N + 1);
  if (b) {
    W[N] = square(vec(b), T[N]);
    for (let i = N - 1; i >= 0; i--) W[i] = square(W[i + 1].clone(), T[i]);
    if (a) {
      const want = square(vec(a), T[0]);
      const turn = Math.atan2(new THREE.Vector3().crossVectors(W[0], want).dot(T[0]), W[0].dot(want));
      for (let i = 0; i < N; i++) W[i].applyAxisAngle(T[i], turn * (1 - i / N));
    }
  } else {
    W[0] = square(a ? vec(a) : new THREE.Vector3().crossVectors(T[0], OUT), T[0]);
    for (let i = 1; i <= N; i++) W[i] = square(W[i - 1].clone(), T[i]);
  }
  return { C, T, W };
}
/* one conductor: a tube along the path, `off` to the side of its middle */
function conductor({ C, T, W }: Path, off: number, r: number, sides = 6) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < C.length; i++) {
    const u = W[i];
    v.crossVectors(T[i], u);
    const cx = C[i].x + u.x * off, cy = C[i].y + u.y * off, cz = C[i].z + u.z * off;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const nx = u.x * ca + v.x * sa, ny = u.y * ca + v.y * sa, nz = u.z * ca + v.z * sa;
      pos.push(cx + nx * r, cy + ny * r, cz + nz * r);
      nor.push(nx, ny, nz);
    }
    if (!i) continue;
    for (let k = 0; k < sides; k++) {
      const p0 = (i - 1) * sides + k, p1 = (i - 1) * sides + ((k + 1) % sides), q0 = i * sides + k, q1 = i * sides + ((k + 1) % sides);
      idx.push(p0, p1, q0, p1, q1, q0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}
/* a flat ribbon cable along the path */
function ribbon({ C, T, W }: Path, width: number) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const n = new THREE.Vector3();
  let run = 0;
  for (let i = 0; i < C.length; i++) {
    if (i) run += C[i].distanceTo(C[i - 1]);
    n.crossVectors(T[i], W[i]);
    for (const s of [-1, 1]) {
      pos.push(C[i].x + (W[i].x * s * width) / 2, C[i].y + (W[i].y * s * width) / 2, C[i].z + (W[i].z * s * width) / 2);
      nor.push(n.x, n.y, n.z);
      uv.push(s < 0 ? 0 : 1, run / 0.012);
    }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}
/* a wire's route with its place in the bundle applied: every point but the two ends moves
   to the side of the route and out from the body */
function routed(pts: V3[], off?: [number, number]) {
  const P = pts.map(vec);
  if (!off) return P;
  const side = new THREE.Vector3(1, 0, 0), t = new THREE.Vector3(), l = new THREE.Vector3(), n = P.length;
  return P.map((p, i) => {
    if (i === 0 || i >= n - 2) return p;
    t.subVectors(P[i + 1], P[i - 1]).normalize();
    l.crossVectors(t, OUT);
    if (l.lengthSq() > 0.05) side.copy(l.normalize());
    return p.clone().addScaledVector(side, off[0] * U).addScaledVector(OUT, off[1] * U);
  });
}

/* where each cable's length tag hangs: how far along the cable its line starts, then the
   tag's own place in body millimetres (to the robot's left, and up from the waist) */
const TAGS: Record<string, [number, number, number]> = {
  camera: [0.33, 112, 468], usb: [0.16, 122, 404],
  i2c_pcaL: [0.82, 238, 312], pwr_pcaL: [0.84, 238, 278],
  i2c_top: [0.45, -122, 442], pwr_top: [0.5, -122, 408],
  pwr_main: [0.45, -238, 346], i2c_pcaR: [0.74, -238, 312], pwr_pcaR: [0.8, -238, 278],
  i2c_low: [0.6, -238, 164], pwr_low: [0.72, -238, 130],
};

export function buildMinE(scene: THREE.Scene, accent: number, font: string): MinE {
  const group = new THREE.Group();
  const accentCss = `#${accent.toString(16).padStart(6, "0")}`;
  const lit = Object.fromEntries(GROUPS.map((id) => [id, []])) as unknown as Record<GroupId, THREE.MeshStandardMaterial[]>;
  // `gain` scales the highlight: printed faces take less of it, so their artwork stays readable
  const mat = (ids: GroupId[], p: THREE.MeshStandardMaterialParameters, gain = 1) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1, ...p, emissive: accent, emissiveIntensity: 0 });
    m.userData.gain = gain;
    ids.forEach((id) => lit[id].push(m));
    return m;
  };
  const plain = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1, ...p });
  const black = plain({ color: 0x15171a, roughness: 0.6 });
  const dark = plain({ color: 0x2a2d32, roughness: 0.55 });
  const silver = plain({ color: 0xc9d0d6, roughness: 0.25, metalness: 1 });
  const gold = plain({ color: 0xd9b55c, roughness: 0.3, metalness: 1 });
  const white = plain({ color: 0xf2f3f1, roughness: 0.5 });
  const nylon = plain({ color: 0xe6e2d6, roughness: 0.65 });
  // every part is poured into the kit of the assembly step that fits it, so the build can be walked
  const kits = new Map<number, Kit>();
  let kit!: Kit;
  const fit = (id: string) => {
    const n = installStep(id);
    if (!kits.has(n)) kits.set(n, new Kit());
    kit = kits.get(n)!;
  };

  /* spacers under a board and the screw heads on top of it */
  const stand = (p: Part, at: [number, number][], h = 4) => {
    for (const [x, y] of at) p.cyl(nylon, 2.3, h, "z", x, y, -0.8 - h / 2, 10).cyl(silver, 1.9, 1, "z", x, y, 1.3, 10);
  };

  /* ---- the driver board: Adafruit's 16-channel PCA9685 breakout, 62.5 x 25.4 mm ---- */
  const pcaEdge = mat(["drivers"], { color: 0x1a4690, roughness: 0.5 }, 0.5);
  const pcaFace = mat(["drivers"], {
    roughness: 0.5,
    map: art(62.5, 25.4, (c) => {
      fill(c, "#1c4fa0", 0, 0, 62.5, 25.4);
      tracks(c, 62.5, 25.4, 46, "#2c66c2", 7);
      for (let n = 0; n < 16; n++) {
        for (const y of PCA.rowY) pad(c, PCA.channelX(n), y, 0.85);
        write(c, String(n), PCA.channelX(n), -3.9, 1.25);
      }
      for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) pad(c, sx * PCA.busX, -6.35 + i * 2.54, 0.85);
      for (const x of [-27.94, 27.94]) for (const y of [-9.525, 9.525]) { dot(c, "#e9edf2", x, y, 2.1); dot(c, "#101114", x, y, 1.3); }
      for (let i = 0; i < 6; i++) { fill(c, "#d8c68c", 12.5 + i * 2, 10.7, 1.1, 1.5); write(c, `A${i}`, 12.5 + i * 2, 8.9, 0.9); }
      write(c, "PCA9685", -18, 9.4, 1.9);
      write(c, "16 x 12-bit PWM", -17.5, 6.9, 1.15, "#cfe0f7", 0, 500);
      write(c, "V+  GND", 0, 2.9, 1.1);
      fill(c, "#d8c68c", 21.5, 4, 1.2, 0.9);
    }),
  }, 0.35);
  const termBlue = plain({ color: 0x2a6fd0, roughness: 0.45 });
  const ledGreen = plain({ color: 0x5fd08a, roughness: 0.4 });
  const pca = () => {
    const p = new Part();
    p.box(pcaEdge, 62.5, 25.4, 1.6).face(pcaFace, 62.5, 25.4, 0, 0, 0.82);
    for (let g = 0; g < 4; g++) {
      p.box(black, 10.16, 7.62, 2.5, PCA.channelX(g * 4) + 3.81, PCA.rowY[1], 2.05);
      p.box(black, 3.2, 1.6, 0.6, PCA.channelX(g * 4) + 3.81, -2.2, 1.1); // resistor pack on the four signal lines
    }
    for (let n = 0; n < 16; n++) for (const y of PCA.rowY) p.box(gold, 0.64, 0.64, 6, PCA.channelX(n), y, 6.3);
    for (const sx of [-1, 1]) {
      p.box(black, 2.54, 15.24, 2.5, sx * PCA.busX, 0, 2.05);
      for (let i = 0; i < 6; i++) p.box(gold, 0.64, 0.64, 6, sx * PCA.busX, -6.35 + i * 2.54, 6.3);
    }
    p.box(termBlue, 7.6, 7.4, 8.4, PCA.terminal[0], PCA.terminal[1], 5);
    for (const x of [-1.9, 1.9]) p.cyl(silver, 1.45, 0.5, "z", x, PCA.terminal[1], 9.4, 10).box(black, 2.3, 0.3, 2.4, x, PCA.terminal[1] + 3.72, 3.7);
    p.box(black, 9.7, 4.4, 1.1, -10.5, 1.6, 1.35); // the PCA9685 itself
    p.box(ledGreen, 1.6, 0.8, 0.6, 21.5, 4, 1.1);
    stand(p, [[-27.94, -9.525], [-27.94, 9.525], [27.94, -9.525], [27.94, 9.525]]);
    return p;
  };

  /* ---- Raspberry Pi 5: 85 x 56 mm, USB and Ethernet on the +x end, GPIO along +y ---- */
  const piEdge = mat(["computers"], { color: 0x176236, roughness: 0.5 }, 0.5);
  const piFace = mat(["computers"], {
    roughness: 0.45,
    map: art(85, 56, (c) => {
      fill(c, "#1e7d46", 0, 0, 85, 56);
      const rnd = tracks(c, 85, 56, 150, "#2e9a5a", 17);
      // loose surface-mount parts
      for (let i = 0; i < 90; i++) {
        const x = (rnd() - 0.5) * 78, y = (rnd() - 0.5) * 48, long = rnd() > 0.5;
        fill(c, ["#2b2e31", "#b9a98a", "#8f979e", "#3a3d41"][Math.floor(rnd() * 4)], x, y, long ? 1.5 : 0.8, long ? 0.8 : 1.5);
      }
      for (const x of [-39, 19]) for (const y of [-24.5, 24.5]) { dot(c, "#d8c68c", x, y, 3.05); dot(c, "#0f1012", x, y, 1.4); }
      for (let i = 0; i < 20; i++) for (const y of [23.23, 25.77]) pad(c, -34.13 + i * 2.54, y, 0.8);
      write(c, "Raspberry Pi 5", -8, -14.5, 2.5);
      write(c, "GPIO", 19.5, 24.5, 1.3);
      write(c, "PWR", -31.3, -19.5, 1.2);
      write(c, "CAM/DISP", 6.4, -11.4, 1.1);
    }),
  }, 0.35);
  const usbBlue = plain({ color: 0x1d5fc4, roughness: 0.4 });
  const latch = plain({ color: 0x8a6a4a, roughness: 0.6 });
  const pi = () => {
    const p = new Part();
    p.box(piEdge, 85, 56, 1.6).face(piFace, 85, 56, 0, 0, 0.82);
    for (const [y, tongue] of [[19, black], [1.1, usbBlue]] as const) { // USB 2 and USB 3 stacks
      p.box(silver, 17.4, 13.2, 15.6, 36.3, y, 8.6);
      for (const z of [5.2, 12.3]) p.box(black, 0.5, 11.6, 4.9, 45.05, y, z).box(tongue, 0.7, 10.4, 1.6, 44.9, y, z - 0.9);
    }
    p.box(silver, 21.2, 15.9, 13.5, 34.4, -17.8, 7.55).box(black, 0.5, 11.8, 8.6, 45.05, -17.8, 7.2); // Ethernet
    p.box(black, 50.8, 5.08, 2.5, -10, 24.5, 2.05);
    for (let i = 0; i < 20; i++) for (const y of [23.23, 25.77]) p.box(gold, 0.64, 0.64, 6, -34.13 + i * 2.54, y, 6.3);
    p.box(silver, 15, 15, 1.7, -13.5, 1.5, 1.65);  // processor
    p.box(black, 12, 10, 1, 4, 10, 1.3);           // memory
    p.box(black, 10, 10, 1.1, 14, -5, 1.35);       // I/O controller
    p.box(black, 6.5, 6.5, 0.9, -28.5, -13, 1.25); // power management
    p.box(silver, 12, 9.5, 1.9, -33, 14, 1.75);    // radio
    p.box(silver, 8.9, 7.3, 3.2, -31.3, -25.4, 2.4); // USB-C power in
    for (const x of [-16.7, -3.3]) p.box(silver, 6.6, 7.4, 3, x, -25.3, 2.3); // micro HDMI
    for (const x of [3.8, 9]) p.box(dark, 2.8, 13.4, 5, x, -20.5, 3.3).box(latch, 3.3, 13.8, 0.9, x, -20.5, 5.4); // camera and display
    p.box(dark, 3.4, 11, 2.3, -40.3, 5, 1.95);     // PCIe
    p.box(silver, 3.4, 3.6, 1.8, -40.6, -15, 1.7); // power button
    p.box(white, 4.6, 3.4, 3.4, 22, 20.2, 2.5);    // fan
    p.box(white, 3.2, 2.6, 2.6, -10, -24.6, 2.1);  // UART
    p.box(white, 3, 3.6, 3, 16.5, -24.5, 2.3);     // clock battery
    p.box(silver, 12, 11.5, 1.4, -38, -3.5, -1.5).box(black, 3.4, 11, 0.8, -44.2, -3.5, -1.5); // microSD
    stand(p, [[-39, -24.5], [-39, 24.5], [19, -24.5], [19, 24.5]]);
    return p;
  };

  /* ---- ESP32-S3-DevKitC-1 (62.7 x 25.4 mm) plugged into two socket strips on a carrier.
     The dev board has no mounting holes; the carrier has, and it carries the bus pins. ---- */
  const perfEdge = mat(["computers"], { color: 0xa98548, roughness: 0.7 }, 0.5);
  const perfFace = mat(["computers"], {
    roughness: 0.7,
    map: art(63, 37, (c) => {
      fill(c, "#c7a362", 0, 0, 63, 37);
      for (let i = 0; i < 24; i++) for (let j = 0; j < 14; j++) pad(c, -29.21 + i * 2.54, -16.9 + j * 2.54, 0.82, "#dcd6c6");
      write(c, "3V3 SDA SCL GND", 10.6, CARRIER.busY, 0.95, "#5a4320", HALF);
    }),
  }, 0.35);
  const devEdge = mat(["computers"], { color: 0x101215, roughness: 0.5 }, 0.6);
  const devFace = mat(["computers"], {
    roughness: 0.5,
    map: art(62.7, 25.4, (c) => {
      fill(c, "#15181c", 0, 0, 62.7, 25.4);
      tracks(c, 62.7, 25.4, 40, "#23282e", 5);
      for (let i = 0; i < 22; i++) for (const y of [-11.43, 11.43]) { pad(c, -26.67 + i * 2.54, y, 0.8, "#c9ccd0"); fill(c, "#e8ebee", -26.67 + i * 2.54, y * 0.82, 0.35, 1.3); }
      write(c, "ESP32-S3-DevKitC-1", -6, 5.2, 1.5);
      write(c, "BOOT", -21.5, 6.3, 0.9); write(c, "RST", -21.5, -6.3, 0.9);
      write(c, "UART", -27, 4.4, 0.85, "#e8ebee", HALF); write(c, "USB", -27, -4.4, 0.85, "#e8ebee", HALF);
    }),
  }, 0.4);
  const esp = () => {
    const p = new Part(), y0 = CARRIER.boardY, top = CARRIER.boardZ;
    p.box(perfEdge, 63, 37, 1.6).face(perfFace, 63, 37, 0, 0, 0.82);
    for (const sy of [-1, 1]) {
      p.box(black, 55.88, 2.54, 8.5, 0, y0 + sy * 11.43, 5.05);  // socket strip soldered to the carrier
      p.box(black, 55.88, 2.54, 2.5, 0, y0 + sy * 11.43, 10.55); // the dev board's own pin strip, pushed home
    }
    p.box(devEdge, 62.7, 25.4, 1.6, 0, y0, top - 0.8).face(devFace, 62.7, 25.4, 0, y0, top + 0.02);
    // the module: a shielded can, with the antenna printed on the bare end past it
    p.box(black, 25.5, 18, 0.8, 18.6, y0, top + 0.4).box(silver, 17.6, 15.6, 2.3, 15.4, y0, top + 1.95);
    for (let i = 0; i < 5; i++) p.box(gold, 0.45, i % 2 ? 9 : 13, 0.06, 25.7 + i * 1.15, y0 + (i % 2 ? 2 : 0), top + 0.83);
    for (const y of [y0 - 6.5, y0 + 6.5]) p.box(silver, 5.6, 7.6, 2.7, -29.1, y, top + 1.35); // the two Micro-USB sockets
    for (const y of [y0 - 9.3, y0 + 9.3]) p.box(silver, 3.4, 3, 1.6, -21.5, y, top + 0.8).cyl(black, 0.8, 0.5, "z", -21.5, y, top + 1.8, 8);
    p.box(black, 4, 4, 0.8, -14.5, y0, top + 0.4).box(black, 3.6, 6.4, 1.5, -7, y0 - 3.2, top + 0.75).box(white, 2, 2, 0.8, -2.5, y0 + 7.6, top + 0.4);
    // the bus pins: four across, five along
    p.box(black, 12.7, 10.16, 2.5, CARRIER.busX(2), CARRIER.busY, 2.05);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) p.box(gold, 0.64, 0.64, 6, CARRIER.busX(i), CARRIER.busY - 3.81 + j * 2.54, 6.3);
    stand(p, [[-28.5, -15.5], [28.5, -15.5], [-28.5, 15.5], [28.5, 15.5]]);
    return p;
  };

  /* ---- power ---- */
  const packCase = mat(["power"], { color: 0x0e0f11, roughness: 0.4 }, 0.3);
  const packLabel = mat(["power"], {
    roughness: 0.6,
    map: art(96, 36, (c) => {
      fill(c, "#eceff2", 0, 0, 96, 36);
      fill(c, "#c0392b", 0, 15.5, 96, 5);
      write(c, "7.4 V  5300 mAh", 0, 3.5, 8.6, "#14171a", 0, 700);
      write(c, "2S LiPo  ·  hard case  ·  60C", 0, -8.5, 3.6, "#14171a");
    }),
  }, 0.4);
  const strap = plain({ color: 0x3b3f45, roughness: 0.9 });
  const battery = (it: Item) => {
    const [L, W, T] = it.size, p = new Part();
    p.box(packCase, L, W, T);
    p.face(packLabel, 96, 36, -4, 0, T / 2 + 0.06);
    for (const x of [-46, 38]) p.box(strap, 16, W + 1.6, T + 1.6, x, 0, 0.2); // hook-and-loop straps round the pack
    p.box(black, 2.6, 15, 8, L / 2 + 1.3, 3, 0); // where the leads leave the case
    return p;
  };
  const xtYellow = mat(["power"], { color: 0xe9b824, roughness: 0.5 }, 0.5);
  const shrinkRed = plain({ color: 0xb8322b, roughness: 0.7 }), shrinkBlack = plain({ color: 0x1b1c1f, roughness: 0.7 });
  const xt60 = () => {
    const p = new Part();
    for (const sx of [-1, 1]) {
      p.box(xtYellow, 18, 15.8, 8, sx * 9.3, 0, 0);
      p.cyl(shrinkBlack, 2.7, 4.6, "x", sx * 20.4, 2.6, 0, 10).cyl(shrinkRed, 2.7, 4.6, "x", sx * 20.4, -2.6, 0, 10);
    }
    return p.box(black, 0.7, 15, 7.2, 0, 0, 0);
  };
  const fuseBody = mat(["power"], { color: 0x1a1c20, roughness: 0.5 }, 0.5);
  const fuseGreen = plain({ color: 0x38b36a, roughness: 0.4 });
  const fuse = () => new Part() // a blade fuse in a rubber holder, in line with the red wire
    .box(fuseBody, 17, 9, 9.6, 0, 0, 0.6)
    .cyl(fuseBody, 3.3, 7, "x", -11.5, 0, 0, 12).cyl(fuseBody, 3.3, 7, "x", 11.5, 0, 0, 12)
    .cyl(fuseBody, 2.5, 4, "x", -16, 0, 0, 12).cyl(fuseBody, 2.5, 4, "x", 16, 0, 0, 12)
    .box(fuseGreen, 10, 4.4, 2.4, 0, 0, 6.2);
  const swRed = mat(["power"], { color: 0xc0392b, roughness: 0.4 });
  const swYellow = plain({ color: 0xe6c23a, roughness: 0.55 });
  const powerSwitch = () => {
    const p = new Part().box(dark, 20, 20, 9, 0, 0, 4.5);
    for (const [x, y] of [[0, -8.2], [-8.2, 0], [-8.2, 5], [-8.2, -5]]) p.cyl(silver, 1.4, 0.8, "z", x, y, 9.2, 8);
    return p.cyl(swYellow, 10.4, 1.2, "z", 0, 0, 9.6, 28).cyl(silver, 6, 3.2, "z", 0, 0, 11.6, 24).cyl(swRed, 9, 5, "z", 0, 0, 15.5, 28);
  };
  // the 6 V regulators: finned metal cases, 43.1 x 32.3 x 12.5 mm
  const regCase = mat(["power"], { color: 0x1d2025, roughness: 0.4, metalness: 0.6 }, 0.5);
  const regLabel = mat(["power"], {
    roughness: 0.6,
    map: art(14, 24, (c) => {
      fill(c, "#101215", 0, 0, 14, 24);
      fill(c, "#c0392b", 0, 10.6, 14, 2.8);
      write(c, "UBEC 10A", 1.9, -1.4, 2.6, "#f2f3f1", -HALF, 700);
      write(c, "6.0 V", -2.7, -1.4, 2, "#e6c23a", -HALF, 700);
    }),
  }, 0.4);
  const reg = (it: Item) => {
    const [L, W] = it.size, p = new Part();
    p.box(regCase, L, W, 8.5, 0, 0, -2);
    for (let i = 0; i < 9; i++) p.box(regCase, L - 21, 1.3, 4, -8, -W / 2 + 2.8 + (i * (W - 5.6)) / 8, 4.25);
    p.box(regCase, 15.5, W - 3, 4, 12.2, 0, 4.25).face(regLabel, 14, 24, 12.2, 0, 6.28);
    for (const sx of [-1, 1]) p.box(black, 1.6, 11, 5, sx * (L / 2 + 0.8), 0, 0);
    if (it.id === "regB") for (const x of [-17, 17]) for (const y of [-12, 12]) p.cyl(nylon, 2, 3, "z", x, y, -7.75, 10); // spacers down to the one under it
    return p;
  };
  // the Pi's 5 V regulator: a 25.4 mm square board
  const buckEdge = mat(["power"], { color: 0x14532f, roughness: 0.5 }, 0.5);
  const buckFace = mat(["power"], {
    roughness: 0.5,
    map: art(25.4, 25.4, (c) => {
      fill(c, "#1a6b3c", 0, 0, 25.4, 25.4);
      tracks(c, 25.4, 25.4, 18, "#278a4f", 23);
      for (const x of [-11.4, 11.4]) for (let i = 0; i < 5; i++) pad(c, x, -5.08 + i * 2.54, 0.85);
      for (const [x, y] of [[-10.2, 10.2], [10.2, -10.2], [-10.2, -10.2]]) { dot(c, "#e9edf2", x, y, 1.9); dot(c, "#101114", x, y, 1.1); }
      write(c, "5V 5.5A", 3, 10.6, 1.5);
      write(c, "VIN", -8.2, 7.4, 1.1); write(c, "VOUT", 7.6, 7.4, 1.1);
    }),
  }, 0.4);
  const coil = plain({ color: 0x5b6066, roughness: 0.7 });
  const capTan = plain({ color: 0xb08a5a, roughness: 0.6 });
  const buck = () => {
    const p = new Part().box(buckEdge, 25.4, 25.4, 1.6).face(buckFace, 25.4, 25.4, 0, 0, 0.82);
    p.box(coil, 10.5, 10.5, 5, 1.2, -0.5, 3.3).box(black, 5, 6, 1.4, -6.2, -4.5, 1.5);
    for (const [x, y] of [[-6.5, 3.5], [8.8, -7.5], [4.2, -8.3]]) p.box(capTan, 3.2, 2.6, 2.3, x, y, 1.95);
    stand(p, [[-10.2, 10.2], [10.2, -10.2], [-10.2, -10.2]]);
    return p;
  };

  /* ---- senses ---- */
  const camBoard = mat(["senses"], { color: 0x1c7a4a, roughness: 0.5 });
  const lens = mat(["senses"], { color: 0x0c0f13, roughness: 0.25, metalness: 0.4 });
  const glass = mat(["senses"], { color: 0x12314a, roughness: 0.05, metalness: 0.9 });
  const micBody = mat(["senses"], { color: 0x1a1c20, roughness: 0.5 });
  const mesh = plain({ color: 0x9aa1a8, roughness: 0.45, metalness: 0.8 });
  const camera = () => new Part()
    .box(camBoard, 25, 24, 1)
    .box(black, 8.6, 8.6, 5.2, 0, 2.5, 3.1).cyl(lens, 3.7, 2.8, "z", 0, 2.5, 7.1, 24).cyl(glass, 2.4, 0.3, "z", 0, 2.5, 8.6, 24)
    .box(dark, 17, 5, 2.6, 0, -9.3, -1.8).box(gold, 3, 1.4, 0.2, 9, 9.5, 0.6);
  const mic = () => new Part().cyl(micBody, 4.4, 16, "x", -1, 0, 0, 18).cyl(mesh, 4.5, 5, "x", 9.5, 0, 0, 18).cyl(micBody, 2.2, 4, "x", -11, 0, 0, 12);

  const BUILD: Record<ItemKind, (it: Item) => Part> = { pca, pi, esp, battery, plug: xt60, fuse, switch: powerSwitch, reg, buck, camera, mic };
  for (const it of ITEMS) {
    fit(`item:${it.id}`);
    BUILD[it.kind](it).into(kit, vec(it.pos), basis(vec(it.out), vec(it.x)));
  }

  /* ---- a servo at every joint ----
     Its own frame: the output shaft is +z through the origin, which is the top of the case;
     the case hangs below it and runs along +x. The lead leaves low on the far end. */
  const servoCase = mat(["servos"], { color: 0x16181b, roughness: 0.55 }, 0.7);
  const servoMid = { std: mat(["servos"], { color: 0x8d949c, roughness: 0.35, metalness: 0.8 }, 0.6), micro: mat(["servos"], { color: 0x22262c, roughness: 0.5 }) };
  const servoArt = (name: string, power: string) => mat(["servos"], {
    roughness: 0.55,
    map: art(30, 10, (c) => {
      fill(c, "#15171a", 0, 0, 30, 10);
      fill(c, accentCss, -12.6, 0, 4.8, 10);
      write(c, "JX", -12.6, 0, 3.4, "#0d0f12", 0, 800);
      write(c, name, 2.6, 1.9, 3.5, "#f2f3f1", 0, 700);
      write(c, power, 2.6, -2.7, 2.5, "#e6c23a");
    }),
  }, 0.45);
  const servoLabel = { std: servoArt("PDI-6221MG", "20 kg · digital"), micro: servoArt("PDI-1109MG", "2.5 kg · digital") };
  const horn = plain({ color: 0xbfc5cb, roughness: 0.35, metalness: 0.9 });
  const servo = (cls: ServoClass) => {
    const [L, W, H] = SERVO[cls].body, cx = L * 0.23, p = new Part();
    p.box(servoCase, L, W, H * 0.34, cx, 0, -H * 0.17);
    p.box(servoMid[cls], L, W * 0.985, H * 0.36, cx, 0, -H * 0.52);
    p.box(servoCase, L, W, H * 0.3, cx, 0, -H * 0.85);
    p.box(servoCase, L * 1.33, W, H * 0.065, cx, 0, -H * 0.27); // mounting tabs
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) p.cyl(black, W * 0.085, H * 0.07, "z", cx + sx * L * 0.6, sy * W * 0.25, -H * 0.27, 8);
    p.sides(servoLabel[cls], L * 0.84, H * 0.3, cx, W * 0.985 / 2 + 0.06, -H * 0.52);
    p.cyl(servoCase, W * 0.45, H * 0.07, "z", 0, 0, H * 0.035, 20);
    p.cyl(gold, W * 0.15, H * 0.12, "z", 0, 0, H * 0.12, 14);
    p.cyl(horn, W * 0.52, H * 0.05, "z", 0, 0, H * 0.195, 22).cyl(black, W * 0.11, H * 0.02, "z", 0, 0, H * 0.225, 10);
    p.box(black, 2.4, W * 0.34, H * 0.11, cx + L / 2 + 0.8, 0, -H * 0.86); // strain relief where the lead leaves
    return p;
  };
  for (const s of SERVOS) {
    fit(`servo:${s.id}`);
    servo(s.cls).into(kit, vec(s.pos), basis(vec(s.shaft), vec(s.body)));
  }

  /* ---- cables ---- */
  const wire = (ids: GroupId[], color: number) => mat(ids, { color, roughness: 0.6 }, 0.6); // lit gently, so each strand keeps its colour
  const leadWires = [0x5b3a24, 0xc0392b, 0xe8872a].map((c) => wire(["wiring", "servos"], c));                 // ground, 6 V, signal
  const busWires = [0xc0392b, 0x2a6fd0, 0xe6c23a, 0x1b1c1f].map((c) => wire(["wiring", "drivers", "computers"], c)); // 3.3 V, SDA, SCL, ground
  const pairWires = [0x1b1c1f, 0xc0392b].map((c) => wire(["wiring", "power"], c));
  const usbCable = wire(["wiring", "computers"], 0x30343a), micCable = wire(["wiring", "senses"], 0x41454b);
  const thinWires = [0x1b1c1f, 0x2a6fd0, 0xc0392b].map((color) => plain({ color, roughness: 0.6 }));
  const ribbonMat = mat(["wiring", "senses"], {
    roughness: 0.6,
    side: THREE.DoubleSide,
    map: (() => {
      const t = boardTexture(96, 8, (c) => {
        c.fillStyle = "#c9812c"; c.fillRect(0, 0, 96, 8);
        c.fillStyle = "#e3a758"; for (let i = 0; i < 11; i++) c.fillRect(8 + i * 7.6, 0, 3.4, 8);
      });
      t.wrapT = THREE.RepeatWrapping;
      return t;
    })(),
  }, 0.5);
  const strands = (path: Path, mats: THREE.Material[], r: number, sep: number) =>
    mats.forEach((m, j) => kit.add(m, conductor(path, (j - (mats.length - 1) / 2) * sep * U, r * U)));
  /* the plug on the end of a cable: it starts where the cable stops and runs on the way the
     cable was going, `row` being the way its wide side lies */
  const plug = (kind: PlugKind, at: THREE.Vector3, going: THREE.Vector3, row: V3) => {
    const p = new Part();
    if (kind === "usbA") p.box(dark, 16, 8, 20, 0, 0, 10).box(silver, 12, 4.5, 12, 0, 0, 26);
    // right-angle plugs: the cable comes in from the side and the metal end turns toward `row`
    else if (kind === "microUsb") p.box(dark, 9, 7, 11, 0, 0, 5.5).box(silver, 6, 1.9, 6.9, 7.5, 0, 5.5);
    else if (kind === "usbC") p.box(dark, 8, 6.5, 12, 0, 0, 6).box(silver, 6.5, 2.6, 8.3, 7.2, 0, 6);
    else p.box(black, +kind.slice(6) * 2.54, 2.5, 14, 0, 0, 7); // a row of crimp housings on header pins
    p.into(kit, at, basis(going, square(vec(row), going)));
  };
  const lengths = new THREE.Group();
  const leaders: THREE.Vector3[] = [];
  for (const w of WIRES) {
    fit(`wire:${w.id}`);
    const path = trace(routed(w.pts, w.off), w.a?.row, w.b?.row), last = path.C.length - 1;
    if (w.draw === "flat") kit.add(ribbonMat, ribbon(path, 11.5 * U));
    else if (w.draw === "lead") strands(path, leadWires, 0.55, 1.25);
    else if (w.draw === "bus") strands(path, busWires, 0.55, 1.25);
    else if (w.draw === "pair") strands(path, pairWires, w.gauge ?? 1, w.sep ?? (w.gauge ?? 1) * 2);
    else strands(path, [w.id === "mic" ? micCable : usbCable], w.gauge ?? 1.5, 0);
    if (w.a?.plug) plug(w.a.plug, path.C[0], path.T[0].clone().negate(), w.a.row);
    if (w.b?.plug) plug(w.b.plug, path.C[last], path.T[last], w.b.row);
    const place = TAGS[w.id];
    if (!w.label || !place) continue;
    // the tag stands clear of the body with a thin line back to the cable it measures
    const from = path.C[Math.round(place[0] * last)];
    const t = tag(`${cutMm(w)} mm`, font, w.kind === "power" ? "#c0392b" : accentCss);
    t.position.copy(vec(B(place[1], place[2], -70)));
    leaders.push(from, t.position.clone());
    lengths.add(t);
  }
  // the battery's balance lead, tucked on top of the pack
  {
    const pack = ITEMS.find((i) => i.id === "battery")!;
    fit("item:battery");
    const on = (x: number, y: number, z: number) => vec(onItem(pack, x, y, z));
    strands(trace([on(69, -6, 2), on(75, -10, 7), on(70, -14, 13), on(57, -14, 14)]), thinWires, 0.45, 1);
    new Part().box(white, 7, 6, 4.4).into(kit, on(53.5, -14, 14.6), basis(vec(pack.out), vec(pack.x)));
  }
  // cable ties, each with its head to one side
  fit("ties");
  for (const tie of TIES) {
    const along = vec(tie.along), q = basis(OUT, new THREE.Vector3().crossVectors(along, OUT));
    new Part().box(black, tie.w + 1.4, 2.6, tie.h + 1.2).box(black, 3.6, 3.6, 2.6, tie.w / 2 + 1.6, 0, tie.h / 2 - 0.4).into(kit, vec(tie.at), q);
  }
  const fitted: { n: number; o: THREE.Group }[] = [];
  kits.forEach((k, n) => {
    const o = k.build();
    group.add(o);
    fitted.push({ n, o });
  });
  // the parts fitted in the step being shown wear a lit copy of their material
  const hot = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const heat = (m: THREE.MeshStandardMaterial) => {
    let h = hot.get(m);
    if (!h) {
      h = m.clone();
      h.emissive = new THREE.Color(accent);
      h.userData.gain = (m.userData.gain as number | undefined) ?? 0.5;
      hot.set(m, h);
    }
    return h;
  };
  let arriving: THREE.Group | null = null;
  const leader = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(leaders), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthTest: false }));
  leader.renderOrder = 11;
  lengths.add(leader);

  /* ---- size lines ---- */
  const sizes = new THREE.Group();
  const linePts: THREE.Vector3[] = [];
  for (const s of SIZES) {
    const a = vec(s.a), b = vec(s.b), dir = new THREE.Vector3().subVectors(b, a).normalize();
    const tick = (Math.abs(dir.y) > 0.7 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).multiplyScalar(0.012);
    linePts.push(a, b);
    for (const p of [a, b]) linePts.push(p.clone().sub(tick), p.clone().add(tick));
    const t = tag(`${s.mm} mm`, font, accentCss, 0.05);
    t.position.lerpVectors(a, b, 0.5);
    // beside an upright line, on the side away from the body; above a level one
    if (Math.abs(dir.y) > 0.7) t.position.x += Math.sign(a.x || 1) * (t.scale.x / 2 + 0.016); else t.position.y += t.scale.y / 2 + 0.014;
    sizes.add(t);
  }
  const rule = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linePts), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false }));
  rule.renderOrder = 11;
  sizes.add(rule);
  sizes.visible = lengths.visible = false;
  group.add(sizes, lengths);

  /* ---- where each list entry's pin sits ---- */
  const pin = (pos: V3, normal?: V3) => {
    const o = new THREE.Object3D();
    o.position.set(...pos);
    group.add(o);
    return { o, normal: normal && vec(normal) };
  };
  const anchors: MinE["anchors"] = {
    size: pin([-0.38, 1.3, 0]),
    // each pin stands beside its part, so the part itself stays in view
    computers: pin(B(88, 296, -40), [0, 0, -1]),
    drivers: pin(B(141, 264, -62), [0, 0, -1]),
    power: pin(B(71.5, 189.5, -52), [0, 0, -1]),
    servos: pin([0.103, 1.02, 0.03]),
    senses: pin([0.03, 1.2207, 0.07], [0, 0, 1]),
    wiring: pin(B(-141, 268, -56), [0, 0, -1]),
  };

  group.visible = false;
  scene.add(group);
  return {
    group,
    anchors,
    glow: (id, k) => {
      GROUPS.forEach((g) => lit[g].forEach((m) => { m.emissiveIntensity = 0; }));
      if (id) lit[id]?.forEach((m) => { m.emissiveIntensity = k * (m.userData.gain as number); });
    },
    focus: (id) => { sizes.visible = id === "size"; lengths.visible = id === "wiring"; },
    assemble: (step) => {
      arriving = null;
      for (const { n, o } of fitted) {
        const now = step !== null && n === step;
        o.visible = step === null || n <= step;
        o.position.set(0, 0, 0);
        for (const c of o.children) {
          const mesh = c as THREE.Mesh;
          const base = (mesh.userData.base ??= mesh.material) as THREE.MeshStandardMaterial;
          mesh.material = now ? heat(base) : base;
        }
        if (now) arriving = o;
      }
    },
    arrive: (offset, k, shown = true) => {
      if (arriving) { arriving.position.copy(offset); arriving.visible = shown; }
      hot.forEach((h) => { h.emissiveIntensity = k * (h.userData.gain as number); });
    },
  };
}
