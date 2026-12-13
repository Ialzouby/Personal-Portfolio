/* BUD-E v2: what the print kit (v1.2) holds, where each piece goes, and the order they go together.
   Plain data, no three.js: the 3D walk-through (budEv2Scene.ts), the inspector's card and the /bud-e-v2
   guide all read it. Positions come from budEv2Placement.ts, which is generated from the kit's own
   CAD scripts; the wording follows the kit's README and fastener schedule. The order is the kit's,
   changed where the part meshes show a part covering a screw that has yet to go in, or standing in
   another part's way (ORDER_NOTES): every slide and every driver's reach was ray-tested in step order.

   Left and right are the kit's: its "left" arm is on the +X side of its CAD frame, which is on
   your left when you face the robot. Every instruction says which basis it rests on. */
import { FASTENERS, KIT, type V3 } from "./budEv2Placement";

/** the board both feet bolt to. The kit asks for at least 500 × 400 × 18 mm and does not say which way round: drawn 500 across */
export const BOARD = { wide: 0.5, deep: 0.4, thick: 0.018 };
/** metres from the floor to the underside of the chest: the legs, standing on the board */
export const GROUND = +(BOARD.thick - KIT.floor).toFixed(4);

export const BASIS = {
  kit: "Written in the kit's README or fastener schedule",
  cad: "Read from the kit's CAD scripts",
  open: "Not decided by the kit",
} as const;
export type Basis = keyof typeof BASIS;

/* ---- what there is to print and buy ---- */
export type Part = {
  id: string;
  kind: "print" | "dummy" | "actuator" | "bought";
  name: string;
  /** print files, as they are named in the kit */
  files?: string[];
  qty: number;
  colour?: string;
  /** as it lies on the bed, mm */
  size?: [number, number, number];
  /** solid volume, cm³ */
  cm3?: number;
  supports?: string;
  note?: string;
  /** a picture rendered from the model; the board has none */
  img?: string;
};
const img = (id: string) => `/bud-e-v2/parts/${id}.webp`;
const print = (folder: string, id: string, name: string, size: [number, number, number], cm3: number, colour: string, more: Partial<Part> = {}): Part =>
  ({ id, kind: "print", name, files: [`${folder}/${id}.stl`], qty: 1, colour, size, cm3, img: img(id), ...more });
const pairIn = (limb: "arm" | "leg") => (id: string, name: string, size: [number, number, number], cm3: number, colour: string, more: Partial<Part> = {}): Part =>
  ({ id, kind: "print", name, files: [`${limb}_left/${id}_L.stl`, `${limb}_right/${id}_R.stl`], qty: 2, colour, size, cm3, img: img(id), ...more });
const pair = pairIn("arm"), legPair = pairIn("leg");
const CARRIES = "It carries the robot: at least 4 walls and 25% infill.";

export const PARTS: Part[] = [
  print("chest", "body", "Chest body", [168.1, 137, 220], 757, "White", { supports: "The two shoulder bores", note: "The dark lower half in the pictures is paint, a wrap or a two-colour print. The file is one part." }),
  print("chest", "base_plate", "Base plate", [126.5, 112.7, 18], 113.2, "Dark"),
  print("chest", "shoulder_cap", "Shoulder cap", [132, 108, 28], 186.4, "White"),
  print("chest", "service_door", "Service door", [106.6, 101.2, 11], 36.5, "Dark"),
  print("chest", "electronics_tray", "Electronics tray", [96, 84, 3], 19.7, "Dark"),
  { ...print("chest", "shoulder_ring", "Shoulder ring", [78, 78, 5], 16, "Dark"), files: ["chest/shoulder_ring_L.stl", "chest/shoulder_ring_R.stl"], qty: 2 },
  print("chest", "core_light_ring", "Core light ring", [39.6, 39.6, 1.9], 0.7, "Translucent or clear", { note: "It covers the status light channel on the chest front." }),
  pair("shoulder_block", "Shoulder block", [74, 71, 63.1], 114, "Dark", { supports: "The small boss" }),
  pair("pivot_pin_shoulder", "Shoulder pivot pin", [22, 22, 15.8], 3, "Dark"),
  pair("upper_arm_upper", "Upper arm, upper part", [69, 78.7, 126.1], 158.8, "White", { supports: "Inside the bore, under the floor" }),
  pair("upper_arm_lower", "Upper arm, lower part", [66.2, 70.1, 106.5], 171.7, "White", { supports: "The elbow cross-bore" }),
  pair("pivot_pin_elbow", "Elbow pivot pin", [22, 22, 15.3], 2.9, "Dark"),
  pair("forearm_upper", "Forearm, upper part", [71, 64.4, 107], 107.6, "Dark", { supports: "Inside the bore, under the floor" }),
  pair("forearm_lower", "Forearm, lower part", [55.5, 58.6, 63.7], 85.8, "White"),
  pair("hand_static", "Static hand", [46, 57, 129.8], 100.8, "Dark", { supports: "Yes", note: "A one-piece stand-in until a real hand is chosen." }),
  print("head_neck", "neck_riser", "Neck riser", [58, 58, 22], 32.5, "Dark"),
  print("head_neck", "head_front", "Head, front half", [122, 106, 54.8], 78, "White", { supports: "Inside" }),
  print("head_neck", "head_rear", "Head, rear half", [122, 106, 56.9], 82.5, "White", { supports: "Inside" }),
  print("head_neck", "face_panel", "Face panel", [91.4, 53.4, 19.1], 6.4, "Dark", { supports: "Yes" }),
  print("head_neck", "eye_lenses", "Eye lenses", [52.6, 24.6, 4.8], 0.9, "White or clear", { note: "Two separate pieces in one file." }),
  print("abdomen_pelvis", "abdomen_housing", "Abdomen housing", [122, 112.5, 70.5], 669.5, "Dark"),
  print("abdomen_pelvis", "pelvis_display", "Pelvis", [191.7, 116.9, 96], 1474.5, "Dark", { note: CARRIES }),
  legPair("thigh", "Thigh", [83.6, 96.9, 230], 1075, "White", { supports: "Under the ring around the lower plug", note: CARRIES }),
  legPair("knee_module", "Knee module", [77.7, 78.7, 82.2], 280.4, "Dark", { supports: "The round joint housing", note: CARRIES }),
  legPair("shin", "Shin", [67, 79.8, 230], 668.3, "White", { supports: "Under the ring around the lower plug", note: CARRIES }),
  legPair("foot", "Foot", [74, 177.4, 82.8], 499.7, "Dark", { supports: "The round joint housing", note: CARRIES }),
  { id: "coupon", kind: "dummy", name: "Shoulder socket test coupon", files: ["fit_check_dummies/shoulder_socket_test_coupon.stl"], qty: 1, size: [96, 96, 22], cm3: 80.7, note: "Print this first. Outer face up, no supports.", img: img("coupon") },
  { id: "RS00_dummy", kind: "dummy", name: "RS00 fit dummy", files: ["fit_check_dummies/RS00_fit_dummy.stl"], qty: 7, size: [57, 57, 52.1], note: "Rear face on the bed.", img: img("RS00") },
  { id: "RS05_dummy", kind: "dummy", name: "RS05 fit dummy", files: ["fit_check_dummies/RS05_fit_dummy.stl"], qty: 4, size: [46.6, 46, 47], note: "Rear face on the bed.", img: img("RS05") },
  { id: "RS00", kind: "actuator", name: "RobStride RS00", qty: 7, size: [57, 57, 52.1], note: "Waist, shoulder pitch, shoulder roll and upper-arm twist. 310 g, 5 N·m rated, 14 N·m peak.", img: img("RS00") },
  { id: "RS05", kind: "actuator", name: "RobStride RS05", qty: 4, size: [46, 46, 47], note: "Elbow and forearm twist. 191 g, 1.6 N·m rated, 5.5 N·m peak.", img: img("RS05") },
  { id: "bearing", kind: "bought", name: "6814 bearing, 70 × 90 × 10 mm", qty: 1, note: "Waist.", img: img("bearing") },
  { id: "plate", kind: "bought", name: "Aluminium plate, 90 × 85 × 3 mm", qty: 2, note: "One behind each shoulder actuator.", img: img("plate") },
  { id: "fan", kind: "bought", name: "Fan, 50 × 50 × 10 mm", qty: 1, note: "Rear wall of the chest.", img: img("fan") },
  { id: "board", kind: "bought", name: "Board, at least 500 × 400 × 18 mm", qty: 1, note: "Both feet bolt to it so the robot cannot tip." },
];
export const PART: Record<string, Part> = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/* ---- every fastener kind in the kit ---- */
export type Hardware = { name: string; short: string; group: "Heat-set inserts" | "Screws" | "Pins" | "Other" };
export const HARDWARE: Record<string, Hardware> = {
  insert_m3: { name: "M3 heat-set insert", short: "M3 insert", group: "Heat-set inserts" },
  insert_m4: { name: "M4 heat-set insert", short: "M4 insert", group: "Heat-set inserts" },
  m3x6: { name: "M3 × 6 screw", short: "M3 × 6", group: "Screws" },
  m3x8: { name: "M3 × 8 screw", short: "M3 × 8", group: "Screws" },
  m3x8_button: { name: "M3 × 8 button-head screw", short: "M3 × 8 button", group: "Screws" },
  m3x10: { name: "M3 × 10 screw", short: "M3 × 10", group: "Screws" },
  m3x10_socket: { name: "M3 × 10 socket-head screw", short: "M3 × 10 socket", group: "Screws" },
  m3x12: { name: "M3 × 12 screw", short: "M3 × 12", group: "Screws" },
  m3x16: { name: "M3 × 16 screw", short: "M3 × 16", group: "Screws" },
  m3x16_socket: { name: "M3 × 16 socket-head screw", short: "M3 × 16 socket", group: "Screws" },
  m3x20: { name: "M3 × 20 screw", short: "M3 × 20", group: "Screws" },
  m4x6: { name: "M4 × 6 screw", short: "M4 × 6", group: "Screws" },
  m4x12: { name: "M4 × 12 screw", short: "M4 × 12", group: "Screws" },
  m4x20: { name: "M4 × 20 screw", short: "M4 × 20", group: "Screws" },
  m6: { name: "M6 bolt with a washer", short: "M6 bolt", group: "Screws" },
  nut_m3: { name: "M3 nut", short: "M3 nut", group: "Other" },
  dowel_3: { name: "3 mm dowel pin", short: "3 mm dowel", group: "Pins" },
  dowel_4: { name: "4 mm dowel pin", short: "4 mm pin", group: "Pins" },
  pin_2x110: { name: "2 × 110 mm hinge pin", short: "Hinge pin", group: "Pins" },
  standoff_m3x30: { name: "M3 × 30 standoff", short: "M3 × 30 standoff", group: "Other" },
  magnet_6x2: { name: "6 × 2 mm magnet", short: "6 × 2 magnet", group: "Other" },
};
/** how many of each kind the whole robot takes, counted from the placements */
export const HARDWARE_TOTAL: Record<string, number> = {};
for (const g of Object.values(FASTENERS)) HARDWARE_TOTAL[g.kind] = (HARDWARE_TOTAL[g.kind] ?? 0) + g.at.length;

