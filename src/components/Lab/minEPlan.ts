/* min-E: the plan for a 64% InMoov, built on Gael Langevin's MinMoov files.

   Pure data, no three.js, so the garage tour (minE.ts) and the build guide page read the
   same numbers. Three kinds of numbers live here, and each one says which it is:
   - "stl":      measured from the STL files in MinMoov.zip and MinMoovHand.zip (inmoov.fr)
   - "model":    the full-size InMoov model on this site, times 0.64. The 64% head files
                 measure 102.6 x 139.7 mm against 103.7 x 140.8 mm from the model, so the
                 two agree to about a millimetre.
   - "estimate": not measured. Cable routes, the standing height (the feet are not fitted yet)
                 and some prices are estimates.

   Frame: metres, y up, the robot faces +z and its left arm is at +x. */

export type V3 = [number, number, number];

export const SCALE = 0.64;
export const WAIST_FULL = 1.017;   // underside of the waist on the full-size model
export const SOLE = 0.115;         // min-E hangs on the stand, soles this far above the floor
export const LEG = 0.579;          // sole to waist
export const UPPER = 0.561;        // waist to crown
export const WAIST = SOLE + LEG;
export const HEIGHT = LEG + UPPER; // 1.14 m standing
/** a point on the full-size robot moved to the same spot on min-E */
export const at = (p: V3): V3 => [p[0] * SCALE, WAIST + (p[1] - WAIST_FULL) * SCALE, p[2] * SCALE];
/** the full-size robot shrunk about its waist: its scale and lift at blend k (0 InMoov, 1 min-E) */
export const bodyPose = (k: number) => {
  const scale = 1 + (SCALE - 1) * k;
  return { scale, y: WAIST_FULL + (WAIST - WAIST_FULL) * k - WAIST_FULL * scale };
};

/** body millimetres to the scene: X the robot's left, Y up from the waist underside, Z forward */
export const B = (X: number, Y: number, Z: number): V3 => [X / 1000, WAIST + Y / 1000, Z / 1000];

/* ---- the real surfaces parts mount on ----
   Measured on this site's InMoov model at 64%, torso part only, so the moving shoulders are
   left out. The neck servo's housing is read off a photo of a built 64% robot: an estimate. */
export const REAL = {
  /** the back of the torso: its face, and its outline from behind as [from Y, to Y, half width] */
  back: { z: -24, bands: [[162, 172, 80], [172, 214, 90], [214, 279, 96], [279, 339, 72], [339, 363, 90], [363, 369, 78], [369, 372, 60]] as [number, number, number][] },
  /** openings in it on the robot's left, [x0, x1, y0, y1]; each has a twin on the right */
  holes: [[54, 78, 222, 240], [48, 60, 282, 296], [30, 42, 338, 354]] as [number, number, number, number][],
  /** an opening low in the middle */
  window: { x: 12, y0: 198, y1: 222 },
  /** the slot in the upper middle where the neck servo sits */
  channel: { x: 12, y0: 282, y1: 336 },
  /** the space that servo's housing takes behind the back (estimate) */
  housing: { x: 18, y0: 280, y1: 340, z: -45 },
  /** the base of the neck, standing proud at the top */
  bump: { x: 18, y0: 363, z: -35 },
  /** the back of the stomach frame under the torso */
  stomach: { z: -33, x: 30, y0: 102, y1: 156 },
  /** the back of the bicep cover */
  bicep: { z: -41, x0: 112, x1: 171, y0: 190, y1: 250 },
  /** inside of the forearm at its widest and at the wrist (outer size less 3 mm walls) */
  forearm: { wide: [65, 53] as [number, number], wrist: [41, 26] as [number, number] },
};

/* ---- sizes ---- */
export type Size = { id: string; label: string; mm: number; from: "stl" | "model" | "estimate"; a: V3; b: V3 };
const TOP = WAIST + UPPER;
export const SIZES: Size[] = [
  { id: "height", label: "Standing height", mm: 1140, from: "estimate", a: [-0.38, SOLE, 0], b: [-0.38, TOP, 0] },
  { id: "upper", label: "Waist to crown", mm: 561, from: "model", a: [0.42, WAIST, 0], b: [0.42, TOP, 0] },
  { id: "shoulders", label: "Across the arms", mm: 342, from: "model", a: [-0.171, 1.05, 0.085], b: [0.171, 1.05, 0.085] },
  { id: "back", label: "Back, at its widest", mm: 192, from: "model", a: B(-96, 150, -70), b: B(96, 150, -70) },
  { id: "backH", label: "Back, height", mm: 210, from: "model", a: B(-112, 162, -50), b: B(-112, 372, -50) },
  { id: "upperArm", label: "Shoulder to elbow", mm: 143, from: "model", a: [0.2, 0.9775, 0], b: [0.2, 0.8345, 0] },
  { id: "forearm", label: "Elbow to wrist", mm: 185, from: "model", a: [0.2, 0.8345, 0], b: [0.2, 0.65, 0] },
  { id: "hand", label: "Wrist to fingertip", mm: 141, from: "model", a: [0.2, 0.65, 0], b: [0.2, 0.509, 0] },
  { id: "head", label: "Head, front to back", mm: 140, from: "stl", a: [0.075, 1.262, -0.058], b: [0.075, 1.262, 0.082] },
];
/** sizes with no line in the 3D view */
export const MORE_SIZES: [string, string, Size["from"]][] = [
  ["Head, ear to ear", "103 mm", "stl"],
  ["Back, between the shoulders", "144 mm", "model"],
  ["Forearm, outside at its widest", "71 × 59 mm", "model"],
  ["Forearm, outside at the wrist", "43 × 31 mm", "model"],
  ["Torso frame, front to back", "49 mm", "model"],
  ["Largest official 64% part", "93 × 69 mm", "stl"],
];

/* ---- servos ----
   Gael's README: an HS805BB becomes an HK15298B, and an HK15298B becomes a JX-1109MG. The
   HK15298B is discontinued; the JX PDI-6221MG has the same 40 x 20 mm body. */