/* ---- the pieces of the 3D model ---- */
export type Side = "L" | "R";
export type Link = "base" | "chest" | `${"shoulder" | "upper" | "lower" | "fore" | "wrist"}_${Side}`;
export type Item = {
  id: string;
  /** the model's nodes it is drawn from; none for the board, which the scene draws itself */
  nodes: string[];
  /** drawn as the mirror image: the kit's right-hand prints are mirrors of its left */
  mirror?: boolean;
  /** an actuator: its key in budEv2Placement's ACTUATORS */
  act?: string;
  /** which moving section of the robot it rides on */
  link: Link;
  /** the catalogue part it is one of */
  part: string;
  /** what its tag says while it waits beside the robot */
  tag: string;
};
const ARM: [string, "shoulder" | "upper" | "lower" | "fore" | "wrist"][] = [
  ["shoulder_block", "shoulder"], ["pivot_pin_shoulder", "shoulder"], ["upper_arm_upper", "upper"], ["upper_arm_lower", "lower"],
  ["pivot_pin_elbow", "lower"], ["forearm_upper", "fore"], ["forearm_lower", "wrist"], ["hand_static", "wrist"],
];
const ARM_ACT: [string, "shoulder" | "upper" | "lower" | "fore", "RS00" | "RS05", string][] = [
  ["roll", "shoulder", "RS00", "roll"], ["twist", "upper", "RS00", "twist"], ["elbow", "lower", "RS05", "elbow"], ["ftwist", "fore", "RS05", "forearm twist"],
];
const LEG = ["foot", "shin", "knee_module", "thigh"];
const one = (id: string, link: Link, more: Partial<Item> = {}): Item => ({ id, nodes: [id], link, part: id, tag: id, ...more });
export const ITEMS: Item[] = [
  one("body", "chest", { nodes: ["body", "body__dark"] }), one("base_plate", "chest"), one("shoulder_cap", "chest"), one("service_door", "chest"), one("electronics_tray", "chest"),
  one("shoulder_ring_L", "chest", { part: "shoulder_ring" }), one("shoulder_ring_R", "chest", { part: "shoulder_ring" }), one("core_light_ring", "chest"),
  one("plate_L", "chest", { nodes: ["heat_plate_L"], part: "plate", tag: "Heat plate" }), one("plate_R", "chest", { nodes: ["heat_plate_R"], part: "plate", tag: "Heat plate" }),
  one("fan", "chest", { nodes: ["fan_50x10"], tag: "Fan 50 × 10" }),
  one("act_pitch_L", "chest", { nodes: ["RS00"], act: "pitch_L", part: "RS00", tag: "RS00 · pitch" }), one("act_pitch_R", "chest", { nodes: ["RS00"], act: "pitch_R", part: "RS00", tag: "RS00 · pitch" }),
  ...(["L", "R"] as Side[]).flatMap((s): Item[] => [
    ...ARM.map(([name, link]) => one(`${name}_${s}`, `${link}_${s}`, { nodes: [name], mirror: s === "R", part: name })),
    ...ARM_ACT.map(([name, link, shape, says]) => one(`act_${name}_${s}`, `${link}_${s}`, { nodes: [shape], act: `${name}_${s}`, part: shape, tag: `${shape} · ${says}` })),
  ]),
  one("neck_riser", "chest"), one("head_rear", "chest"), one("head_front", "chest"), one("face_panel", "chest"), one("eye_lenses", "chest"),
  one("abdomen_housing", "base"), one("act_waist", "base", { nodes: ["RS00"], act: "waist", part: "RS00", tag: "RS00 · waist" }),
  one("bearing", "base", { nodes: ["bearing_6814"], tag: "6814 bearing" }),
  one("pelvis_display", "base"),
  ...(["L", "R"] as Side[]).flatMap((s): Item[] => LEG.map((name) => one(`${name}_${s}`, "base", { nodes: [name], mirror: s === "R", part: name }))),
  one("board", "base", { nodes: [], tag: "Board, 500 × 400" }),
  // only for the first step: the test print and the dummy that goes into it
  one("coupon", "chest", { tag: "test coupon" }), one("dummy", "chest", { nodes: ["RS00"], act: "pitch_L", part: "RS00_dummy", tag: "RS00 dummy" }),
];
export const ITEM: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
/** not part of the finished robot */
export const PROPS = new Set(["coupon", "dummy"]);