export const SERVO = {
  std: { model: "JX PDI-6221MG", body: [40.5, 20.2, 38] as V3, lead: 265 },
  micro: { model: "JX PDI-1109MG", body: [23.2, 12, 24.8] as V3, lead: 180 },
};
export type ServoClass = keyof typeof SERVO;
export type BoardId = "pcaL" | "pcaR" | "pcaTop" | "pcaLow";
export type Servo = {
  id: string; label: string; cls: ServoClass; board: BoardId;
  /** the top of the case at the output shaft, the way the shaft points, and the way the case runs */
  pos: V3; shaft: V3; body: V3;
  /** moving joints the lead crosses on its way to the board */
  joints: number; via: V3[];
};
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** where the lead leaves a servo's case */
export const servoTail = (s: Servo): V3 => {
  const [L, , H] = SERVO[s.cls].body;
  return add(add(s.pos, unit(s.body), (L * 0.73) / 1000), unit(s.shaft), (-H * 0.86) / 1000);
};

/* Where the servo leads run. Every point lies on a measured surface or just off it. */
/** down the back of the neck, over its base, and down the neck servo's housing */
const NECK = [B(0, 445, -34), B(0, 385, -31), B(-3, 372, -39), B(-6, 352, -41), B(-6, 338, -48), B(-6, 290, -50)];
/** out of the opening at the top of the back on the robot's left, then down the housing */
const LEFT = [B(22, 353, -35), B(5, 346, -46), B(4, 338, -48), B(4, 290, -50)];
/** the same on the right, where the opening is just above the regulators */
const RIGHT = [B(-21, 345, -40), B(-15, 337, -48), B(-15, 290, -50)];
/** behind the elbow, into the upper arm, and up to the lower end of the arm's board */
const arm = (sx: number): V3[] => [B(sx * 139, 126, -40), B(sx * 141, 150, -44), B(sx > 0 ? 132.3 : -149.7, 184, -52)];

/* forearm: the two hand servos lie side by side across its widest part */
const FORE = { y: 104.5, cx: 140, cz: -22, u: [0.731, 0.682] as [number, number] };
const hand = (sx: number, k: number): V3 => B(sx * (FORE.cx + FORE.u[0] * 10.6 * k - FORE.u[1] * 19), FORE.y, FORE.cz + FORE.u[1] * 10.6 * k + FORE.u[0] * 19);

export const SERVOS: Servo[] = [
  { id: "head_pan", label: "Head turn", cls: "std", board: "pcaTop", pos: B(0, 464, -20), shaft: [0, 1, 0], body: [0, 0, 1], joints: 0, via: [B(0, 424, -30), ...NECK.slice(1)] },
  // the nod servo stands in the slot in the back, its lead coming out under the housing
  { id: "head_tilt", label: "Head nod", cls: "std", board: "pcaTop", pos: B(0, 332, 10), shaft: [0, 0, 1], body: [0, -1, 0], joints: 0, via: [B(-3, 290, -27), B(-7, 281, -42)] },
  { id: "head_roll_l", label: "Neck tilt, left", cls: "micro", board: "pcaTop", pos: B(25.6, 430.7, -23), shaft: [0, 0, -1], body: [0, -1, 0], joints: 1, via: NECK.slice(1) },
  { id: "head_roll_r", label: "Neck tilt, right", cls: "micro", board: "pcaTop", pos: B(-25.6, 430.7, -23), shaft: [0, 0, -1], body: [0, -1, 0], joints: 1, via: NECK.slice(1) },
  { id: "jaw", label: "Jaw", cls: "micro", board: "pcaTop", pos: B(-13.4, 501, -3), shaft: [-1, 0, 0], body: [0, 0, -1], joints: 3, via: [B(-6, 472, -30), ...NECK] },
  { id: "eyes_tilt", label: "Eyes up and down", cls: "micro", board: "pcaTop", pos: B(8.6, 502.4, 32), shaft: [1, 0, 0], body: [0, 0, -1], joints: 3, via: [B(6, 474, -28), ...NECK] },
  { id: "eyes_pan", label: "Eyes side to side", cls: "micro", board: "pcaTop", pos: B(0, 485.8, 32), shaft: [0, 1, 0], body: [0, 0, -1], joints: 3, via: [B(0, 470, -28), ...NECK] },
  // the two lean servos stand in the windows of the stomach frame, their ends flush with its back
  { id: "waist_roll_l", label: "Stomach lean, left", cls: "std", board: "pcaLow", pos: B(36, 142, -22), shaft: [0, 1, 0], body: [0, 0, 1], joints: 0, via: [B(36, 110, -28), B(30, 118, -47)] },
  { id: "waist_roll_r", label: "Stomach lean, right", cls: "std", board: "pcaLow", pos: B(-36, 142, -22), shaft: [0, 1, 0], body: [0, 0, 1], joints: 0, via: [B(-36, 110, -28), B(-24, 116, -48), B(4, 120, -52)] },
  // the two turn servos lie end to end in the block under it
  { id: "waist_pan_l", label: "Stomach turn, left", cls: "std", board: "pcaLow", pos: B(14, 88, -19), shaft: [0, 0, 1], body: [1, 0, 0], joints: 1, via: [B(46, 100, -54), B(34, 120, -51)] },
  { id: "waist_pan_r", label: "Stomach turn, right", cls: "std", board: "pcaLow", pos: B(-14, 88, -19), shaft: [0, 0, 1], body: [-1, 0, 0], joints: 1, via: [B(-46, 100, -54), B(-30, 117, -52), B(2, 122, -55)] },
];
for (const [s, sx, name] of [["l", 1, "left"], ["r", -1, "right"]] as const) {
  const board: BoardId = sx > 0 ? "pcaL" : "pcaR", run = sx > 0 ? LEFT : RIGHT, a = arm(sx);
  SERVOS.push(
    // its lead leaves through the opening at the top of the back
    { id: `${s}_shoulder_out`, label: `Shoulder out, ${name}`, cls: "std", board: "pcaTop", pos: B(sx * 86, 347.5, 14), shaft: [0, 0, 1], body: [-sx, 0, 0], joints: 0, via: [B(sx * 44, 349, -20), B(sx * 37, 348.5, -23), B(sx * 32, 350, -31), ...run] },
    sx > 0
      ? { id: "l_shoulder_lift", label: "Shoulder lift, left", cls: "std", board: "pcaTop", pos: B(101, 322, 0), shaft: [1, 0, 0], body: [0, -1, 0], joints: 1, via: [B(60, 318, -8), B(41, 344, -18), B(36, 349.5, -28), ...run] }
      // on the right the lead takes the lower opening and the lane under the regulators
      : { id: "r_shoulder_lift", label: "Shoulder lift, right", cls: "std", board: "pcaTop", pos: B(-101, 322, 0), shaft: [-1, 0, 0], body: [0, -1, 0], joints: 1, via: [B(-60, 291, -10), B(-54, 290, -27), B(-46, 294.5, -34), B(-28, 295.5, -38), B(-19, 290.5, -47)] },
    { id: `${s}_arm_roll`, label: `Upper arm twist, ${name}`, cls: "std", board: "pcaTop", pos: B(sx * 141.4, 285, 0), shaft: [0, -1, 0], body: [0, 0, -1], joints: 2, via: [B(sx * 124, 326, -40), B(sx * 103, 338, -40), B(sx * 88, 344, -33), ...(sx > 0 ? [B(60, 352.5, -31)] : [B(-62, 343.5, -30), B(-40, 346.5, -30)]), ...run] },
    { id: `${s}_elbow`, label: `Elbow, ${name}`, cls: "std", board, pos: B(sx * 125, 196, -4), shaft: [-sx, 0, 0], body: [0, 1, 0], joints: 0, via: [B(sx * 150, 186, -30), B(sx > 0 ? 138 : -150, 183, -49)] },
    { id: `${s}_hand_a`, label: `Hand tendons A, ${name}`, cls: "std", board, pos: hand(sx, 1), shaft: [-sx * FORE.u[1], 0, FORE.u[0]], body: [0, -1, 0], joints: 1, via: a },
    { id: `${s}_hand_b`, label: `Hand tendons B, ${name}`, cls: "std", board, pos: hand(sx, -1), shaft: [-sx * FORE.u[1], 0, FORE.u[0]], body: [0, -1, 0], joints: 1, via: a },
    { id: `${s}_wrist`, label: `Wrist turn, ${name}`, cls: "micro", board, pos: B(sx * 135, -28, -26), shaft: [0, -1, 0], body: [sx * FORE.u[0], 0, FORE.u[1]], joints: 1, via: [B(sx * 150, 40, -46), ...a] },
  );
}

/* ---- boards and everything else that is not a servo ---- */
export const GROUPS = ["size", "computers", "drivers", "power", "servos", "senses", "wiring"] as const;
export type GroupId = (typeof GROUPS)[number];
export type ItemKind = "pca" | "pi" | "esp" | "reg" | "buck" | "fuse" | "battery" | "switch" | "plug" | "camera" | "mic";
export type Item = {
  id: string; kind: ItemKind; group: GroupId; name: string;
  /** mm along the part's own long side, across it, and thick */
  size: V3; pos: V3;
  /** the way its top face looks, and the way its long side runs */
  out: V3; x: V3;
  /** what it is fixed to */
  on: "back" | "stomach" | "arm" | "head" | "chest";
  /** how it lies, for the page */
  lies?: string;
};
const BACK: V3 = [0, 0, -1];
const FACE = REAL.back.z;
const PCB = FACE - 4.8; // the middle of a board that stands on 4 mm spacers
export const ITEMS: Item[] = [
  // upright between the neck servo and the left shoulder, USB sockets upward
  { id: "pi", kind: "pi", group: "computers", name: "Raspberry Pi 5", size: [85, 56, 17], pos: B(46, 264.5, PCB), out: BACK, x: [0, 1, 0], on: "back", lies: "Upright, USB sockets up" },
  // under the neck servo, where the head and shoulder leads come down
  { id: "pcaTop", kind: "pca", group: "drivers", name: "PCA9685, upper torso (0x42)", size: [62.5, 25.4, 12], pos: B(-13.7, 248.5, PCB), out: BACK, x: [0, -1, 0], on: "back", lies: "Upright, servo pins toward the middle" },
  // the dev board has no mounting holes, so it plugs into two socket strips on a carrier that has
  { id: "esp", kind: "esp", group: "computers", name: "ESP32-S3 on a carrier board", size: [63, 37, 17], pos: B(-50.9, 257.5, PCB), out: BACK, x: [0, 1, 0], on: "back", lies: "Upright, USB socket down" },
  // across the lower back under the boards, as on the full-size robot
  { id: "battery", kind: "battery", group: "power", name: "2S LiPo, 5300 mAh", size: [138, 47, 25], pos: B(11, 189.5, FACE - 13.5), out: BACK, x: [-1, 0, 0], on: "back", lies: "Across, leads to the right" },
  { id: "xt60", kind: "plug", group: "power", name: "Battery plug, XT60", size: [45, 16, 8], pos: B(-74, 197.5, FACE - 5), out: BACK, x: [0, 1, 0], on: "back", lies: "Upright" },
  { id: "fuse", kind: "fuse", group: "power", name: "Main fuse, 30 A, in the red wire", size: [36, 10, 10], pos: B(-86.6, 248, FACE - 6), out: BACK, x: [0, 1, 0], on: "back", lies: "Upright" },
  { id: "switch", kind: "switch", group: "power", name: "Main switch and emergency stop", size: [20, 20, 18], pos: B(-67, 356, FACE), out: BACK, x: [-1, 0, 0], on: "back", lies: "Top right, in reach" },
  // the two 6 V regulators are 43 x 32 mm each, so they stack: A on the plate, B on spacers over it
  { id: "regA", kind: "reg", group: "power", name: "6 V regulator A, head and shoulders", size: [43.1, 32.3, 12.5], pos: B(-39.15, 321.55, FACE - 7.25), out: BACK, x: [0, -1, 0], on: "back", lies: "Upright, output down" },
  { id: "regB", kind: "reg", group: "power", name: "6 V regulator B, arms and stomach", size: [43.1, 32.3, 12.5], pos: B(-39.15, 321.55, FACE - 22.75), out: BACK, x: [0, 1, 0], on: "back", lies: "Stacked on A, output up" },
  { id: "reg5", kind: "buck", group: "power", name: "5 V regulator for the Pi", size: [25.4, 25.4, 9.5], pos: B(30.7, 324.7, PCB), out: BACK, x: [0, -1, 0], on: "back", lies: "Above the Pi" },
  // on the stomach frame next to the four servos it drives, servo pins downward
  { id: "pcaLow", kind: "pca", group: "drivers", name: "PCA9685, stomach (0x43)", size: [62.5, 25.4, 12], pos: B(0, 143, REAL.stomach.z - 4.8), out: BACK, x: [-1, 0, 0], on: "stomach" },
  // on the back of each bicep, where the full-size robot has its elbow breakout
  { id: "pcaL", kind: "pca", group: "drivers", name: "PCA9685, left arm (0x40)", size: [62.5, 25.4, 12], pos: B(141, 220, REAL.bicep.z - 4.8), out: BACK, x: [0, 1, 0], on: "arm" },
  { id: "pcaR", kind: "pca", group: "drivers", name: "PCA9685, right arm (0x41)", size: [62.5, 25.4, 12], pos: B(-141, 220, REAL.bicep.z - 4.8), out: BACK, x: [0, 1, 0], on: "arm" },
  { id: "camera", kind: "camera", group: "senses", name: "Camera", size: [25, 24, 11.5], pos: at([0, 1.84, 0.085]), out: [0, 0, 1], x: [1, 0, 0], on: "head" },
  { id: "mic", kind: "mic", group: "senses", name: "USB microphone", size: [22, 9, 9], pos: B(0, 305, 33), out: [0, 0, 1], x: [0, 1, 0], on: "chest" },
];
const item = (id: string) => ITEMS.find((i) => i.id === id)!;
/** a part's own directions: along its long side, across it, and out of its top face */
export const axes = (it: Item) => { const X = unit(it.x), Z = unit(it.out); return { X, Y: cross(Z, X), Z }; };
/** a point on a part: mm along its long side, across it, and out of its top face */
export const onItem = (it: Item, lx: number, ly: number, lz: number): V3 => {
  const { X, Y, Z } = axes(it);
  return add(add(add(it.pos, X, lx / 1000), Y, ly / 1000), Z, lz / 1000);
};
const on = (id: string, lx: number, ly: number, lz: number) => onItem(item(id), lx, ly, lz);
const dir = (id: string, k: "X" | "Y" | "Z", sign = 1): V3 => { const v = axes(item(id))[k]; return [v[0] * sign, v[1] * sign, v[2] * sign]; };
/** how far across and how far up a part reaches when seen from behind, mm */
export const footprint = (it: Item): [number, number] => (Math.abs(it.x[1]) > 0.5 ? [it.size[1], it.size[0]] : [it.size[0], it.size[1]]);