/** which printed piece each group of inserts is pressed into; a group with both sides names the left piece */
export const INSERT_HOST: Record<string, string> = {
  insert_boss: "body", insert_body_top: "body", insert_body_bottom: "body", insert_cap_neck: "shoulder_cap", insert_pelvis: "pelvis_display",
  insert_hip: "thigh_L", insert_knee_thigh: "thigh_L", insert_knee_shin: "shin_L", insert_ankle: "shin_L",
  insert_block: "shoulder_block_L", insert_elbow: "upper_arm_lower_L", insert_wrist: "forearm_lower_L", insert_neck: "neck_riser", insert_head: "head_front",
};
/** which moving section each group of fasteners rides on; "arm" sections take the side of each fastener */
export const FIX_LINK: Record<string, Link | "shoulder" | "upper" | "lower" | "fore" | "wrist"> = {
  standoff: "chest", standoff_screw: "chest", base_body: "chest", ring_housing: "chest", ring_boss: "chest", fan_bolt: "chest", fan_nut: "chest", tray_screw: "chest",
  hinge_pin: "chest", magnet_body: "chest", magnet_door: "chest", cap_body: "chest", waist_dowel: "chest", waist_rotor: "chest", neck_cap: "chest", head_neck: "chest", head_halves: "chest",
  waist_rear: "base", abdomen_pelvis: "base", hip_screw: "base", knee_thigh_screw: "base", knee_shin_screw: "base", ankle_screw: "base", foot_bolt: "base",
  pitch_dowel: "shoulder", block_rotor: "shoulder", roll_rear: "shoulder", pin_shoulder_screw: "shoulder",
  twist_rear: "upper", roll_dowel: "upper", cheek_roll: "upper",
  twist_dowel: "lower", low_twist: "lower", elbow_rear: "lower", pin_elbow_screw: "lower",
  ftwist_rear: "fore", elbow_pin: "fore", cheek_elbow: "fore",
  ftwist_pin: "wrist", fore_twist: "wrist", hand_screw: "wrist",
};
/** groups that hold both sides list the left side's fasteners first */
const SIDED = new Set(Object.keys(FASTENERS).filter((id) => ["shoulder", "upper", "lower", "fore", "wrist"].includes(FIX_LINK[id] as string) || ["insert_block", "insert_elbow", "insert_wrist", "insert_boss", "ring_housing", "ring_boss"].includes(id) || /^(insert_)?(hip|knee_thigh|knee_shin|ankle)(_screw)?$|^foot_bolt$/.test(id)));
/** "group", "group@L" or "group@R" as a group and the range of its fasteners */
export function fixRange(ref: string): { id: string; from: number; count: number } {
  const [id, side] = ref.split("@");
  const n = FASTENERS[id].at.length;
  if (!side || !SIDED.has(id)) return { id, from: 0, count: n };
  return { id, from: side === "L" ? 0 : n / 2, count: n / 2 };
}

/* ---- the steps ---- */
/** [yaw, pitch, distance, target, how far back to stand on a phone]: yaw 0 is straight on, positive toward the robot's own left */
export type View = [number, number, number, V3, number?];
/** an entry of `fix`: one group, or several of one kind shown as a single pile beside the robot */
export type FixRef = string | string[];
export type Act = {
  /** pieces that fly in, one after another */
  put?: string[];
  /** where each starts its last straight slide from, relative to its place: the way it really goes on */
  from?: V3;
  /** `from` is the left piece's: a right piece starts from its mirror image */
  sided?: boolean;
  /** fasteners that follow, each to its own hole */
  fix?: FixRef[];
  /** built off the robot: it stays this rig's distance away until the rig is seated */
  rig?: string;
  /** bring a rig home */
  seat?: string;
  /** change what the step holds turned from here on: [] lets everything hang again */
  pose?: [JointId, Side, number][];
};
export type Detail = { title: string; body: string; check?: string; caution?: string; open?: string; basis: Basis };
export type Step = {
  id: string;
  stage: number;
  title: string;
  line: string;
  view: View;
  acts: Act[];
  /** how far away each rig is held until it is seated */
  rigs?: Record<string, V3>;
  /** a rig made of everything an earlier stage placed: it lifts at the start of the step and comes down when seated */
  lift?: { rig: string; stage: number };
  /** stages whose work is set aside for this step: built, but not joined to what the step works on yet, so it is drawn as an outline */
  aside?: number[];
  /** joints held turned from the start of this step, so the parts can go on the way they really do: [joint, side, radians] */
  pose?: [JointId, Side, number][];
  /** pieces drawn see-through for this step, so what goes inside them shows */
  glass?: string[];
  /** move each joint through its range once everything has arrived */
  demo?: boolean;
  details: Detail[];
};
export const STAGES = ["Before assembly", "Legs", "Waist", "Chest", "Left arm", "Right arm", "Neck and head", "Checks"];

const Y = (kitZ: number) => +(GROUND + kitZ).toFixed(4);
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0], FRONT: V3 = [0, 0, 1], BACK: V3 = [0, 0, -1];
const by = (d: V3, m: number): V3 => [d[0] * m, d[1] * m, d[2] * m];
/** away from the body on the given side: the kit's left is -x in the model */
const out = (s: Side, m: number): V3 => [s === "L" ? -m : m, 0, 0];
const sx = (s: Side) => (s === "L" ? -1 : 1);
const M4_INSERTS = ["insert_ankle", "insert_knee_shin", "insert_knee_thigh", "insert_hip", "insert_pelvis"];
const M3_INSERTS = ["insert_boss", "insert_body_top", "insert_body_bottom", "insert_cap_neck", "insert_block", "insert_elbow", "insert_wrist", "insert_neck", "insert_head"];

/* The arm, as acts for either side. It is built on the bench, from its upper fork down to the hand:
   each actuator is fixed while its screws can still be reached, and each fork goes on only after the
   actuator inside it. Then the whole arm goes onto its shoulder block. Built on the standing robot
   instead, the chest, the hip and the thigh stand in the way of three sets of screws. */
const upperActs = (s: Side): Act[] => [
  { put: [`upper_arm_upper_${s}`] },
  { put: [`act_twist_${s}`], from: by(DOWN, 0.08), fix: [`twist_rear@${s}`] },
  { put: [`upper_arm_lower_${s}`], from: by(DOWN, 0.09), fix: [`twist_dowel@${s}`, `low_twist@${s}`] },
  { put: [`act_elbow_${s}`], from: out(s, 0.09), fix: [`elbow_rear@${s}`] },
];
const forearmActs = (s: Side, rig = "fork"): Act[] => [
  { put: [`forearm_upper_${s}`], rig },
  { put: [`act_ftwist_${s}`], from: by(DOWN, 0.08), rig, fix: [`ftwist_rear@${s}`] },
  { seat: rig },
  { fix: [`elbow_pin@${s}`, `cheek_elbow@${s}`] },
  { put: [`pivot_pin_elbow_${s}`], from: out(s, -0.05), fix: [`pin_elbow_screw@${s}`] },
];
const handActs = (s: Side): Act[] => [
  { put: [`forearm_lower_${s}`], from: by(DOWN, 0.08), fix: [`ftwist_pin@${s}`, `fore_twist@${s}`] },
  { put: [`hand_static_${s}`], from: by(DOWN, 0.08), fix: [`hand_screw@${s}`] },
];
/* The finished arm onto the chest. The dowels go into the output before the block covers them. The arm
   is offered up swung out to the side, where the leg is not under it, and hangs before its cheek is bolted. */
const shoulderActs = (s: Side): Act[] => [
  { fix: [`pitch_dowel@${s}`] },
  { put: [`shoulder_block_${s}`], from: out(s, 0.07), fix: [`block_rotor@${s}`] },
  { put: [`act_roll_${s}`], from: by(FRONT, 0.09), fix: [`roll_rear@${s}`] },
  { seat: "arm" },
  { pose: [] },
  { fix: [`roll_dowel@${s}`, `cheek_roll@${s}`] },
  { put: [`pivot_pin_shoulder_${s}`], from: by(BACK, 0.05), fix: [`pin_shoulder_screw@${s}`] },
];
/** an arm seen from its own side and a little from the front, so the body stands behind it and both the front and the rear of a joint show */
const armView = (s: Side, kitZ: number, dist: number, yaw = 1.1, pitch = 0.1, outBy = 0): View => [sx(s) * yaw, pitch, dist, [sx(s) * (KIT.arm + outBy), Y(kitZ), 0], 1.5];
/** how far out to the side an arm is held while its fork slides onto the shoulder block: with the arm hanging, the hip and the thigh are under it */
export const ARM_OUT = 0.44;
const armOut = (s: Side): Step["pose"] => [["roll", s, ARM_OUT]];
/** a slide along a leg's own line, for the left leg: the legs lean, so the plugs do not go in straight down */
const alongLeg = (dir: V3, m: number): V3 => [dir[0] * m, dir[1] * m, dir[2] * m];

export const HAND_THIGH = "The kit checked the legs against the arms hanging straight, and only there. In that pose the hand is 0.4 mm from the thigh. In CAD the hand cuts into the thigh once the forearm or the upper arm twists more than 8° inward, thumb toward the body, or 40° outward. With the arm 5° or more out to the side, both twists clear their full ±90°.";
export const RS05_TURN = "The RS05's four rear holes sit 37° round from its connector, so the pattern is not symmetric about it. In the mirrored right-arm parts the actuator has to sit turned 16°, which moves its connector about 6 mm round the keyway. In CAD the connector then just touches the keyway's wall. The kit's checks ran on the left arm only: try this fit with a dummy first.";
/** where this order leaves the kit's short one, and what in the CAD makes it */
export const ORDER_NOTES: [string, string][] = [
  ["Feet bolted down after the pelvis", "The kit bolts the feet to the board first. The two thigh plugs lean 8° apart, so the pelvis only seats while the feet can still slide. The bolts stay reachable with the legs built: the knee module is 260 mm above the nearest one."],
  ["Chest onto the waist before its tray, door and cap", "With the tray and the cap on, the six screws and three dowels in the waist output are 247 mm down a 36 mm hole. Before the tray goes in they are 64 mm inside the open door."],
  ["Arms built on the bench", "The kit builds each arm on the standing robot, from the shoulder down. With the arm hanging there, the elbow actuator's rear screws are 32 mm from the chest, the elbow pin's lock screw is 18 mm from the abdomen and the hand's inner screws are 19 mm from the thigh. Off the robot all three are open."],
  ["Arm swung out to go on", "With the arm hanging, the hip and the thigh are under it, where it has to start from. Until its front cheek is bolted the fork turns freely on the shoulder block, so the arm goes on held out to the side and then hangs. This works with fit dummies, which do not turn."],
  ["Small things that would be covered", "The shoulder dowels go into the output before the block, which has no openings for them. The door's magnet goes in before the door is hung. The fan goes in through the door opening and up behind the plate rails: it is 50 mm wide and the gap between the rails is 46 mm."],
];