/* the driver board's own layout (Adafruit 815): sixteen 3-pin outputs in four groups along one
   long edge, a 6-pin bus header at each end, the servo power terminal on the other long edge */
export const PCA = {
  channelX: (n: number) => -22.86 + Math.floor(n / 4) * 12.7 + (n % 4) * 2.54,
  rowY: [-11.2, -8.66, -6.12] as const, // ground, V+, signal
  /** the bus header at each end, and the middle of the five pins the bus plug covers */
  busX: 29.2, busY: 1.27,
  terminal: [0, 8.2] as const,
};
/** the carrier under the ESP32: where the dev board sits on it, and the bus pins beside it */
export const CARRIER = {
  /** the dev board's middle, across the carrier; its top face, out from the carrier's middle */
  boardY: 5.3, boardZ: 13.4,
  /** four pins across (3.3 V, SDA, SCL, ground), five along: one row per bus cable and a spare */
  busY: -13.1, busX: (i: number) => -5.08 + i * 2.54,
  /** the dev board's USB socket in use, across the carrier */
  usbY: 11.8,
};
/** a plug's top above the middle of the board its pins stand on */
export const PLUG = 17.3;
const pins = (id: string, lx: number, ly: number): V3[] => [on(id, lx, ly, PLUG + 9), on(id, lx, ly, PLUG)];
/** the top of the plug on a board's n-th servo output */
export const pinOf = (board: BoardId, n: number): V3 => on(board, PCA.channelX(n), PCA.rowY[1], PLUG);
/** the two wires into a board's power terminal come in over its long edge */
const terminal = (id: string): V3[] => [on(id, 0, 17, 4.6), on(id, 0, 12.4, 4.6)];

/* ---- wires ---- */
export type PlugKind = "dupont3" | "dupont4" | "dupont5" | "usbA" | "microUsb" | "usbC";
/** how a wire ends: the plug on it, and the way its row of conductors lies */
export type End = { plug?: PlugKind; row: V3 };
export type Wire = {
  id: string; kind: "servo" | "data" | "power"; from: string; to: string; what: string;
  pts: V3[]; joints: number;
  /** the lead already on the part, mm */
  stock?: number;
  /** show its length in the 3D view */
  label?: boolean;
  /** how it is drawn: a 3-wire servo lead, a 4-wire bus, a red and black pair, a round cable, a flat ribbon */
  draw: "lead" | "bus" | "pair" | "round" | "flat";
  /** conductor radius, and the gap between the two centres of a pair, mm */
  gauge?: number; sep?: number;
  a?: End; b?: End;
  /** its place in a bundle: mm to the side of the route and mm out from it */
  off?: [number, number];
  /** it comes with the part and is not cut */
  own?: boolean;
};
const span = (pts: V3[]) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]), 0);
/** length along the route, mm */
export const routeMm = (w: Wire) => Math.round(span(w.pts) * 1000);
/** length to cut or buy: the route, 15% for bends, and 30 mm of slack for every moving joint it crosses */
export const cutMm = (w: Wire) => Math.ceil((span(w.pts) * 1150 + 30 * w.joints) / 10) * 10;
const EXTENSIONS = [100, 150, 200, 300, 500];
/** 0: the stock lead reaches. Otherwise the shortest standard extension that covers the gap. */
export const extensionMm = (w: Wire) => {
  if (!w.stock) return 0;
  const gap = cutMm(w) - w.stock;
  return gap <= 0 ? 0 : EXTENSIONS.find((e) => e >= gap) ?? gap;
};