export const STEPS: Step[] = [
  {
    id: "coupon", stage: 0, title: "Print the test coupon first",
    line: "Print the shoulder coupon and one RS00 dummy before anything else. The dummy should slide into the bore, and the six small holes should take your inserts.",
    view: [-0.95, 0.14, 0.62, [-0.075, Y(KIT.shoulder), 0], 1.5],
    acts: [{ put: ["coupon"], from: out("L", 0.05) }, { put: ["dummy"], from: out("L", 0.1) }],
    details: [
      { title: "Print the coupon", body: "shoulder_socket_test_coupon.stl is a 96 × 96 × 22 mm slice of the chest around the left shoulder. It prints outer face up with the bore vertical and needs no supports.", basis: "kit" },
      { title: "Print one RS00 dummy", body: "RS00_fit_dummy.stl has the real actuator's size and hole patterns, taken from RobStride's STEP file. Print it rear face down.", basis: "kit" },
      { title: "Check the fit", body: "The bore is 57.4 mm for a 57.0 mm actuator, and the six insert holes are 4.0 mm. Push the dummy in from the outside and set one insert.", check: "The dummy slides in by hand without rattling, and an insert sits flush with the face.", basis: "cad" },
      { title: "Adjust before printing the rest", body: "Nothing in the kit has been sliced or printed yet, so expect to change hole and bore clearances after this print. The scripts that make every part are in the kit's reference folder.", basis: "kit" },
    ],
  },
  {
    id: "inserts", stage: 0, title: "Print the parts, then set the inserts",
    line: "39 parts, plus seven RS00 and four RS05 dummies. Then press 46 M3 and 28 M4 heat-set inserts into the holes marked here.",
    view: [0.5, 0.1, 2.05, [0, 0.55, 0], 1.95],
    acts: [{ fix: [M3_INSERTS, M4_INSERTS] }],
    details: [
      { title: "Print list", body: "Every file is already turned flat side down and fits a 240 mm bed. Supports are needed on the chest body, both parts of each upper arm, the upper forearms, the shoulder blocks, the hands, both head halves, the face panel, the thighs, the shins, the knee modules and the feet.", basis: "kit" },
      { title: "The legs carry the robot", body: "Print the thighs, the knee modules, the shins, the feet and the pelvis with at least 4 walls and 25% infill.", caution: "The printed leg joints have not been analysed for strength.", basis: "kit" },
      { title: "Colours and filament", body: "White for the body, the shoulder cap, the upper arms, the lower forearms, the head, the thighs and the shins. Dark for everything else. The kit's estimate is 5 to 6 kg of filament; it is not a slicer figure.", basis: "kit" },
      { title: "Dummies", body: "Print seven RS00 and four RS05 dummies to build the whole robot before buying actuators. Screws that go into a dummy cut their own thread.", caution: "Do not put inserts in the dummies.", basis: "kit" },
      { title: "46 M3 inserts", body: "Chest body 22: six around each shoulder, four on the top rim, six on the bottom rim. Shoulder cap 4. Each shoulder block 1. Each lower upper arm 1, in the elbow. Each lower forearm 4, at the wrist. Neck riser 4. Head front 4.", check: "The M3 holes are 4.0 mm. Check that against the inserts you buy.", basis: "cad" },
      { title: "28 M4 inserts", body: "Four in the top of the pelvis, for the abdomen. Three around each leg plug: both ends of each thigh and both ends of each shin.", check: "The M4 holes are 5.6 mm.", basis: "cad" },
    ],
  },
  {
    id: "feet", stage: 1, title: "Feet and shins",
    line: "Stand both feet on the board, unbolted for now. Push each shin's lower plug into its foot and lock it with three M4 × 12: outer side, rear and front.",
    view: [0.62, 0.3, 1.3, [0, Y(KIT.floor + 0.13), 0], 1.5],
    acts: [
      { put: ["board"] }, { put: ["foot_L", "foot_R"], from: by(UP, 0.07) },
      { put: ["shin_L", "shin_R"], from: alongLeg(KIT.shinDir, -0.08), sided: true, fix: ["ankle_screw"] },
    ],
    details: [
      { title: "Shin into foot", body: "The shin's lower plug is 36 mm across and goes 22 mm into the socket in the foot's ankle housing. Three M4 × 12 lock it, into the M4 inserts in the plug.", basis: "kit" },
      { title: "The front screw", body: "The front screw goes in pointing up at 13°. With the foot standing on the board, a driver longer than about 200 mm meets the board.", basis: "cad" },
      { title: "The legs lean", body: "Each leg leans outward, and the shin runs back from the knee to the ankle. Every plug goes in along its own leg's line, not straight down.", basis: "cad" },
      { title: "The bolts wait", body: "The kit bolts the feet to the board first. Here they wait until the pelvis is on, because the pelvis only seats while the feet can still slide.", basis: "cad" },
    ],
  },
  {
    id: "knees", stage: 1, title: "Knee modules and thighs",
    line: "Seat a knee module on each shin and lock it with three M4 × 12. Then push each thigh's lower plug into its knee module and lock it the same way.",
    view: [0.62, 0.14, 1.45, [0, Y(-0.33), 0], 1.5],
    acts: [
      { put: ["knee_module_L", "knee_module_R"], from: alongLeg(KIT.shinDir, -0.07), sided: true, fix: ["knee_shin_screw"] },
      { put: ["thigh_L", "thigh_R"], from: alongLeg(KIT.thighDir, -0.08), sided: true, fix: ["knee_thigh_screw"] },
    ],
    details: [
      { title: "Knee module onto the shin", body: "The shin's upper plug is 40 mm across. The module's lower socket goes over it, down the line of the shin.", basis: "kit" },
      { title: "Thigh into the knee module", body: "The thigh's lower plug, also 40 mm, goes into the module's upper socket, down the line of the thigh. The two lines meet at the knee at about 17°, so each side of the module has its own socket and its own three screws.", basis: "cad" },
      { title: "Twelve screws", body: "Each joint takes three M4 × 12, from the outer side, the rear and the front, into the M4 inserts in the plug. 6.0 mm of thread is engaged.", basis: "kit" },
      { title: "No motors", body: "Every leg joint is fixed. The legs are a display stand in the shape of legs.", basis: "kit" },
    ],
  },
  {
    id: "pelvis", stage: 1, title: "Pelvis onto both thighs",
    line: "Lower the pelvis onto the two thigh plugs while the feet can still slide on the board. Then lock each hip with three M4 × 12.",
    view: [0.62, 0.24, 1.2, [0, Y(-0.14), 0], 1.5],
    acts: [{ put: ["pelvis_display"], from: by(UP, 0.07), fix: ["hip_screw"] }],
    details: [
      { title: "Two sockets", body: "Each thigh's upper plug is 44 mm across and goes 25 mm into a socket under the pelvis. Three M4 × 12 lock each hip, from the outer side, the rear and the front.", basis: "kit" },
      { title: "The plugs are not parallel", body: "The two thighs lean 8° apart. The kit checked one thigh into the pelvis along its own line. Lowered onto both at once, the pelvis meets each plug about 2 mm off to the side until it is seated, so the legs have to shift as it goes on. That is why the feet are not bolted yet.", basis: "cad" },
    ],
  },
  {
    id: "bolt-down", stage: 1, title: "Bolt the feet to the board",
    line: "Bolt each foot to the board with two M6 bolts from above, one ahead of the ankle and one behind. The robot stays bolted down from here on.",
    view: [0.62, 0.52, 1.0, [0, Y(KIT.floor + 0.06), 0], 1.5],
    acts: [{ fix: ["foot_bolt"] }],
    details: [
      { title: "The board and its holes", body: "Four holes: two rows 189 mm apart, one under each foot, with 134 mm between the front hole and the rear one. The feet point straight ahead.", open: "The kit asks for a board at least 500 × 400 × 18 mm and does not say which way round it goes. It is drawn 500 mm across.", basis: "cad" },
      { title: "Feet to the board", body: "An M6 bolt with a washer goes down through each of a foot's two 6.6 mm holes. The heads sit in 13 mm wells.", open: "The kit gives no bolt length. The foot is 8 mm thick under the bolt head and the board 18 mm.", basis: "kit" },
      { title: "Reaching the bolts", body: "Each well is 13 mm across and about 40 mm deep. The kit checked a 150 mm driver against the built leg, and in CAD nothing is above either bolt for 260 mm.", check: "A socket-head bolt and a hex key fit the well. Try a socket wrench in a 13 mm hole before buying hex-head bolts.", basis: "cad" },
    ],
  },
  {
    id: "waist", stage: 2, title: "Waist actuator, bearing and abdomen",
    line: "Fix an RS00 in the abdomen housing with four M3 × 6 from below and seat the bearing above it. Then bolt the housing to the pelvis with four M4 × 20 down the wells.",
    view: [0.6, 0.5, 1.0, [0, Y(0.01), 0], 1.5],
    rigs: { abdomen: by(UP, 0.12) },
    acts: [
      { put: ["abdomen_housing"], rig: "abdomen" }, { put: ["act_waist"], from: by(UP, 0.1), rig: "abdomen", fix: ["waist_rear"] },
      { put: ["bearing"], from: by(UP, 0.07), rig: "abdomen" }, { seat: "abdomen" }, { fix: ["abdomen_pelvis"] },
    ],
    glass: ["abdomen_housing"],
    details: [
      { title: "Actuator", body: "The RS00 drops into the 57.4 mm bore with its output up. Its connector points to the rear, into the slot cut for it.", basis: "kit" },
      { title: "Four screws from below", body: "Four M3 × 6 go up through the housing's floor into the actuator's rear cover. Fit them before the housing goes on: the pelvis covers them.", caution: "No longer than 6 mm. The rear threads are 4.1 mm deep.", basis: "kit" },
      { title: "Bearing", body: "A 6814 bearing, 70 × 90 × 10 mm, drops into its seat around the actuator's output.", basis: "kit" },
      { title: "Abdomen to pelvis", body: "Four M4 × 20 go down the wells in the abdomen into the M4 inserts in the top of the pelvis. The chest has to be off: the wells are under it.", basis: "kit" },
    ],
  },
  {
    id: "base-plate", stage: 3, aside: [1, 2], title: "Base plate and standoffs",
    line: "Start the chest on the bench. Screw the four standoffs to the base plate from below, then fix the plate to the body with six M3 × 10, also from below.",
    view: [0.55, -0.22, 0.9, [0, Y(0.07), 0], 1.45],
    rigs: { plate: by(DOWN, 0.1) },
    acts: [{ put: ["body"] }, { put: ["base_plate"], rig: "plate", fix: ["standoff", "standoff_screw"] }, { seat: "plate" }, { fix: ["base_body"] }],
    glass: ["body"],
    details: [
      { title: "Standoffs", body: "Four M3 × 30 standoffs stand on the base plate. An M3 × 8 goes up into each from the plate's underside, where the holes are counterbored.", basis: "kit" },
      { title: "Plate to body", body: "Six M3 × 10 go up through the plate into the inserts in the body's bottom rim. 5.2 mm of thread is engaged.", basis: "kit" },
      { title: "Both from below", body: "All ten screw heads are under the plate. Once the chest is on the waist, the abdomen and the bearing cover them.", basis: "cad" },
      { title: "The spigot", body: "The 70 mm ring under the plate is what later sits in the waist bearing. The chest rests on the bearing's inner ring only.", basis: "cad" },
    ],
  },
  {
    id: "shoulder-actuators", stage: 3, aside: [1, 2], title: "Shoulder actuators and rings",
    line: "Slide an RS00 into each shoulder bore from the side, connector down. Bolt a shoulder ring over it: six screws into the actuator, six into the body.",
    view: [-0.8, 0.12, 0.95, [0, Y(KIT.shoulder - 0.01), 0], 1.5],
    acts: [
      { put: ["act_pitch_L"], from: out("L", 0.1) }, { put: ["shoulder_ring_L"], from: out("L", 0.06), fix: [["ring_housing@L", "ring_boss@L"]] },
      { put: ["act_pitch_R"], from: out("R", 0.1) }, { put: ["shoulder_ring_R"], from: out("R", 0.06), fix: [["ring_housing@R", "ring_boss@R"]] },
    ],
    details: [
      { title: "Actuator in from the side", body: "The output faces out and the connector sits at the bottom, at the notch in the wall behind the bore. The kit's own order is to build the chest with RS00 dummies in both shoulders first.", caution: "Connector positions come from the STEP files. Confirm them on a real unit before closing the chest.", basis: "kit" },
      { title: "Ring to the actuator", body: "Six M3 × 8 button-head screws on a 50 mm circle go through the ring into the actuator's housing.", caution: "No longer than 8 mm: the housing's threads are 5.5 mm deep and the screw stops 0.7 mm short of the bottom.", basis: "kit" },
      { title: "Ring to the body", body: "Six more M3 × 8 button-head screws on a 67 mm circle go into the body's inserts, between the first six. The shoulder block covers all twelve later.", basis: "kit" },
      { title: "Arm cable port", body: "A 14 mm hole low and behind each socket is where the arm's cable enters the chest.", basis: "cad" },
    ],
  },
  {
    id: "cooling", stage: 3, aside: [1, 2], title: "Fan and heat plates",
    line: "Slide the fan up the rear wall from the door opening and bolt it from the back with four M3 × 16 and nuts. Slide a heat plate down the rails behind each shoulder actuator.",
    view: [Math.PI - 0.6, 0.38, 0.85, [0, Y(KIT.shoulder), 0], 1.5],
    acts: [{ put: ["fan"], from: by(DOWN, 0.11), fix: ["fan_bolt", "fan_nut"] }, { put: ["plate_L", "plate_R"], from: by(UP, 0.12) }],
    glass: ["body"],
    details: [
      { title: "Fan in from below", body: "The fan is 50 mm wide and the gap between the plate rails is 46 mm, so it does not pass between them from the front. From the top, the rear wall leans in over it. It goes in through the door opening and up behind the rails, flat against the rear wall.", basis: "cad" },
      { title: "Bolts and nuts", body: "A 50 × 50 × 10 mm fan sits behind the five slots. Four M3 × 16 pass through the wall and the fan from the back. The nuts go on from inside, 38 and 78 mm below the rim, beside the rails: reach them from the open top while the cap is off.", check: "The 40 mm hole spacing was written from memory, not a datasheet. Measure your fan.", basis: "kit" },
      { title: "Heat plates", body: "Each 90 × 85 × 3 mm aluminium plate slides down printed rails from the top, so it has to go in before the cap. RobStride rates the RS00's 5 N·m with a plate of this size as its heat sink.", basis: "kit" },
      { title: "Between plate and actuator", body: "The CAD leaves 1.4 mm between each actuator's rear face and its plate, and calls it a pad.", open: "The parts list has no thermal pad, and no screws for the four holes in each plate. Decide how the plate touches the actuator before the cap goes on.", basis: "open" },
    ],
  },
  {
    id: "chest-on", stage: 3, title: "Lower the chest onto the waist",
    line: "Lower the chest until the ring under its base plate sits in the bearing. Through the door opening, fit three 3 mm dowels and six M3 × 10 into the waist output.",
    view: [Math.PI + 0.55, 0.3, 0.95, [0, Y(0.03), 0], 1.5],
    rigs: { chest: by(UP, 0.1) }, lift: { rig: "chest", stage: 3 },
    acts: [{ seat: "chest" }, { fix: ["waist_dowel", "waist_rotor"] }],
    glass: ["body", "abdomen_housing"],
    details: [
      { title: "Before the tray and the door", body: "The six screws are in the middle of the chest floor, 64 mm inside the door opening, which is 100 mm wide and 102 mm high. With the tray in there is 33 mm above them. With the tray and the cap on, the only straight way to them is 247 mm down a 36 mm hole.", basis: "cad" },
      { title: "Lower it straight down", body: "The chest comes down with its base plate on. The kit checked this path clear at 2 to 40 mm above the abdomen.", basis: "kit" },
      { title: "Dowels", body: "Three 3 mm dowels go through the base plate into the output, on a 24.4 mm circle.", open: "The kit gives no length. The output's dowel holes are about 3 mm deep and the plate is 8 mm thick.", basis: "kit" },
      { title: "Six screws", body: "Six M3 × 10 socket-head screws on a 27 mm circle go down into the output. 5.0 mm of thread is engaged in holes 6.0 mm deep.", basis: "kit" },
      { title: "Later, for service", body: "The 36 mm holes in the tray and the cap line up with the waist output, so a driver about 250 mm long still reaches these screws from above once the chest is closed and the head is off.", basis: "cad" },
    ],
  },
  {
    id: "tray-door", stage: 3, title: "Tray, door and light ring",
    line: "Hook the tray onto the standoffs with four M3 × 6. Press in both magnets, hang the door on its pin, and press the light ring into the chest front.",
    view: [Math.PI + 0.5, 0.16, 0.85, [0, Y(0.08), 0], 1.5],
    rigs: { door: by(BACK, 0.08) },
    acts: [
      { put: ["electronics_tray"], from: [0, 0.004, -0.11], fix: ["tray_screw"] },
      { fix: ["magnet_body"] }, { put: ["service_door"], rig: "door", fix: ["magnet_door"] }, { seat: "door" }, { fix: ["hinge_pin"] },
      { put: ["core_light_ring"], from: by(FRONT, 0.06) },
    ],
    glass: ["body"],
    details: [
      { title: "Tray", body: "The tray goes in through the door opening, drops 4 mm onto the standoffs and slides 8 mm forward in its keyholes. Four M3 × 6 hold it. The shoulder sockets are 94 mm above the screws, so use a short driver through the door.", basis: "kit" },
      { title: "What goes on the tray", body: "The tray is a blank plate with 3.2 mm holes every 12 mm.", open: "The kit names no controller, CAN adapter or power supply. Its actuator sheet gives 48 V rated and CAN at 1 Mbps.", basis: "open" },
      { title: "Magnets before the door", body: "One 6 × 2 mm magnet presses into the catch inside the body, the other into the door's inner face, on the side away from the hinge. The door's goes in while the door is still in your hand: hung and shut, that face is inside the chest.", check: "Hold the two together before pressing them in, so they attract.", basis: "cad" },
      { title: "Door", body: "The door's two knuckles sit between the body's three, on the right-arm side. The 2 × 110 mm pin drops through all five from the top.", basis: "cad" },
      { title: "Light ring", body: "The ring presses into the 40 mm channel on the chest front. A 4 mm wire hole runs from the channel into the chest.", open: "The light behind it is not chosen.", basis: "cad" },
    ],
  },
  {
    id: "cap", stage: 3, title: "Shoulder cap",
    line: "Lower the cap onto the body and fix it with four M3 × 10. The heat plates only come out through the top, so close it last.",
    view: [0.6, 0.5, 0.85, [0, Y(0.2), 0], 1.5],
    acts: [{ put: ["shoulder_cap"], from: by(UP, 0.09), fix: ["cap_body"] }],
    details: [
      { title: "Four screws", body: "Four M3 × 10 go down through the cap into the inserts in the body's top rim, with 6.0 mm of thread engaged.", basis: "kit" },
      { title: "The hole through the cap", body: "The 36 mm hole in the cap lines up with the hole in the tray and with the waist output.", basis: "cad" },
    ],
  },
  {
    id: "l-upper", stage: 4, aside: [1, 2, 3], title: "Upper arm and elbow actuator",
    line: "Build the arm on the bench. Fix the twist RS00 in the upper part, bolt the lower part to its output from inside, then fit the elbow RS05 from the outer side.",
    view: armView("L", 0.06, 0.8, 1.1, 0.06),
    acts: upperActs("L"),
    details: [
      { title: "Which arm", body: "The kit's left arm, the files ending in _L, is the one on your left as you face the robot.", basis: "cad" },
      { title: "Why on the bench", body: "The kit builds the arm on the standing robot. With the arm hanging there, the elbow actuator's rear screws are 32 mm from the chest, the elbow pin's lock screw is 18 mm from the abdomen and the hand's inner screws are 19 mm from the thigh. Off the robot all of them are open.", basis: "cad" },
      { title: "Twist actuator", body: "The RS00 slides up into the bore from below, output down, connector toward the body. Its four M3 × 6 go in from the top. The shoulder block covers them once the arm is on.", basis: "kit" },
      { title: "Lower part to the twist output", body: "Three 3 mm dowels and six M3 × 8 go up into the output. The driver reaches them through the 34 mm hole in the bottom of the elbow and needs about 100 mm of shank.", caution: "Do this before the RS05 goes in. It blocks the way.", basis: "kit" },
      { title: "Elbow actuator", body: "The RS05 slides in from the outer side with its connector up, in the keyway. Four M3 × 12 go into its rear from the inner side. The forearm fork covers them next.", basis: "kit" },
      { title: "Cable port", body: "A 12 mm hole on the inner side, above the elbow, lets the cable out toward the body.", basis: "cad" },
    ],
  },
  {
    id: "l-forearm", stage: 4, aside: [1, 2, 3], title: "Forearm fork and twist actuator",
    line: "Fix the second RS05 inside the forearm from above. Slide the fork up over the elbow, bolt its outer cheek to the output with six M4 × 6, and fit the pivot pin.",
    view: armView("L", -0.04, 0.82, 1.1, 0.04),
    rigs: { fork: by(DOWN, 0.11) },
    acts: forearmActs("L"),
    details: [
      { title: "Forearm twist actuator", body: "The RS05 slides up into the forearm's bore, output down, connector to the inner side. Its four M3 × 12 go in from above before the fork goes on: the elbow covers them.", basis: "kit" },
      { title: "Fork over the elbow", body: "With the pivot pin out, the fork slides straight up over the elbow housing.", basis: "kit" },
      { title: "Outer cheek", body: "Three 4 mm pins and six M4 × 6 fix the outer cheek to the elbow output.", caution: "M4 × 6 and no longer. The RS05's output thread is only 3.5 mm deep.", basis: "kit" },
      { title: "Pivot pin", body: "The printed pin pushes in from the inner side and an M3 × 20 locks it into the elbow's insert.", basis: "kit" },
    ],
  },
  {
    id: "l-hand", stage: 4, aside: [1, 2, 3], title: "Lower forearm and hand",
    line: "Bolt the lower forearm to the twist output with three 4 mm pins and six M4 × 6 from the wrist end. Then fit the hand with four M3 × 8 from below.",
    view: armView("L", -0.15, 0.86, 1.0, 0.04),
    acts: handActs("L"),
    details: [
      { title: "Lower forearm", body: "Six M4 × 6 and three 4 mm pins go up into the forearm twist output. The driver reaches them through the open wrist end, before the hand is on.", caution: "M4 × 6 and no longer.", basis: "kit" },
      { title: "Hand", body: "Four M3 × 8 go up through the hand's flange into the forearm's inserts. The hand's own body is 41 mm below the screw heads, so use a hex key or a short driver.", basis: "kit" },
      { title: "Fixed for now", body: "The wrist has no servo yet. The hand is a one-piece stand-in.", basis: "kit" },
    ],
  },
  {
    id: "l-shoulder", stage: 4, title: "Left arm onto its shoulder",
    line: "Bolt the shoulder block and its roll RS00 to the chest. Hold the arm out, slide its fork over the block, let it hang, then bolt the cheek and fit the pin.",
    view: armView("L", 0.12, 0.9, 1.0, 0.12, 0.03),
    rigs: { arm: by(DOWN, 0.12) }, lift: { rig: "arm", stage: 4 },
    pose: armOut("L"),
    acts: shoulderActs("L"),
    details: [
      { title: "Dowels first", body: "The block has no openings for the dowels: once it is on, they are covered. Press the three 3 mm dowels into the output, then slide the block over them.", basis: "cad" },
      { title: "Block onto the output", body: "Six M3 × 16 socket-head screws go in through the six holes in the block's outer face, while its pocket is still empty.", caution: "5.5 mm of thread is engaged in holes 6.0 mm deep. Do not go longer.", basis: "kit" },
      { title: "Roll actuator", body: "The RS00 slides into the block from the front, output to the front and connector slot facing up. Four M3 × 6 go into its rear cover from behind the block, before the fork's rear cheek covers them.", basis: "kit" },
      { title: "Arm out to the side", body: "The fork slides onto the block along the arm's own line, so the arm starts about 70 mm short of its place. With the arm hanging, the hip and the thigh are there. Until the cheek is bolted the fork turns freely on the block: offer the arm up about 25° out to the side, then let it hang.", basis: "cad" },
      { title: "Front cheek", body: "Three 3 mm dowels and six M3 × 8 fix the front cheek to the roll actuator's output. With a fit dummy in the block, the holes line up only with the arm hanging.", basis: "kit" },
      { title: "Pivot pin", body: "The printed pin pushes in from the rear, through the rear cheek into the block, and an M3 × 20 locks it into the block's insert.", caution: "The arm's load is carried by the actuator's own bearing and this printed pin. No strength analysis has been done.", basis: "kit" },
    ],
  },
  {
    id: "r-upper", stage: 5, aside: [1, 2, 3, 4], title: "Right upper arm",
    line: "Build the right arm on the bench the same way with the _R parts: twist RS00 from above, lower part onto its output, then the elbow RS05.",
    view: armView("R", 0.06, 0.8, 1.1, 0.06),
    acts: upperActs("R"),
    details: [
      { title: "Mirror images", body: "The right arm's prints are mirror images of the left's and go together in the same order.", basis: "kit" },
      { title: "The RS00s", body: "An RS00's fixing holes are symmetric about its connector, so it sits in the right arm exactly as it does in the left.", basis: "cad" },
      { title: "The RS05s sit turned", body: RS05_TURN, caution: "Check both right-arm RS05 keyways with a dummy before buying actuators.", basis: "cad" },
    ],
  },
  {
    id: "r-forearm", stage: 5, aside: [1, 2, 3, 4], title: "Right forearm and hand",
    line: "Carry on down the right arm: the forearm fork with its own RS05, outer cheek and pivot pin, then the lower forearm and the hand.",
    view: armView("R", -0.1, 0.98, 1.05, 0.04),
    rigs: { fork: by(DOWN, 0.11) },
    acts: [...forearmActs("R"), ...handActs("R")],
    details: [
      { title: "Same order as the left", body: "The forearm's RS05 before its fork goes on. Pins and M4 × 6 into the twist output from the wrist end, then four M3 × 8 up through the hand's flange.", caution: "M4 × 6 and no longer.", basis: "kit" },
    ],
  },
  {
    id: "r-shoulder", stage: 5, title: "Right arm onto its shoulder",
    line: "As on the left: block and roll RS00 first. Hold the arm out, slide its fork over the block, let it hang, then bolt the front cheek and fit the pivot pin.",
    view: armView("R", 0.12, 0.9, 1.0, 0.12, 0.03),
    rigs: { arm: by(DOWN, 0.12) }, lift: { rig: "arm", stage: 5 },
    pose: armOut("R"),
    acts: shoulderActs("R"),
    details: [
      { title: "As on the left", body: "Three dowels into the output before the block. Six M3 × 16 through the block's outer face, the roll RS00 from the front, and its four M3 × 6 from behind before the fork is on.", caution: "M3 × 16 and no longer into the shoulder output.", basis: "kit" },
      { title: "Arm out to the side", body: "The hip and the thigh are under the hanging arm on this side too. Offer the arm up about 25° out, slide the fork on, and let it hang before bolting the cheek.", basis: "cad" },
    ],
  },
  {
    id: "neck", stage: 6, title: "Neck riser and rear of the head",
    line: "Screw the neck riser to the cap with four M3 × 8 from above. Then lower the rear half of the head onto it and fix it with four M3 × 8 from inside.",
    view: [Math.PI - 0.7, 0.3, 0.7, [0, Y(0.3), 0], 1.5],
    acts: [{ put: ["neck_riser"], from: by(UP, 0.07), fix: ["neck_cap"] }, { put: ["head_rear"], from: by(UP, 0.09), fix: ["head_neck"] }],
    details: [
      { title: "Neck riser", body: "Four M3 × 8 go down into the inserts in the cap, on a 40 mm square. The driver reaches them from above while the head is off: the head covers them.", basis: "kit" },
      { title: "Rear half of the head", body: "All four of the head's floor screws are in its rear half. Four M3 × 8 go down through the floor into the neck's inserts, with the front half still off. The roof of the rear half is 98 mm above them, so use a short driver.", basis: "cad" },
      { title: "Fixed for now", body: "The neck and the head's tilt have no servo yet. The 18 mm hole through the riser is for cables.", basis: "kit" },
    ],
  },
  {
    id: "head", stage: 6, title: "Front of the head, face and eyes",
    line: "Close the head with four M3 × 12 from the back. Then press or glue in the face panel and the two eye lenses.",
    view: [0.55, 0.1, 0.7, [0, Y(0.33), 0], 1.5],
    acts: [{ put: ["head_front"], from: by(FRONT, 0.08), fix: ["head_halves"] }, { put: ["face_panel"], from: by(FRONT, 0.06) }, { put: ["eye_lenses"], from: by(FRONT, 0.05) }],
    glass: ["head_rear"],
    details: [
      { title: "Head halves", body: "Four M3 × 12 go in from behind the head, down the four tubes, into the inserts in the front half.", basis: "kit" },
      { title: "Face and eyes", body: "The face panel sits in the recess on the front, and the two lenses in the panel's openings. Press them in or glue them.", basis: "kit" },
    ],
  },
  {
    id: "checks", stage: 7, title: "Move every joint by hand",
    line: "With the power off, turn each joint through its range and feel for rubbing. Set the elbow's software limit to 0 to 90°, and keep the hands clear of the thighs.",
    view: [0.45, 0.08, 2.4, [0, 0.6, 0], 1.7],
    acts: [], demo: true,
    details: [
      { title: "Ranges checked in CAD", body: "Shoulder pitch −45° to 180°. Shoulder roll 0 to 90° out to the side. Upper-arm twist ±90°. Elbow 0 to 90°. Forearm twist ±90°.", basis: "kit" },
      { title: "Elbow limit", body: "The forearm touches the upper arm past 90°.", caution: "Set 0 to 90° as the elbow's software limit before powering it.", basis: "kit" },
      { title: "Hands and thighs", body: HAND_THIGH, caution: "Before powering either twist, limit it to that range whenever the shoulder roll is under 5°.", basis: "cad" },
      { title: "Shoulder load", body: "By the kit's estimate the shoulder load is close to the RS00's rated torque, and a printed housing sheds less heat than the aluminium plate the rating assumes.", caution: "Bench-test one RS00 before buying all seven.", basis: "kit" },
      { title: "Swapping dummies for actuators", body: "Screws cut their own thread in a dummy. Replace one dummy at a time and confirm each connector reaches its slot.", basis: "kit" },
      { title: "Keep the feet bolted down", body: "With the arms moving, a free-standing figure this tall will tip. Nothing here has had a strength, stiffness or heat analysis.", basis: "kit" },
    ],
  },
];

/* ---- each step, worked out: what waits beside the robot, and when each thing moves ---- */
export const TIME = { hold: 0.85, gap: 0.24, fly: 0.75, slide: 0.55, fixGap: 0.38, fixFly: 0.55, drive: 0.35, seat: 0.95, lift: 0.6, swing: 1.2 };
/** a group's fasteners leave one after another, over this long */
export const spreadOf = (count: number) => Math.min(1.4, Math.max(0.3, count * 0.03));
/** the most entries a step lays out beside the robot */
export const TRAY = 12;
export type Cue =
  | { kind: "item"; slot: number; id: string; at: number; from: V3 | null; rig: string | null }
  | { kind: "fix"; slot: number; ranges: { id: string; from: number; count: number }[]; hw: string; count: number; at: number; rig: string | null };
export type FlatStep = Step & {
  index: number;
  /** its place in its stage, from 1 */
  n: number;
  of: number;
  cues: Cue[];
  seats: { rig: string; at: number }[];
  /** the pose changes the step makes part-way through, and when */
  swings: { at: number; pose: [JointId, Side, number][] }[];
  /** seconds until everything has arrived */
  end: number;
  /** what the whole step adds: catalogue parts with how many, and fastener kinds with how many */
  parts: { part: Part; qty: number }[];
  hardware: { kind: string; qty: number }[];
  cautions: number;
};
function flatten(step: Step, index: number): FlatStep {
  const cues: Cue[] = [], seats: FlatStep["seats"] = [], swings: FlatStep["swings"] = [];
  let t = TIME.hold + (step.lift ? TIME.lift : 0);
  for (const act of step.acts) {
    if (act.seat) { seats.push({ rig: act.seat, at: t }); t += TIME.seat + 0.1; continue; }
    if (act.pose) { swings.push({ at: t, pose: act.pose }); t += TIME.swing; continue; }
    const put = act.put ?? [];
    const fromOf = (id: string): V3 | null => (!act.from ? null : act.sided && id.endsWith("_R") ? [-act.from[0], act.from[1], act.from[2]] : act.from);
    put.forEach((id, i) => cues.push({ kind: "item", slot: cues.length, id, at: t + i * TIME.gap, from: fromOf(id), rig: act.rig ?? null }));
    if (put.length) t += (put.length - 1) * TIME.gap + TIME.fly + (act.from ? TIME.slide : 0);
    const fix = act.fix ?? [];
    let done = t;
    fix.forEach((ref, j) => {
      const ranges = (Array.isArray(ref) ? ref : [ref]).map(fixRange), count = ranges.reduce((n, r) => n + r.count, 0), at = t + j * TIME.fixGap;
      cues.push({ kind: "fix", slot: cues.length, ranges, hw: FASTENERS[ranges[0].id].kind, count, at, rig: act.rig ?? null });
      done = Math.max(done, at + spreadOf(count) + TIME.fixFly + TIME.drive);
    });
    t = done;
  }
  const parts = new Map<string, number>(), hardware = new Map<string, number>();
  for (const c of cues) {
    if (c.kind === "item") parts.set(ITEM[c.id].part, (parts.get(ITEM[c.id].part) ?? 0) + 1);
    else hardware.set(c.hw, (hardware.get(c.hw) ?? 0) + c.count);
  }
  const inStage = STEPS.filter((s) => s.stage === step.stage);
  return {
    ...step, index, n: inStage.indexOf(step) + 1, of: inStage.length, cues, seats, swings, end: t,
    parts: [...parts].map(([id, qty]) => ({ part: PART[id], qty })), hardware: [...hardware].map(([kind, qty]) => ({ kind, qty })),
    cautions: step.details.filter((d) => d.caution).length,
  };
}
export const FLAT: FlatStep[] = STEPS.map(flatten);
export const STAGE_START = STAGES.map((_, s) => FLAT.findIndex((f) => f.stage === s));
export const settleSeconds = (step: FlatStep) => Math.max(0.6, step.end);
/** the step each piece and each fastener is fitted in */
export const ITEM_STEP: Record<string, number> = {};
export const FIX_STEP: Record<string, number[]> = {}; // per fastener of the group
for (const id of Object.keys(FASTENERS)) FIX_STEP[id] = new Array(FASTENERS[id].at.length).fill(-1);
for (const step of FLAT) for (const c of step.cues) {
  if (c.kind === "item") ITEM_STEP[c.id] = step.index;
  else for (const r of c.ranges) for (let k = 0; k < r.count; k++) FIX_STEP[r.id][r.from + k] = step.index;
}