/** which output each servo takes: in order, per board */
export const channelOf = (s: Servo) => SERVOS.filter((o) => o.board === s.board).indexOf(s);
const same = (a: V3, b: V3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
export const WIRES: Wire[] = SERVOS.map((s) => {
  const n = channelOf(s);
  // leads that share the last stretch of a route lie side by side, three across, then a second layer
  const group = SERVOS.filter((o) => o.board === s.board && same(o.via[o.via.length - 1], s.via[s.via.length - 1]));
  const i = group.indexOf(s), cols = Math.min(group.length, 3);
  return {
    id: s.id, kind: "servo" as const, from: s.label, to: item(s.board).name, what: "3-wire servo lead",
    pts: [servoTail(s), ...s.via, ...pins(s.board, PCA.channelX(n), PCA.rowY[1])],
    joints: s.joints, stock: SERVO[s.cls].lead, draw: "lead" as const,
    b: { plug: "dupont3" as const, row: dir(s.board, "Y") },
    off: [((i % cols) - (cols - 1) / 2) * 3.7, Math.floor(i / cols) * 1.6] as [number, number],
  };
});

const BUS = "4 wires: 3.3 V, SDA, SCL, ground";
/** a bus cable's plug on the carrier, and the first bend above it */
const bus = (i: number, up: number): V3[] => [on("esp", CARRIER.busX(i), CARRIER.busY, PLUG), on("esp", CARRIER.busX(i) + up * 2, CARRIER.busY, PLUG + 7)];
const busA: End = { plug: "dupont4", row: dir("esp", "Y") };
const busB = (id: string): End => ({ plug: "dupont5", row: dir(id, "Y") });
const power = (id: string): End => ({ row: dir(id, "X") });
/** over each shoulder and down the back of the upper arm to the top of the arm's board */
const shoulder = (sx: number, k: number): V3[] => [B(sx * 88, 345 + k, -33), B(sx * 103, 338 + k, -40), B(sx * 138, 300 + k, -42), B(sx * 141, 262 + k, -50 + k)];
WIRES.push(
  /* ---- the bus: one cable from the carrier to each driver board ---- */
  { id: "i2c_top", kind: "data", from: "ESP32-S3", to: item("pcaTop").name, what: BUS, pts: [...bus(2, 1), B(-66, 280, -40), B(-62, 293, -34), B(-44, 295.5, -33), B(-30, 294, -37), B(-19, 288, -47), ...pins("pcaTop", -PCA.busX, PCA.busY)], joints: 0, label: true, draw: "bus", a: busA, b: busB("pcaTop") },
  { id: "i2c_low", kind: "data", from: "ESP32-S3", to: item("pcaLow").name, what: BUS, pts: [...bus(0, -1), B(-71, 240, -38), B(-73, 224, -33), B(-87.5, 214, -34), B(-87.5, 174, -34), B(-78, 162.5, -35), B(-50, 159.5, -40), B(-36, 152, -52), ...pins("pcaLow", PCA.busX, PCA.busY)], joints: 1, label: true, draw: "bus", a: busA, b: busB("pcaLow") },
  { id: "i2c_pcaR", kind: "data", from: "ESP32-S3", to: item("pcaR").name, what: BUS, pts: [...bus(1, 1), B(-70, 276, -41), B(-70, 290, -36), B(-64.5, 300, -36), B(-64.5, 338, -36), B(-70, 342.5, -33), ...shoulder(-1, 0), ...pins("pcaR", PCA.busX, PCA.busY)], joints: 3, label: true, draw: "bus", a: busA, b: busB("pcaR") },
  { id: "i2c_pcaL", kind: "data", from: "ESP32-S3", to: item("pcaL").name, what: BUS, pts: [...bus(3, 1), B(-69, 280, -43), B(-68, 291, -38), B(-61, 300, -37), B(-61, 338, -37), B(-52, 348, -32), B(-30, 359.5, -29), B(0, 359.5, -28), B(22, 359.5, -29), B(66, 353, -31), ...shoulder(1, 2), ...pins("pcaL", PCA.busX, PCA.busY)], joints: 3, label: true, draw: "bus", a: busA, b: busB("pcaL") },

  /* ---- the Pi's own cables ---- */
  { id: "usb", kind: "data", from: "Raspberry Pi 5", to: "ESP32-S3", what: "USB-A to Micro-USB cable, 0.3 m, right-angle plug at the ESP32", pts: [on("pi", 65, 19, 12.3), on("pi", 76, 19, 12.3), B(56, 346.5, -36), B(33, 343.5, -41), B(20, 343, -41), B(11.5, 337, -48), B(11, 290, -49), B(9, 272, -36), B(8, 224, -31), B(-6, 215.2, -30), B(-27, 215.2, -31), on("esp", -37, 27, 12), on("esp", -37, CARRIER.usbY + 5.7, CARRIER.boardZ + 1.4)], joints: 0, label: true, draw: "round", gauge: 1.75, a: { plug: "usbA", row: dir("pi", "Y") }, b: { plug: "microUsb", row: dir("esp", "X") } },
  { id: "camera", kind: "data", from: "Camera", to: "Raspberry Pi 5", what: "Camera ribbon for the Pi 5, 500 mm", pts: [item("camera").pos, B(0, 512, 10), B(0, 474, -30), B(0, 445, -36), B(2, 385, -33), B(6, 372, -41), B(16, 352, -44), B(25, 338, -46), B(25.5, 318, -46), B(25.5, 292, -47), on("pi", 9, -20.5, 16), on("pi", 9, -20.5, 4)], joints: 3, label: true, draw: "flat", own: true, b: { row: dir("pi", "Y") } },
  { id: "mic", kind: "data", from: "USB microphone", to: "Raspberry Pi 5", what: "The microphone's own USB lead", pts: [item("mic").pos, B(10, 330, 20), B(30, 346, 0), B(37, 350, -22), B(44, 351.5, -34), B(60, 349, -37), on("pi", 77, 19, 5.2), on("pi", 65, 19, 5.2)], joints: 0, draw: "round", gauge: 1.3, own: true, b: { plug: "usbA", row: dir("pi", "Y") } },

  /* ---- power: battery, plug, fuse, switch, regulators, boards ---- */
  { id: "pwr_batt", kind: "power", from: "Battery", to: "Battery plug", what: "The battery's own lead", pts: [on("battery", 69, 4, 0), B(-61, 190, -36), B(-63, 180, -32), B(-67, 171.5, -30), on("xt60", -29, 0, 0), on("xt60", -22.5, 0, 0)], joints: 0, draw: "pair", gauge: 1.7, sep: 5.2, own: true, b: { row: [-1, 0, 0] } },
  { id: "pwr_main", kind: "power", from: "Battery plug", to: "Main switch", what: "2 wires, 12 AWG, with the fuse in the red one", pts: [on("xt60", 22.5, 0, 0), B(-78, 225, -30), B(-84, 231, -30), B(-84, 266, -30), B(-82, 276, -31), B(-72, 286, -33), B(-68, 294, -32), B(-67, 302, -30), B(-67, 338, -30), on("switch", 0, -10, 5)], joints: 0, label: true, draw: "pair", gauge: 1.7, sep: 5.2, a: { row: [-1, 0, 0] } },
  { id: "pwr_regA", kind: "power", from: "Main switch", to: item("regA").name, what: "The regulator's own input lead", pts: [on("switch", -10, 0, 5), B(-50, 353, -30), B(-41, 350, -31), on("regA", -21.55, 0, 0)], joints: 0, draw: "pair", gauge: 1.1, own: true },
  { id: "pwr_regB", kind: "power", from: "Main switch", to: item("regB").name, what: "The regulator's own input lead", pts: [on("switch", -10, -5, 5), B(-56.5, 346, -30), B(-57.5, 338, -30), B(-57.5, 302, -30), B(-52, 296, -38), B(-44, 294.5, -45), on("regB", -27, 0, 0), on("regB", -21.55, 0, 0)], joints: 0, draw: "pair", gauge: 1.1, own: true },
  { id: "pwr_reg5", kind: "power", from: "Main switch", to: item("reg5").name, what: "2 wires, 18 AWG", pts: [on("switch", -10, 5, 5), B(-48, 361.5, -28), B(-20, 361.5, -27), B(16, 361.5, -27), B(27, 356, -27), B(31, 346, -28), on("reg5", -12.7, 0, 1.5)], joints: 0, label: true, draw: "pair", gauge: 0.9 },
  { id: "pwr_top", kind: "power", from: item("regA").name, to: item("pcaTop").name, what: "2 wires: 6 V and ground", pts: [on("regA", 21.55, 0, 0), B(-38, 296, -31), B(-32, 291, -31), B(-29.6, 280, -31), B(-29.6, 256, -32), ...terminal("pcaTop")], joints: 0, label: true, draw: "pair", gauge: 0.9, b: power("pcaTop") },
  { id: "pwr_pcaL", kind: "power", from: item("regB").name, to: item("pcaL").name, what: "2 wires: 6 V and ground, left arm", pts: [on("regB", 21.55, 0, 0), B(-36, 350, -42), B(-28, 357, -30), B(0, 357, -28), B(22, 357, -29), B(66, 350.5, -31), ...shoulder(1, 0), B(158, 250, -50), B(164, 232, -51), ...terminal("pcaL")], joints: 3, label: true, draw: "pair", gauge: 0.9, b: power("pcaL") },
  { id: "pwr_pcaR", kind: "power", from: item("regB").name, to: item("pcaR").name, what: "2 wires: 6 V and ground, right arm", pts: [on("regB", 21.55, -5, 0), B(-44, 348, -44), B(-56, 344.5, -31), B(-72, 344.5, -31), ...shoulder(-1, 2), B(-126, 252, -48), B(-119, 236, -50), ...terminal("pcaR")], joints: 3, label: true, draw: "pair", gauge: 0.9, b: power("pcaR") },
  { id: "pwr_low", kind: "power", from: item("regB").name, to: item("pcaLow").name, what: "2 wires: 6 V and ground, stomach", pts: [on("regB", 21.55, 5, 0), B(-46, 347, -44), B(-55, 344, -33), B(-60, 338, -30), B(-60, 302, -30), B(-65, 293, -31), B(-71, 283, -31), B(-76, 274, -30), B(-76, 226, -30), B(-85.5, 214, -30), B(-85.5, 174, -30), B(-76, 164, -33), B(-40, 162, -40), B(-8, 163, -42), ...terminal("pcaLow")], joints: 1, label: true, draw: "pair", gauge: 0.9, b: power("pcaLow") },
  { id: "pwr_pi", kind: "power", from: item("reg5").name, to: "Raspberry Pi 5", what: "USB-C lead with a right-angle plug, 5 V 5 A", pts: [on("reg5", 11, 9, 1.5), B(17, 310, -40), B(15, 300, -47), B(14.5, 286, -47), B(13, 262, -35), on("pi", -14, -33.5, 4), on("pi", -26.3, -33, 2.4)], joints: 0, label: true, draw: "pair", gauge: 0.9, b: { plug: "usbC", row: dir("pi", "Y") } },
);

/** cable ties where a bundle is held down: the middle of the tie, the way the bundle runs, its width and height */
export const TIES: { at: V3; along: V3; w: number; h: number }[] = [
  { at: B(-6, 318, -50.5), along: [0, 1, 0], w: 13, h: 5 },
  { at: B(4, 318, -49.5), along: [0, 1, 0], w: 13, h: 3 },
  { at: B(-15, 318, -49.5), along: [0, 1, 0], w: 9, h: 3 },
  { at: B(0, 415, -33.5), along: [0, 1, 0], w: 13, h: 5 },
  { at: B(-63.5, 320, -33), along: [0, 1, 0], w: 16, h: 9 },
  { at: B(-80, 250, -31), along: [0, 1, 0], w: 12, h: 4 },
  { at: B(44, 357.5, -29.5), along: [1, 0, 0], w: 6, h: 4 },
];

/* ---- how much room each part has (mm), for the page and for checking the plan ---- */
export const CLEAR: [string, string][] = [
  ["Raspberry Pi 5", "56 mm wide on 54 mm of plate between the neck servo and the left shoulder: it overhangs the edge by 2 mm and clears the shoulder by 4 mm"],
  ["Battery", "138 × 47 mm pack on a lower back that is 180 × 52 mm"],
  ["Two 6 V regulators", "43 × 32 mm each. Side by side they are 65 mm and the plate beside the neck servo is 54 mm, so they stack"],
  ["Two hand servos in the forearm", `41 × 38 mm pair in a ${REAL.forearm.wide[0]} × ${REAL.forearm.wide[1]} mm oval, at its widest part only`],
  ["Driver board in the forearm", `Does not fit beside the servos: the forearm narrows to ${REAL.forearm.wrist[0]} × ${REAL.forearm.wrist[1]} mm, so the board is on the bicep`],
];

/* ---- what the measured pockets say about each servo ---- */
export const FIT: { where: string; pocket: string; takes: string; ok: "fits" | "check" | "no" }[] = [
  { where: "Shoulder (ServoHolsterV1_64)", pocket: "41.0 × 20.5 mm", takes: "JX PDI-6221MG, 40.5 × 20.2 mm body", ok: "fits" },
  { where: "Bicep (ServoHolderV1_64)", pocket: "41.1 × 20.5 mm", takes: "JX PDI-6221MG, 40.5 × 20.2 mm body", ok: "fits" },
  { where: "Forearm servo bed (RobServoBedV5_64)", pocket: "26.7 mm long", takes: "Micro servos only: it was drawn for five finger servos. A 40 mm servo does not go in.", ok: "check" },
  { where: "Wrist (Rotawrist1V4_64)", pocket: "No opening over 28 mm", takes: "JX PDI-1109MG. An MG996R (40.7 mm) cannot fit.", ok: "no" },
  { where: "Hand servos for the MinMoovHand", pocket: "No holder published", takes: "Two 40 × 20 mm servos per forearm need a bracket of their own.", ok: "check" },
  { where: "Eyes", pocket: "Not measured", takes: "The full-size mount holds 9 g servos, so at 64% it may be too small for one. Print it and test before buying.", ok: "check" },
];

/* ---- the price list (US dollars, December 2026) ---- */
export type Bom = {
  section: string; item: string; qty: number;
  /** price each, low and high */
  each: [number, number];
  where: string; url?: string; note?: string;
  /** false: no shop price was looked up for this line */
  checked: boolean;
  /** not needed when the robot is driven from a computer you already own */
  onboard?: boolean;
};
const extensions = WIRES.filter((w) => extensionMm(w) > 0).length;
export const BOM: Bom[] = [
  { section: "Servos", item: "JX PDI-6221MG, 180°", qty: SERVOS.filter((s) => s.cls === "std").length, each: [12, 25], where: "Qwinout, RCBuying, HobbyKing", url: "https://qwinout.com/products/jx-servo-pdi-6221mg-20kg-high-torque-metal-gear-digital-standard-steering-gear-climbing-for-drone-rc-car-rc-boat-robort", note: "Stands in for the discontinued HK15298B. Buy one and test it in a printed holder first.", checked: true },
  { section: "Servos", item: "JX PDI-1109MG", qty: SERVOS.filter((s) => s.cls === "micro").length, each: [8.5, 10], where: "DrUAV, Rotorama, Probuild", url: "https://druav.com/products/jx-servo-pdi-1109mg", note: "The digital PDI model, not the analog PS-1109MG.", checked: true },
  { section: "Computers", item: "Raspberry Pi 5, 8 GB", qty: 1, each: [175, 200], where: "CanaKit, Adafruit", url: "https://www.canakit.com/raspberry-pi-5-8gb.html", note: "List price is $95, but shops were charging $175 to $200.", checked: true, onboard: true },
  { section: "Computers", item: "ESP32-S3-DevKitC-1 (N8R8)", qty: 1, each: [15, 17], where: "DigiKey", url: "https://www.digikey.ca/en/products/detail/espressif-systems/ESP32-S3-DEVKITC-1-N8R8/15295894", checked: true },
  { section: "Computers", item: "Adafruit PCA9685 16-channel servo driver", qty: 4, each: [14.95, 14.95], where: "Adafruit", url: "https://www.adafruit.com/product/815", checked: true },
  { section: "Computers", item: "microSD card, 64 GB", qty: 1, each: [10, 15], where: "Any electronics shop", checked: false, onboard: true },
  { section: "Power", item: "2S 7.4 V hard-case LiPo, 5000 to 5300 mAh, XT60", qty: 1, each: [40, 50], note: "Drawn as the usual 138 × 47 × 25 mm hard case. Check the pack's own size before buying.", where: "Horizon Hobby (Gens Ace), SLS", url: "https://www.horizonhobby.com/product/7.4v-5300mah-2s-60c-hardcase-lipo-battery-xt60/GEA53002S60X6.html", checked: true },
  { section: "Power", item: "LiPo balance charger", qty: 1, each: [30, 50], where: "Hobby shop", checked: false },
  { section: "Power", item: "Hobbywing UBEC-10A, set to 6 V", qty: 2, each: [28, 43], where: "Hobbywing dealers", url: "https://hobbywing.com/en/products/ubec-10a-2-6s152", note: "43 × 32 × 12.5 mm, 10 A continuous and 20 A peak each. A feeds the upper-torso board, B the other three. Measure the real load before settling on two.", checked: true },
  { section: "Power", item: "5 V 5.5 A step-down regulator for the Pi (Pololu D36V50F5)", qty: 1, each: [44.95, 44.95], where: "Pololu", url: "https://www.pololu.com/product/4091", note: "25 × 25 mm, which is what fits above the Pi. A cheaper module works if it is no larger.", checked: true, onboard: true },
  { section: "Power", item: "Inline fuse holder with a 30 A fuse, main switch, XT60 plug", qty: 1, each: [15, 25], where: "Electronics shop", checked: false },
  { section: "Senses", item: "Pi camera with a 500 mm ribbon", qty: 1, each: [30, 35], where: "Raspberry Pi resellers", checked: false, onboard: true },
  { section: "Senses", item: "USB microphone", qty: 1, each: [8, 12], where: "Any electronics shop", checked: false },
  { section: "Wiring", item: `Servo extension leads (${extensions} needed, plus spares)`, qty: 1, each: [15, 25], where: "Hobby shop", checked: false },
  { section: "Wiring", item: "Silicone wire, 4-wire jumper cable, heat-shrink, cable ties", qty: 1, each: [15, 25], where: "Electronics shop", checked: false },
  { section: "Wiring", item: "Carrier for the ESP32: perfboard, two 22-pin socket strips, pin headers", qty: 1, each: [5, 8], where: "Electronics shop", checked: false },
  { section: "Wiring", item: "USB-A to Micro-USB cable, 0.3 m, right-angle plug", qty: 1, each: [4, 7], where: "Electronics shop", checked: false, onboard: true },
  { section: "Wiring", item: "USB-C lead with a right-angle plug, bare ends", qty: 1, each: [4, 7], where: "Electronics shop", checked: false, onboard: true },
  { section: "Printing", item: "PLA filament, 1 kg spools", qty: 7, each: [15, 22], where: "Any filament brand", note: "One full-size build reported 18 kg. At 64% that is 4.7 kg if the walls shrink too and 7.4 kg if they do not.", checked: false },
  { section: "Hardware", item: "Bolts, nuts, bearings, springs, tendon line", qty: 1, each: [45, 80], where: "Hardware shop", checked: false },
  { section: "Hardware", item: "Stand: 25 mm pole and base", qty: 1, each: [15, 30], where: "Hardware shop", checked: false },
];
export const total = (rows: Bom[]): [number, number] =>
  rows.reduce<[number, number]>((t, r) => [t[0] + r.qty * r.each[0], t[1] + r.qty * r.each[1]], [0, 0]);

/* ---- which files print each part of the body ---- */
export const PRINT: { part: string; official: string; community: string; follow: string; url?: string }[] = [
  { part: "Head", official: "None yet. Gael plans a head a little bigger than 64%.", community: "tete.zip (15 files), tete&craneAssemble.zip (3). Version 1 head with the camera in the skull.", follow: "Face and jaw, skull, eye mechanism" },
  { part: "Neck", official: "ThroatHoleV2_64, ThroatLowerV1_64", community: "Piston and servo holders in tete.zip", follow: "Neck and jaw. The current neck's files exist at full size only", url: "https://inmoov.fr/neck-and-jaw/" },
  { part: "Torso and chest", official: "Torso(64%): 9 plates", community: "torse.zip (19), sternum.zip (4), dos.zip (7)", follow: "Shoulder and torso", url: "https://inmoov.fr/shoulder-and-torso/" },
  { part: "Shoulders", official: "ShoulderRight(64%): 15 files, mirror for the left", community: "epaule.zip (22), with bearing versions", follow: "Shoulder and torso", url: "https://inmoov.fr/shoulder-and-torso/" },
  { part: "Biceps", official: "BicepRight(64%): 18 files, mirror for the left", community: "Elbow servo support in mainbrasdoit064.zip", follow: "Bicep", url: "https://inmoov.fr/bicep/" },
  { part: "Forearms and wrists", official: "Right hand(64%): 11 files, WristRight(64%): 3, mirror for the left", community: "mainbrasdoit064.zip (17), maingauche064.zip (5)", follow: "Hand and forearm", url: "https://inmoov.fr/build-yours/hand-and-forarm" },
  { part: "Hands", official: "MinMoovHand.zip: palm left and right, finger mid, finger tip, thumb, link", community: "i2 fingers at 64% in mainbrasdoit064.zip", follow: "No instructions yet. The fingers are link-driven and pulled by tendons." },
  { part: "Stomach and pelvis", official: "None", community: "bassin.zip (24), bassinCentre.zip (16)", follow: "Top stomach, mid stomach, low stomach", url: "https://inmoov.fr/mid-stomach/" },
  { part: "Legs", official: "None", community: "jambeDroite.zip (13), jambeGauche.zip (15). Static legs, hung on a 25.5 mm pole.", follow: "Legs, non motorized", url: "https://inmoov.fr/legs-non-motorized/" },
  { part: "Board mounts", official: "None", community: "supporarduino.zip (5): a back plate drawn for two Arduino Megas", follow: "Needs a new plate for the boards in this plan, and a bracket on each bicep" },
];

export const SOURCES = {
  minmoov: "https://inmoov.fr/?p=18035",
  files: "https://inmoov.fr/wp-content/uploads/stl/MinMoov/MinMoov.zip",
  hand: "https://inmoov.fr/wp-content/uploads/stl/MinMoovHand/MinMoovHand.zip",
  bom: "https://inmoov.fr/default-hardware-map/",
};