/* ---- the joints, for the last step: each in turn through the range the kit checked ---- */
export type JointId = "waist" | "pitch" | "roll" | "twist" | "elbow" | "ftwist";
/** `hold`: another joint kept turned while this one moves, in radians; `when` says so in words */
export const DEMO: { joint: JointId; name: string; says: string; from: number; to: number; seconds: number; hold?: [JointId, number]; when?: string }[] = [
  { joint: "waist", name: "Waist", says: "turns on the bearing", from: -0.5, to: 0.5, seconds: 4.2 },
  { joint: "pitch", name: "Shoulder pitch", says: "−45 to 180°", from: -0.785, to: 3.1416, seconds: 5.4 },
  { joint: "roll", name: "Shoulder roll", says: "0 to 90°", from: 0, to: 1.5708, seconds: 3.8 },
  { joint: "twist", name: "Upper-arm twist", says: "±90°", from: -1.5708, to: 1.5708, seconds: 4.4, hold: ["roll", 0.3], when: "with the arm 5° or more out to the side" },
  { joint: "elbow", name: "Elbow", says: "0 to 90°", from: 0, to: 1.5708, seconds: 3.8 },
  { joint: "ftwist", name: "Forearm twist", says: "±90°", from: -1.5708, to: 1.5708, seconds: 4.4, hold: ["roll", 0.3], when: "with the arm 5° or more out to the side" },
];
export const DEMO_SECONDS = DEMO.reduce((s, d) => s + d.seconds, 0);

/* ---- the finished robot, part by part: what the inspector lists before the build ---- */
export type Look = { glass?: "shells" | string[]; lit?: "actuators" | "fasteners" | string[] };
export type Topic = { id: string; view: View; look: Look; pin: V3 };
export const TOPICS: Topic[] = [
  { id: "size", view: [0.35, 0.08, 2.1, [0, 0.56, 0], 1.9], look: {}, pin: [0, Y(KIT.top) + 0.01, 0] },
  { id: "actuators", view: [0.5, 0.1, 1.5, [0, Y(0.05), 0], 1.45], look: { glass: "shells", lit: "actuators" }, pin: [-KIT.arm, Y(KIT.shoulder), 0.03] },
  { id: "printed", view: [-0.55, 0.1, 2.1, [0, 0.56, 0], 1.9], look: {}, pin: [-KIT.hip[0] + 0.006, Y(-0.26), 0.07] }, // on a thigh: the chest already carries three pins
  { id: "cooling", view: [Math.PI - 0.5, 0.3, 0.8, [0, Y(KIT.shoulder), 0], 1.5], look: { glass: ["body", "shoulder_cap", "service_door"], lit: ["fan", "plate_L", "plate_R"] }, pin: [0, Y(KIT.shoulder), -0.06] },
  { id: "waist", view: [0.6, 0.25, 0.95, [0, Y(-0.08), 0], 1.5], look: { glass: ["abdomen_housing", "body", "base_plate", "pelvis_display"], lit: ["act_waist", "bearing"] }, pin: [0, Y(-0.03), 0.05] },
  { id: "legs", view: [0.6, 0.12, 1.75, [0, Y(-0.38), 0], 1.45], look: { glass: ["pelvis_display", "knee_module_L", "knee_module_R", "foot_L", "foot_R"] }, pin: [KIT.knee[0], Y(KIT.knee[1]), KIT.knee[2] + 0.04] },
  { id: "fasteners", view: [-0.5, 0.1, 2.05, [0, 0.56, 0], 1.95], look: { glass: "shells", lit: "fasteners" }, pin: [KIT.arm, Y(KIT.elbow), 0.03] },
];
/** the last number is how far to step back on a phone, where the panel covers the lower half: far enough to keep the feet in the picture */
export const ALL_VIEW: View = [0.45, 0.1, 2.1, [0, 0.56, 0], 1.9];

/** totals the pages quote */
export const COUNTS = {
  printed: PARTS.filter((p) => p.kind === "print").reduce((n, p) => n + p.qty, 0),
  actuators: PARTS.filter((p) => p.kind === "actuator").reduce((n, p) => n + p.qty, 0),
  inserts: (HARDWARE_TOTAL.insert_m3 ?? 0) + (HARDWARE_TOTAL.insert_m4 ?? 0),
  screws: Object.entries(HARDWARE_TOTAL).filter(([k]) => /^m\d/.test(k)).reduce((n, [, v]) => n + v, 0),
  dowels: (HARDWARE_TOTAL.dowel_3 ?? 0) + (HARDWARE_TOTAL.dowel_4 ?? 0),
  fasteners: Object.values(HARDWARE_TOTAL).reduce((n, v) => n + v, 0),
};
