/* min-E, step by step: how the 64% InMoov goes together and where its electronics go.

   Gael Langevin has written no instructions for the 64% parts; the note with his MinMoov files
   says to follow the full-size tutorials. So each stage follows his tutorial for that part of
   the body, in his order, and every step says which of three things it rests on:
   - "tutorial": his written step. Bolt and ball sizes are his full-size ones times 0.64 and
                 have not been checked on a print.
   - "files":    no written step exists. Read from the part files and his photos.
   - "plan":     min-E's own electronics, placed as minEPlan.ts places them.

   Pieces name the real file: from the 64% download where it has one, otherwise the file from
   Gael's full-size library, to be printed at 64%.

   Every step also says where on the body it happens, so the 3D view can go there and mark it.
   A step that fits electronics is marked on those parts; the rest name a spot in body
   millimetres, read off this site's model of the robot at 64%. Pure data, no three.js. */
import { B, ITEMS, SERVO, SERVOS, TIES, WIRES, channelOf, cutMm, extensionMm, type V3 } from "./minEPlan";

/* ---- printed pieces ---- */
/** "official": Gael's 64% files. "community": Lecagnois's 64% files. "full": Gael's full-size file, printed at 64%. */
export type PieceFrom = "official" | "community" | "full";
const SETS = {
  forearm: ["Right hand(64%)", "official"], wrist: ["WristRight(64%)", "official"], hand: ["MinMoovHand.zip", "official"],
  bicep: ["BicepRight(64%)", "official"], shoulder: ["ShoulderRight(64%)", "official"], torso: ["Torso(64%)", "official"],
  torse: ["torse.zip", "community"], sternum: ["sternum.zip", "community"], dos: ["dos.zip", "community"], epaule: ["epaule.zip", "community"],
  crane: ["tete&craneAssemble.zip", "community"], bassin: ["bassin.zip", "community"], centre: ["bassinCentre.zip", "community"],
  legR: ["jambeDroite.zip", "community"], legL: ["jambeGauche.zip", "community"], mounts: ["supporarduino.zip", "community"],
  armR: ["mainbrasdoit064.zip", "community"], groin: ["cache_sexe.zip", "community"],
  neck: ["Neck", "full"], jaw: ["Face-and-Jaw", "full"], eyes: ["Eyes-mechanism", "full"], skull: ["Skull-and-Ears", "full"],
  stomTop: ["Top-Stomach", "full"], back: ["Back", "full"], ankle: ["Legs-Ankle", "full"],
  wristF: ["Rotation-Wrist", "full"], bicepF: ["Bicep", "full"], foreF: ["Forearm-and-Servo-Bed", "full"],
} as const satisfies Record<string, readonly [string, PieceFrom]>;
type SetKey = keyof typeof SETS;
/** `img` is a picture of the real file and `model` the same file as a small 3D model, at min-E's size */
export type Piece = { file: string; set: string; from: PieceFrom; img: string; model: string; qty: number; note?: string };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const p = (key: SetKey, file: string, qty = 1, note?: string): Piece =>
  ({ file, set: SETS[key][0], from: SETS[key][1], img: `/minmoov/parts/${key}--${slug(file)}.webp`, model: `/minmoov/parts3d/${key}--${slug(file)}.glb`, qty, note });

/* ---- the body in the 3D view ---- */
export const REGIONS = [
  "r_forearm", "r_hand", "r_bicep", "r_cover", "r_shoulder", "l_forearm", "l_hand", "l_bicep", "l_cover", "l_shoulder",
  "torso", "chest", "neck", "head", "eyes", "jaw", "face", "skull", "stomach_top", "stomach_mid",
  // the legs are their own model, one mesh per printed section (min-e-legs.glb)
  "thighs", "knees", "shins", "rods", "hips",
] as const;
export type Region = (typeof REGIONS)[number];
/** which part of the body a link of the robot model belongs to */
export const regionOf = (link: string): Region | null => {
  if (/(camera|eye|iris|eyesupport)/.test(link)) return "eyes";
  const arm = /^([rl])_(.+)_link$/.exec(link);
  if (arm) {
    const [, s, part] = arm as unknown as [string, "r" | "l", string];
    if (part === "forearm") return `${s}_forearm`;
    if (part === "bicep") return `${s}_bicep`;
    if (part === "bicepcover") return `${s}_cover`;
    if (part === "shoulder" || part === "shoulder_base") return `${s}_shoulder`;
    return `${s}_hand`;
  }
  const named: Record<string, Region> = {
    torso_link: "torso", chestplate_link: "chest", kinect2_link: "chest", head_tilt_link: "neck", head_base_link: "neck", head_link: "head",
    jaw_link: "jaw", face_link: "face", skull_link: "skull", left_ear_link: "skull", right_ear_link: "skull",
    top_stomach_link: "stomach_top", disk_link: "stomach_top", mid_stomach_link: "stomach_mid",
  };
  return named[link] ?? null;
};

/** camera: turn, tilt, distance, the point looked at, and how far to step back on a phone */
export type View = [number, number, number, V3, number?];
const BEHIND = Math.PI;
const VIEW = {
  all: [0.5, 0.1, 2.55, [0, 0.7, 0]],
  rFore: [-0.85, 0.12, 0.62, B(-141, 50, -8)],
  rHand: [-0.45, 0.06, 0.52, B(-141, -105, 0)],
  rBicep: [-0.95, 0.1, 0.6, B(-141, 215, -5)],
  rBicepBack: [BEHIND + 0.55, 0.1, 0.56, B(-141, 215, -20)],
  rShoulder: [-0.7, 0.14, 0.64, B(-112, 322, 0)],
  rHandTest: [-0.6, 0.08, 0.98, B(-141, 0, -15)],
  lArm: [0.75, 0.08, 1.2, B(141, 130, 0)],
  lFore: [0.85, 0.1, 0.9, B(141, 20, -8)],
  lBicepBack: [BEHIND - 0.55, 0.1, 0.56, B(141, 215, -20)],
  lShoulder: [0.7, 0.14, 0.64, B(112, 322, 0)],
  torso: [0.4, 0.1, 0.95, B(0, 285, 0)],
  torsoBack: [BEHIND - 0.3, 0.1, 0.9, B(0, 275, -20)],
  neck: [0.55, 0.1, 0.6, B(0, 405, -5)],
  neckBack: [BEHIND - 0.45, 0.12, 0.6, B(0, 405, -15)],
  // from the side, where a nod shows most
  nod: [1.15, 0.06, 0.74, B(0, 445, 8)],
  head: [0.5, 0.06, 0.62, B(0, 495, 5)],
  headSide: [1.25, 0.05, 0.6, B(0, 495, 0)],
  stomach: [0.45, 0.08, 0.72, B(0, 112, -5)],
  stomachBack: [BEHIND - 0.35, 0.08, 0.7, B(0, 122, -25)],
  pole: [0.5, 0.02, 0.9, B(0, -40, 0)],
  thighs: [0.55, 0.05, 1.05, B(0, -112, -35)],
  knees: [0.7, 0.04, 0.8, B(0, -258, -55)],
  shins: [0.6, 0.04, 1.0, B(0, -395, -65)],
  rods: [BEHIND - 0.6, 0.06, 1.55, B(0, -235, -50)],
  hips: [0.75, 0.1, 0.82, B(0, 5, -15)],
  feet: [0.6, 0.08, 0.8, B(0, -480, -60)],
  back: [BEHIND - 0.22, 0.08, 0.64, B(0, 268, -35)],
  backLow: [BEHIND - 0.2, 0.06, 0.6, B(-10, 205, -35)],
  backWide: [BEHIND - 0.14, 0.08, 1.18, [0, 0.98, -0.03], 1.62],
  chest: [0.3, 0.08, 0.85, B(0, 290, 20)],
  // both legs at once, then the legs with the pelvis they hang from
  legs: [0.6, 0.05, 1.5, B(0, -250, -45)],
  legsHung: [0.7, 0.06, 1.7, B(0, -225, -40)],
  closed: [0.4, 0.08, 1.75, B(0, 300, 0), 1.5],
} satisfies Record<string, View>;

/* ---- where a step happens ---- */
/** the middle of a servo's case */
const servoAt = (id: string): V3 => {
  const s = SERVOS.find((o) => o.id === id)!, [L, , H] = SERVO[s.cls].body;
  return [0, 1, 2].map((k) => s.pos[k] + (s.body[k] * L * 0.23 - s.shaft[k] * H * 0.5) / 1000) as V3;
};
const itemAt = (id: string): V3 => ITEMS.find((o) => o.id === id)!.pos;
const near = (a: V3, b: V3, d: number) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < d;
/** where the electronics a step fits are: each servo and part, and each cable at the end that plugs in */
const fittedAt = (ids: string[]): V3[] => {
  const out: V3[] = [];
  const mark = (p: V3) => { if (!out.some((o) => near(o, p, 0.03))) out.push(p); };
  for (const id of ids) {
    const [kind, key] = id.split(":");
    if (kind === "servo") mark(servoAt(key));
    else if (kind === "item") mark(itemAt(key));
    else if (kind === "ties") TIES.forEach((t) => mark(t.at));
  }
  for (const id of ids) {
    const [kind, key] = id.split(":"), w = kind === "wire" ? WIRES.find((o) => o.id === key) : undefined;
    if (w) mark(w.pts[w.pts.length - 1]);
  }
  return out.slice(0, 12);
};
/** the same spot on both sides of the body */
const both = (X: number, Y: number, Z: number): V3[] => [B(-X, Y, Z), B(X, Y, Z)];

/* ---- steps ---- */
export type Basis = "tutorial" | "files" | "plan";
export const BASIS: Record<Basis, string> = {
  tutorial: "Gael's tutorial, sizes × 0.64",
  files: "No written step. Read from the part files",
  plan: "min-E's own electronics plan",
};
export type Step = {
  title: string; body: string; basis: Basis;
  pieces?: Piece[];
  /** bolts, glue, grease and the like */
  hardware?: string[];
  /** what to test before going on */
  check?: string;
  /** what breaks if it is done wrong, or what has not been verified */
  caution?: string;
  /** where the 64% files differ from the full-size ones */
  differs?: string;
  /** electronics fitted in this step: "servo:<id>", "item:<id>", "wire:<id>", "ties" */
  installs?: string[];
  /** the parts of the body being worked on, when not the stage's own */
  focus?: Region[];
  view?: View;
  /** where on the body it happens, when the electronics it fits do not already say */
  spot?: V3 | V3[];
  /** its pieces are printed now and fitted later, so the 3D view keeps them beside the robot */
  aside?: boolean;
  /** its pieces are in the 3D view as themselves, standing where they go */
  posed?: boolean;
  /** a joint the 3D view moves to show the step's test */
  demo?: Demo;
};
export type Demo = "hand" | "jaw" | "nod";
export type Stage = {
  id: string; title: string; lede: string;
  /** the tutorial this stage follows */
  source?: { label: string; url: string };
  note?: string;
  focus: Region[]; view: View;
  /** the way new parts arrive in the 3D view */
  from: V3;
  steps: Step[];
};

const GLUE = "Glue: acetone on ABS, epoxy or cyanoacrylate on PLA";
const WOOD = "Small wood screws for the servo ears (3.5 × 16 mm at full size, about 2.2 × 10 mm here)";
const M2 = "about 1.9 mm here, so M2";
const M5 = "about 5.1 mm here, so M5";

export const STAGES: Stage[] = [
  {
    id: "prep", title: "Before the first part",
    lede: "Print settings, one servo of each size tested in a printed pocket, and the servos that must be opened before they go in.",
    source: { label: "MinMoov files, Gael Langevin", url: "https://inmoov.fr/?p=18035" },
    note: "Gael's note with the 64% files: there are no instructions for them, and the full-size ones show how the parts go together. He also gives the servo swap: an HS-805BB becomes an HK15298B size servo (40 × 20 mm), and an HK15298B becomes a JX-1109MG.",
    focus: [], view: VIEW.all, from: [0, 0, 1],
    steps: [
      {
        title: "Set up the slicer", basis: "tutorial",
        body: "Gael prints his Calibrator part first and checks that its pieces slide together. If they are tight, he sets the slicer's horizontal expansion to about −0.15 mm. His settings for the full-size robot are 30% infill, walls 2 to 2.5 mm thick, no raft, no support unless a step asks for it, and a brim on large parts.",
        caution: "At 64% every wall in the model is thinner. Whether his wall setting still holds has not been tested: print one gear and one shell and load them by hand before printing a whole arm.",
      },
      {
        title: "Test one servo of each size", basis: "plan",
        spot: [servoAt("r_shoulder_out"), servoAt("r_wrist")], aside: true,
        body: `Print the shoulder's servo holster and the wrist housing, and buy one ${SERVO.std.model} and one ${SERVO.micro.model}. The holster's pocket measures 41.0 × 20.5 mm in the file and the servo's body is ${SERVO.std.body[0]} × ${SERVO.std.body[1]} mm. The wrist housing has no opening over 28 mm, so it takes the micro servo only.`,
        pieces: [p("shoulder", "ServoHolsterV1_64"), p("wrist", "Rotawrist1V4_64")],
        check: "Both servos seat fully and their mounting ears reach the screw holes. Order the rest only after that.",
      },
      {
        title: "Open the ten servos that drive worm gears", basis: "tutorial",
        spot: ["r_shoulder_lift", "r_arm_roll", "r_elbow", "l_shoulder_lift", "l_arm_roll", "l_elbow", "waist_roll_l", "waist_roll_r", "waist_pan_l", "waist_pan_r"].map(servoAt),
        body: "On the full-size robot, a servo that drives a worm or a threaded piston has to turn several times, so it is opened: the potentiometer comes out and is mounted on the joint itself, and the stop on the output gear is cut off. Its three wires are cut and lengthened by 25 to 30 cm rather than unsoldered from the board. On min-E that is the shoulder lift, upper arm twist and elbow on each arm, and the four stomach servos. The other eight standard servos and all seven micro servos stay as bought.",
        hardware: ["Thin 3-core wire and heat-shrink for the potentiometer leads", "Note the wire colours before cutting: the right arm's twist servo is wired in the opposite order to the left"],
        caution: `Gael's warning is not to damage the gear when cutting the stop. This has not been tried on the ${SERVO.std.model}: open one and confirm its potentiometer can be moved out before doing ten.`,
      },
      {
        title: "Bench-test the electronics and set rest angles", basis: "plan",
        body: "Before anything is closed in, run the ESP32, one driver board and one 6 V regulator on the bench and move a servo from it. Then set each servo to the angle it is fitted at and mark it: 90° for the head, neck and wrist, 0° for the jaw and the hand when the lines are tied, 90° for the upper arm twist, 30° for the shoulder lift and 10° for the shoulder-out servo.",
        check: "The regulator reads 6.0 V under load before a servo is plugged in.",
      },
    ],
  },
  {
    id: "forearm", title: "Right forearm and wrist",
    lede: "Four shells glued in pairs, the wrist housing with its micro servo, and the two servos that pull the fingers.",
    source: { label: "Hand and Forarm, InMoov", url: "https://inmoov.fr/hand-and-forarm/" },
    note: "The tutorial is written for the right arm. The left is the same with mirrored parts.",
    focus: ["r_forearm"], view: VIEW.rFore, from: [-1, 0, 0],
    steps: [
      {
        title: "Glue the forearm shells in pairs", basis: "tutorial",
        spot: B(-141, 60, -15),
        body: "Break off the thin anti-warp supports. Glue robpart2 to robpart5 and robpart3 to robpart4, so the forearm becomes two halves that still open. Press the two nuts for the cover bolts into robpart5 while it is open.",
        pieces: [p("forearm", "robpart2V4_64"), p("forearm", "robpart5V4_64"), p("forearm", "robpart3V4_64"), p("forearm", "robpart4V4_64")],
        hardware: [GLUE, `2 nuts for the cover bolts (3 mm at full size, ${M2})`],
        differs: "Lecagnois's mainbrasdoit064.zip has the same shells already joined in pairs as brasdroitpartie1 and brasdroitpartie2.",
      },
      {
        title: "Glue the wrist housing to the forearm", basis: "tutorial",
        spot: B(-138, -30, -22),
        body: "Remove the support inside RotaWrist1. Glue it to the wrist end of robpart2 with its square part lined up with the single hole in robpart2. Gael calls this the correct way round; turned the other way the gears do not line up.",
        pieces: [p("wrist", "Rotawrist1V4_64")],
        hardware: [GLUE],
      },
      {
        title: "Fit the wrist servo and its gears", basis: "tutorial",
        body: `Screw the ${SERVO.micro.model} into RotaWrist1 and fit the small gear on its horn. Redrill RotaWrist2 so it turns freely, glue the cable holder to the servo, grease the gears with white silicone grease and mount RotaWrist3 on the large gear. Set the servo to 90° and line up the two screws before closing.`,
        pieces: [p("wrist", "WristGearsV5_64"), p("wrist", "RotaWrist2V3_64"), p("wristF", "RotaWrist3V3", 1, "Not in the 64% download"), p("wristF", "CableHolderWristV5", 1, "Not in the 64% download")],
        hardware: ["Small wood screws for the servo", "White silicone grease, one that does not attack plastic"],
        installs: ["servo:r_wrist"],
        check: "The hand end turns a half turn each way by hand with no tight spot.",
        differs: "The full-size wrist takes a standard servo. At 64% the housing has no opening over 28 mm, so it takes the micro servo.",
      },
      {
        title: "Mount the two hand servos", basis: "plan",
        body: `Gael's note says the small hand is meant for two standard servos in the forearm. They sit side by side across the widest part, where the inside measures 65 × 53 mm and the pair takes 41 × 38 mm. The servo bed in the 64% set has 26.7 mm pockets, drawn for the five finger servos of the full-size hand, so a ${SERVO.std.body[0]} mm servo does not go in it and the pair needs a bracket of its own.`,
        pieces: [p("forearm", "RobServoBedV5_64", 1, "Micro servos only"), p("armR", "support servo droit V4", 1, "Lecagnois's own support. Pockets not measured")],
        hardware: [WOOD],
        installs: ["servo:r_hand_a", "servo:r_hand_b"],
        caution: "No bracket for two standard servos has been published. It has to be drawn, and it fits at the widest part of the forearm only.",
      },
      {
        title: "Fit the pulleys and the line guides", basis: "tutorial",
        spot: [B(-140, 104, -22), B(-141, 5, -22), B(-141, 45, -22)],
        body: "Fit each pulley with its servo at 90°, then turn both servos to 0° before any line is tied, so the whole travel pulls the fingers closed. Screw the front and back line guides in between the servos and the wrist.",
        pieces: [p("foreF", "servo-pulleyX5", 1, "Not in the 64% download. Two of the five"), p("forearm", "RobCableFrontV3_64"), p("forearm", "RobCableBackV3_64")],
      },
      {
        title: "Leave the leads long and the cover off", basis: "plan",
        spot: B(-141, 140, -32), aside: true,
        body: "Three servo leads leave the forearm at the elbow end: the wrist's and the two hand servos'. Label them and leave them loose. They cross the elbow to the arm's driver board on the bicep in the wiring stage. The top cover stays off until the lines are tensioned.",
        pieces: [p("forearm", "topsurfaceUP5_64")],
      },
    ],
  },
  {
    id: "hand", title: "Right hand",
    lede: "The small hand Gael drew for the MinMoov: a one-piece palm, two-section fingers closed by link rods, and tendon lines to the forearm.",
    source: { label: "MinMoovHand files, Gael Langevin", url: "https://inmoov.fr/?p=18035" },
    note: "Gael has published the files and five photos of this hand, and no instructions. The finger steps are read from those; the line and wrist steps follow his full-size hand tutorial.",
    focus: ["r_hand"], view: VIEW.rHand, from: [-1, 0, 0],
    steps: [
      {
        title: "Clean the palm and open the hinge holes", basis: "files",
        spot: B(-138, -85, -27),
        body: "The palm prints as one piece with the knuckle forks on it. Clear the support from the forks and run a drill through every hinge hole so a pin turns freely. On the full-size hand the hinge pins are 3 mm bolts or lengths of 3 mm filament.",
        pieces: [p("hand", "PalmRightV1")],
        hardware: [`Hinge pins: 3 mm at full size, ${M2}. Measure the printed hole first`],
        differs: "Lecagnois's note with his 64% hand says he bought small springs, small bolts and small screws for it. He does not give sizes.",
      },
      {
        title: "Build the four fingers", basis: "files",
        spot: B(-140, -150, -28),
        body: "Each finger is a mid section and a tip. Hinge the mid section in its knuckle fork and the tip on the end of it. A flat link rod runs beside the mid section from the palm to the tip, so the tip curls as the mid section bends.",
        pieces: [p("hand", "FingerMid4.V3", 1, "Four mid sections in one file"), p("hand", "FingerTip4.V2", 1, "Four tips in one file"), p("hand", "FingerBielle.V2", 1, "Five link rods in one file")],
        check: "Each finger closes fully when the mid section is pushed, and falls open again.",
      },
      {
        title: "Add the thumb", basis: "files",
        spot: B(-95, -95, -30),
        body: "The thumb prints as two parts. Hinge it on the side of the palm in the same way, with the fifth link rod.",
        pieces: [p("hand", "Thumb.V1")],
      },
      {
        title: "Thread the tendon lines", basis: "tutorial",
        spot: [B(-138, -118, -27), B(-138, -46, -25)],
        body: "Gael uses braided fishing line rated 200 lb, not nylon, which stretches. In his photos of this hand a line loops over each knuckle and leaves through the wrist. Cut each line long, about 50 cm, and trim it once it is tied at the servo.",
        hardware: ["Braided fishing line, about 3 m in all", "Small tensioner springs"],
        caution: "Two servos pull five fingers, and which fingers share a servo is not published. One split that keeps a pinch grip: thumb and index on one servo, the other three on the second.",
      },
      {
        title: "Hinge the hand to the wrist", basis: "tutorial",
        spot: B(-138, -46, -24),
        body: "Wristlarge bolts to the turning end of the wrist and Wristsmall carries the little-finger side of the palm. Redrill the hinge holes, then run the lines through the three stacked holes in Wristlarge and on through Wristsmall without letting them cross. On the full-size hand the middle hole is kept for sensor wires.",
        pieces: [p("forearm", "WristlargeV4_64"), p("forearm", "WristsmallV3_64")],
        hardware: [`Wrist hinge bolts: 8 mm × 80, 60 and 40 mm at full size, ${M5}, about 50, 40 and 25 mm long`],
        caution: "The small palm was drawn after these wrist parts. Check that its hinge lines up with Wristlarge before gluing anything.",
      },
      {
        title: "Tie, tension and test", basis: "tutorial",
        spot: B(-140, 104, -22), focus: ["r_hand", "r_forearm"], view: VIEW.rHandTest, demo: "hand",
        body: "With both hand servos at 0° and the fingers open, tie each line to its pulley with no slack. Turn the servos slowly through their travel and watch every finger close and open. Fit the forearm's top cover once the lines run clean.",
        check: "No line rubs on a hinge bolt, and the wrist can turn both ways without tightening a line.",
      },
    ],
  },
  {
    id: "bicep", title: "Right bicep",
    lede: "The elbow's threaded piston, the gear that twists the upper arm, and the arm's driver board on the back of it.",
    source: { label: "Bicep, InMoov", url: "https://inmoov.fr/bicep/" },
    focus: ["r_bicep"], view: VIEW.rBicep, from: [-1, 0, 0],
    steps: [
      {
        title: "Fix the elbow gear to the forearm", basis: "tutorial",
        spot: B(-141, 145, -10),
        body: "The forearm goes on first. Glue the forearm's end cap to the elbow shaft gear with their square holes lined up, then glue that to robpart5.",
        pieces: [p("bicep", "elbowshaftgearV2_64")],
        hardware: [GLUE],
        differs: "The end cap, robcap3, is not in the 64% download. Print Gael's full-size file at 64%.",
        focus: ["r_bicep", "r_forearm"],
      },
      {
        title: "Join RotMit to the twist gear", basis: "tutorial",
        spot: B(-141, 275, 0),
        body: "Seat RotMit on RotGear at the angle where their marks match and clamp them while the screws go in. There must be no play between the two, and no screw tip may stand proud inside the gear.",
        pieces: [p("bicep", "RotMitV2_64"), p("bicep", "RotGearV4_64")],
      },
      {
        title: "Mount the twist servo on RotCenter", basis: "tutorial",
        body: "Use an opened servo. Fit it to RotCenter with its horn loose, tighten it, then screw RotWorm to the horn with four small screws. Drop RotGear into RotCenter, run the servo to bed the teeth in, clean out the dust, grease, and close with RotTit. The servo's potentiometer sits in RotPotentio with its metal tab in the gap.",
        pieces: [p("bicep", "RotCenterV2_64"), p("bicep", "RotWormV2"), p("bicep", "RotTitV2_64"), p("bicep", "RotPotentioV2_64")],
        hardware: ["Bearing balls in the two races: 27 in RotCenter and 31 in RotMit, 6 mm at full size. The race is about 3.8 mm here: measure it before buying balls", "Grease"],
        installs: ["servo:r_arm_roll"],
        check: "The gear turns a full circle by hand before the servo is powered. Rest angle 90°.",
      },
      {
        title: "Build the upper-arm frame", basis: "tutorial",
        spot: B(-141, 215, -5),
        body: "Fix the two high side plates to RotMit, add the piston base with its spacer between them, then the two low side plates and the reinforcers. Screw it together and test the elbow before gluing any of it.",
        pieces: [p("bicep", "HighArmSideV2_64", 2), p("bicep", "PistonbaseantiV2_64"), p("bicep", "spacerV1_64"), p("bicep", "LowArmSideV1_64", 2), p("bicep", "reinforcerV1_64", 2)],
      },
      {
        title: "Mount the elbow servo and its piston", basis: "tutorial",
        body: "The second opened servo goes in the servo holder, whose pocket measures 41.1 × 20.5 mm. Fix the servo base and the threaded piston to its horn and wind the piston into the greased piston base.",
        pieces: [p("bicep", "ServoHolderV1_64"), p("bicep", "ServoBaseV1_64"), p("bicep", "PistonanticlockV2_64")],
        hardware: [WOOD, "Grease on the piston thread"],
        installs: ["servo:r_elbow"],
      },
      {
        title: "Set the elbow's potentiometer", basis: "tutorial",
        spot: B(-141, 148, -5),
        body: "Hold the arm straight, with the gap at the base of the arm closed, and command 0°. Turn the potentiometer until the servo stops, then fit the small gear on it and clip the gear holder over the elbow gear.",
        pieces: [p("bicepF", "gearpotentioV1", 1, "Not in the 64% download"), p("bicepF", "GearHolderV1", 1, "Not in the 64% download")],
        check: "Step the elbow from 0° to 60° in 10° steps.",
        caution: "Driving the elbow past its range breaks the threaded piston.",
      },
      {
        title: "Mount the arm's driver board", basis: "plan",
        body: "The right arm's PCA9685 goes on the back of the bicep, where the full-size robot has its elbow breakout. Solder the A0 address jumper so it answers at 0x41. The forearm narrows to 41 × 26 mm inside, so the board does not fit there beside the servos.",
        hardware: ["4 nylon spacers and M2.5 screws", "A printed bracket: the board is 62.5 mm long and the flat back of the bicep is about 59 × 60 mm. Not drawn yet"],
        installs: ["item:pcaR"],
        view: VIEW.rBicepBack,
      },
      {
        title: "Run the cables, then the covers", basis: "tutorial",
        spot: B(-141, 215, 22), aside: true,
        body: "Lay the servo and potentiometer cables down the frame and hold them with aluminium tape, clear of the gear. The three covers are glued on last. Leave them off until the wiring stage is done.",
        pieces: [p("bicep", "ArmTopCover1_64"), p("bicep", "ArmTopCover2_64"), p("bicep", "ArmTopCover3_64")],
      },
    ],
  },
  {
    id: "shoulder", title: "Right shoulder",
    lede: "Two worm gears on ball races carry the arm; a third servo and a threaded piston move the shoulder out from the torso.",
    source: { label: "Shoulder and Torso, InMoov", url: "https://inmoov.fr/shoulder-and-torso/" },
    focus: ["r_shoulder"], view: VIEW.rShoulder, from: [-1, 0, 0],
    steps: [
      {
        title: "Prepare the printed parts", basis: "tutorial",
        spot: B(-112, 322, 0),
        body: "PivMit, PivTit and the servo holster print with support: remove it. Glue the captive nuts into their pockets and press PivPotentio into place.",
        pieces: [p("shoulder", "PivMitV1_64"), p("shoulder", "PivTitV1_64"), p("shoulder", "ServoHolsterV1_64"), p("shoulder", "PivPotentioV2_64")],
        hardware: [`Captive nuts: 3 mm at full size, ${M2}`],
      },
      {
        title: "Mount the lift servo on PivCenter", basis: "tutorial",
        body: "Glue PivTit to the servo holder plate; the holster must stay free to turn. Screw PivWorm to the horn of an opened servo. Grease the race in PivCenter, lay in the balls, set PivGear in the right way up and screw PivTit down. Engage the servo and fix it with four wood screws.",
        pieces: [p("shoulder", "PivCenterV2_64"), p("shoulder", "PivWormV2_64"), p("shoulder", "PivGearV4_64"), p("shoulder", "ServoHolderV1_64")],
        hardware: ["27 balls in PivCenter, 6 mm at full size. The race is about 3.8 mm here", `Hex bolts through PivTit: 3 × 35 mm at full size, ${M2}, about 22 mm long`, WOOD, "Grease that does not attack plastic"],
        installs: ["servo:r_shoulder_lift"],
        differs: "Lecagnois's epaule.zip has versions of PivCenter and RotCenter cut for a bearing in place of loose balls (pivcenterleft64roulement, rotcenter64roulement).",
      },
      {
        title: "Route the cables and wire the potentiometer", basis: "tutorial",
        spot: B(-122, 322, -16),
        body: "Tie the cables down with zip ties. The servo cables pass through the hollow of PivGear; the potentiometer's cable does not. Add PivMit over its 31 balls and solder the potentiometer's three wires.",
        hardware: ["31 balls in PivMit", "Small zip ties"],
      },
      {
        title: "Join the shoulder to the upper arm", basis: "tutorial",
        spot: B(-141, 288, 0),
        body: "RotCenter, with its balls and the twist gear already in it, closes onto PivMit with RotTit. Glue the two PivConnectors across the joint with acetone; Gael notes that this joint takes a lot of load. RotMit is marked FRONT. The screws through the sides must not stand proud inside.",
        pieces: [p("shoulder", "PivConnectorV1_64", 2), p("shoulder", "RotCenterV2_64", 1, "The same part as in the bicep set")],
        focus: ["r_shoulder", "r_bicep"],
      },
      {
        title: "Mount the shoulder-out servo", basis: "tutorial",
        body: "The third servo is not opened. It sits in the servo holster with PistonClavi screwed to its horn by four small bolts, and the piston winds into PistonBase. Check that the piston runs freely in the base before the servo goes in.",
        pieces: [p("shoulder", "PistonClaviV3_64"), p("shoulder", "PistonBaseV6_64")],
        hardware: [`4 bolts into the horn: 3 × 12 mm at full size, ${M2}, about 8 mm long`],
        installs: ["servo:r_shoulder_out"],
        caution: "Keep this servo between 0° and 80°. Past that the piston breaks.",
      },
      {
        title: "Set the rest angles and test one servo at a time", basis: "tutorial",
        spot: ["r_shoulder_out", "r_shoulder_lift", "r_arm_roll"].map(servoAt), focus: ["r_shoulder", "r_bicep"],
        body: "Gael's rest positions are 10° for the shoulder-out servo, about 30° for the lift and 90° for the twist. Power one servo at a time and move it a little each way before trusting its full range.",
        check: "Lift, twist and shoulder-out each move alone, with nothing catching a cable.",
      },
    ],
  },
  {
    id: "left", title: "Left arm",
    lede: "The same four stages again in mirror image.",
    source: { label: "Shoulder and Torso, InMoov", url: "https://inmoov.fr/shoulder-and-torso/" },
    note: "The 64% download has right-side sets only, plus a left palm. In Gael's full-size library the housings, shells and covers have left versions, and the worms, gears and pistons are the same on both sides.",
    focus: ["l_forearm", "l_hand", "l_bicep", "l_shoulder"], view: VIEW.lArm, from: [1, 0, 0],
    steps: [
      {
        title: "Mirror the housings, not the gears", basis: "files",
        aside: true,
        body: "Mirror every shell, housing, plate and cover of the four right-side sets in the slicer. Print the worms, the gears and the threaded pistons as they are: a mirrored worm turns the joint the wrong way for its servo.",
        pieces: [p("hand", "PalmLeftV1"), p("epaule", "LeftPivTitV064", 1, "Lecagnois's left version"), p("epaule", "LeftRotcenterV64", 1, "Lecagnois's left version"), p("epaule", "leftpivcenterv364", 1, "Lecagnois's left version")],
        focus: [],
      },
      {
        title: "Left forearm, wrist and hand", basis: "tutorial",
        view: VIEW.lFore,
        body: "Build it as the right one: shells in pairs, wrist housing square to the single hole, micro servo and gears, the two hand servos on their bracket, then the hand and its lines.",
        installs: ["servo:l_wrist", "servo:l_hand_a", "servo:l_hand_b"],
        focus: ["l_forearm", "l_hand"],
      },
      {
        title: "Left bicep and its driver board", basis: "tutorial",
        body: "Two opened servos again, for the twist and the elbow. The left twist servo's motor and potentiometer wires go the opposite way round to the right arm's. The left arm's PCA9685 keeps the default address, 0x40, with no jumper soldered.",
        installs: ["servo:l_arm_roll", "servo:l_elbow", "item:pcaL"],
        focus: ["l_bicep"], view: VIEW.lBicepBack,
      },
      {
        title: "Left shoulder", basis: "tutorial",
        view: VIEW.lShoulder,
        body: "Lift servo on PivCenter, the joint closed with its two glued connectors, and the shoulder-out servo in its holster. Gael wires the left shoulder servo to turn the opposite way to the right one.",
        installs: ["servo:l_shoulder_lift", "servo:l_shoulder_out"],
        focus: ["l_shoulder"],
        check: "With both arms on the bench, the same command lifts both forward.",
      },
    ],
  },
  {
    id: "torso", title: "Torso",
    lede: "A frame of flat plates that clip together front to back. It carries both shoulders and the servo that nods the head.",
    source: { label: "Shoulder and Torso, InMoov", url: "https://inmoov.fr/shoulder-and-torso/" },
    focus: ["torso"], view: VIEW.torso, from: [0, 0, 1],
    steps: [
      {
        title: "Print both sides of the plates", basis: "files",
        spot: B(0, 285, -8),
        body: "Gael's 64% torso set holds one of each plate. The full-size torso has a left and a right version of the large plates, so print each of these once as it is and once mirrored. The sternum and the throat block are single parts.",
        pieces: [p("torso", "HomPlateBackV1_64", 2, "One mirrored"), p("torso", "HomPlateBackLowV1_64", 2, "One mirrored"), p("torso", "HomPlateFrontV1_64", 2, "One mirrored"), p("torso", "HomLowBackV1_64", 2), p("torso", "HomLowFrontV1_64", 2), p("torso", "ChestLowV1_64", 2)],
        differs: "Lecagnois's torse.zip has the plates joined left to right (torcedos, torceface, torcedos2). Some of those files are saved at full size, 311 mm wide: check the size in the slicer and scale to 64% before printing.",
      },
      {
        title: "Build the back of the frame", basis: "tutorial",
        spot: B(0, 300, -30),
        body: "Remove the support under PistonBase and make sure each PistonClavi turns freely in it. Clip a PistonBase and a ClaviBack to one back plate, then add the other side.",
        pieces: [p("shoulder", "ClaviBackV1_64", 2, "One mirrored")],
        view: VIEW.torsoBack,
      },
      {
        title: "Build the front and seat the nod servo", basis: "tutorial",
        body: "The throat block and the sternum clip to the two ClaviFront plates. The two ThroatLower plates go under them with a servo holster between them: this holds the servo that nods the head, and it has to go in now, before the frame is closed. On min-E that servo stands in the slot in the upper back with its lead coming out underneath.",
        pieces: [p("torso", "SternumV1_64"), p("torso", "ThroatHoleV2_64"), p("torso", "ThroatLowerV1_64", 2), p("shoulder", "ClaviFrontV2_64", 2, "One mirrored"), p("shoulder", "ServoHolsterV1_64", 1, "A third holster, for the neck")],
        hardware: [WOOD],
        installs: ["servo:head_tilt"],
      },
      {
        title: "Join front to back", basis: "tutorial",
        spot: both(92, 285, -8),
        body: "Press the front onto the back, with the low plates and the chest-low plates between them. The front clips and the back clips are different shapes, so a plate only goes one way. Clamp the frame square while any glue sets.",
        hardware: ["Clamps"],
      },
      {
        title: "Hang both shoulders", basis: "tutorial",
        spot: both(100, 328, 0),
        body: "Each shoulder hangs between its ClaviFront and ClaviBack on one long bolt. Clip the potentiometer holder for the lift joint onto ClaviBack.",
        pieces: [p("shoulder", "PivPotHolderV2_64", 2, "One mirrored")],
        hardware: [`Shoulder bolt: 8 × 90 mm at full size, ${M5}, about 60 mm long. One each side`],
        focus: ["torso", "r_shoulder", "l_shoulder"],
        check: "Each shoulder swings out and back on its piston without touching the frame.",
      },
    ],
  },
  {
    id: "neck", title: "Neck",
    lede: "Three threaded pistons under a ball joint: one nods the head, two tilt it. A gear on top turns it.",
    source: { label: "Neck and Jaw, InMoov", url: "https://inmoov.fr/neck-and-jaw/" },
    note: "Gael's written tutorial covers his older neck, with one piston. For the current neck he has posted a video and no text, so the two tilt pistons here are read from the part files. No neck files exist at 64%: print his full-size ones at 64%.",
    focus: ["neck"], view: VIEW.neck, from: [0, 1, 0],
    steps: [
      {
        title: "Print the neck parts at 64%", basis: "files",
        spot: B(0, 405, -5),
        body: `Scale these in the slicer. The pockets shrink with them: the holder for the two tilt servos was drawn for a 40 × 20 mm servo, so at 64% it is about 26 × 13 mm, the size of the ${SERVO.micro.model}.`,
        pieces: [p("neck", "NeckV3"), p("neck", "NeckJointLowerV5"), p("neck", "NeckPlateV2"), p("neck", "NeckPlateHighV2"), p("neck", "NeckBoltsV2")],
        caution: "The scaled pockets were not measured. Print the servo holder alone and try a servo in it first.",
      },
      {
        title: "Stand the neck on the throat block", basis: "tutorial",
        spot: B(0, 380, -5),
        body: "Screw the neck column to the throat block at the top of the torso. The ball joint sits on top of the column and carries the plate the head turns on.",
        focus: ["neck", "torso"],
      },
      {
        title: "Fit the front piston to the nod servo", basis: "tutorial",
        spot: B(0, 362, 12), demo: "nod", view: VIEW.nod,
        body: "Set the nod servo in the torso to 90°. Wind the front piston into its base until the neck plate lies flat, then screw the piston to the servo's horn without letting the servo move. Fix the top of the piston to the neck plate with its bolt.",
        pieces: [p("neck", "NeckPistonFrontV2"), p("neck", "NeckPistonBaseFrontV1")],
        hardware: [`Pivot bolt: 8 mm at full size, ${M5}, or one of the printed bolts in NeckBolts`, "Grease on the thread"],
        check: "Run the servo slowly from 0° to 180°: the head plate should nod down and up through its whole travel.",
      },
      {
        title: "Fit the two tilt servos and side pistons", basis: "files",
        body: "Gael's hardware list gives two servos for tilting the neck, one as master and one as slave. They sit in the servo holder on its pivot, one each side of the column, each winding a side piston that pushes the head plate up on its side.",
        pieces: [p("neck", "NeckServoHolderV2"), p("neck", "NeckServoPivotV2"), p("neck", "NeckPistonSideV1", 2), p("neck", "PistonBaseSideV2")],
        installs: ["servo:head_roll_l", "servo:head_roll_r"],
        view: VIEW.neckBack,
        caution: "The two servos work against each other if they are not matched: one must rise by exactly what the other drops. Test them with the head off.",
      },
      {
        title: "Mount the head-turn servo and its gear", basis: "tutorial",
        body: "Fix the main gear to the top of the neck. Pass the servo gear through the gear holder and screw the servo's own horn to it. Set the servo to 90°, push it onto the horn and fix it with its screw. Lower the assembly onto the main gear with grease, the gear holder facing straight back, and screw the ring to the main gear with no play.",
        pieces: [p("neck", "MainGearV2"), p("neck", "ServoGearV2"), p("neck", "GearHolderV2"), p("neck", "RingV2")],
        hardware: ["A magnetised screwdriver for the horn screw", "Grease"],
        installs: ["servo:head_pan"],
        focus: ["neck", "head"],
      },
    ],
  },
  {
    id: "head", title: "Head",
    lede: "Everything inside goes in first: the jaw servo, the eye mechanism and the camera. The skull closes last.",
    source: { label: "Neck and Jaw, InMoov", url: "https://inmoov.fr/neck-and-jaw/" },
    note: "Gael's head page says to assemble the mechanisms inside the head before putting the shell together. The eye steps follow his Eye Mechanism page. The 64% download holds no official head: these are his full-size files at 64%.",
    focus: ["head"], view: VIEW.head, from: [0, 1, 0],
    steps: [
      {
        title: "Fit the jaw servo behind the turn servo", basis: "tutorial",
        body: "Wind the jaw piston into the jaw hinge until the two are offset by 1 cm at full size, 6 mm here. Set the jaw servo to 0° and fit the hinge to its horn at a right angle to the servo. Screw SkullServoFix over the head-turn servo with four screws, slide the jaw servo through it and fix it with four more.",
        pieces: [p("jaw", "JawPistonV1"), p("jaw", "JawHingeV3"), p("neck", "SkullServoFixV1")],
        installs: ["servo:jaw"],
        caution: "Gael's note on the jaw: the servo can only turn from 0° to about 20°, and more may break something. Find the real limit by hand before powering it.",
      },
      {
        title: "Build the face frame", basis: "tutorial",
        spot: B(0, 490, 62),
        body: "Clip a FaceHolder on each side with pliers. Fix LowBack to the gear holder: it is the back of the skull. TopMouth and Eyeglass make the front of the face. SideHear prints as one part and is split in two by cutting its small joints.",
        pieces: [p("neck", "FaceHolderV4", 2), p("jaw", "LowBackV5"), p("jaw", "TopMouthV4"), p("jaw", "EyeglassV4"), p("jaw", "SideHearV5")],
        focus: ["head", "face"],
      },
      {
        title: "Hang the jaw", basis: "tutorial",
        spot: B(0, 452, 40), demo: "jaw",
        body: "Remove the printed support from the jaw. Screw the jaw support to it with its flat faces on the inside. Tip the head back, slide the jaw in from below and fix the supports to the hinges with screws and washers.",
        pieces: [p("jaw", "JawV4"), p("jaw", "JawSupportV1")],
        focus: ["jaw", "head"],
        check: "The jaw drops under its own weight and the servo lifts it closed.",
      },
      {
        title: "Build the eye mechanism", basis: "tutorial",
        body: "EyeSupport prints with support: remove it, then redrill and tap its holes. Set both eye servos to 0°, the second one with its horn at about 45°. Fit the eye holder, the curved hinge, the two eye plates and the two straight hinges, then the eyeballs.",
        pieces: [p("eyes", "EyeSupportV5"), p("eyes", "EyeHolderV1"), p("eyes", "EyeHingeCurveV1"), p("eyes", "EyePlateLeftV1"), p("eyes", "EyePlateRightV1"), p("eyes", "EyeHingeV2", 1, "Two hinges in one file"), p("eyes", "2xEyeBallFullV2")],
        hardware: [`Screws: 3 mm at full size, ${M2}`],
        installs: ["servo:eyes_pan", "servo:eyes_tilt"],
        focus: ["eyes", "head"],
        check: "No cable touches the mechanism. Start with a small range, 30° to 120°, and widen it.",
        caution: "The full-size mount holds 9 g servos. At 64% it may be too small for any servo: print it and try one before buying the pair.",
      },
      {
        title: "Mount the camera", basis: "plan",
        body: "The plan has one Pi camera in the forehead, where Lecagnois's 64% head carries it, on a 500 mm ribbon that runs down the back of the neck to the Pi. Gael's own head carries its cameras in the eyeballs, on supports drawn for two webcams he names, so the Pi camera needs a mount of its own.",
        installs: ["item:camera"],
        focus: ["eyes", "head"],
        caution: "No mount for a Pi camera at 64% has been drawn.",
      },
      {
        title: "Print the skull and leave it off", basis: "files",
        spot: B(0, 535, 0), aside: true,
        body: "The two top halves, the back of the skull and the ears go on last, and none of Gael's pages gives their order. Leave them off until the head's five servo leads and the camera ribbon have been tested.",
        pieces: [p("skull", "TopskullLeftV4"), p("skull", "TopskullRightV4"), p("skull", "TopBackskullV4"), p("skull", "EarLeftV1"), p("skull", "EarRightV1")],
        focus: ["head", "face"], view: VIEW.headSide,
        differs: "The 64% download has a different head by Lecagnois, joined into two prints: tete064 and crane064. It is the older head with the camera in the skull, and its eye mounts are his own.",
      },
    ],
  },
  {
    id: "stomach", title: "Stomach",
    lede: "Two servos and two worms turn the body on the pelvis. Two more, on threaded pistons, lean it from side to side.",
    source: { label: "Mid Stomach, InMoov", url: "https://inmoov.fr/mid-stomach/" },
    note: "Gael says of these three pages that they are unfinished and their photos unsorted. The steps follow his Mid Stomach, Low Stomach and Top Stomach pages. The 64% parts are Lecagnois's, some of them joined into larger prints.",
    focus: ["stomach_mid"], view: VIEW.stomach, from: [0, -1, 0],
    steps: [
      {
        title: "Glue the base of the mid stomach", basis: "tutorial",
        spot: B(0, 40, 0),
        body: "Check first that the stomach gear passes through the base. At full size the base is four parts glued together on a flat surface; Lecagnois's 64% file has them joined into one print. Screw the front hip cover to it.",
        pieces: [p("bassin", "basin064", 1, "The four base parts, joined"), p("bassin", "StromGearH064Xy60"), p("bassin", "HipCoverFrontV64")],
        hardware: [`Screws: 3 mm at full size, ${M2}`],
        differs: "bassin.zip also has the base cut for larger servos (bassin064Grandservo) and StomGearV2 saved at full size, 94 mm across. Use the 64% gear, StromGearH064Xy60.",
      },
      {
        title: "Mount the two turn servos and their worms", basis: "tutorial",
        body: "Screw a worm to the horn of each servo and fix the servos in the base with wood screws, one each side of the gear. Grease the worms and lower the stomach gear between them. The potentiometer sits on its holder, glued to the base cap, and the cap screws down over the gear.",
        pieces: [p("bassin", "midwormH64xy62", 2), p("bassin", "MidPotHolder64"), p("bassin", "botcapcomplet64", 1, "Both cap halves, joined")],
        hardware: [WOOD, "Cap screws: 4 mm at full size, about 2.6 mm here, so M2.5", "Grease"],
        installs: ["servo:waist_pan_l", "servo:waist_pan_r"],
        caution: "At full size the two servos run as one: both motors on one servo's control board with one potentiometer, the second motor's wires reversed. The plan gives each its own output on the driver board. Decide which before wiring; two servos on separate outputs with no shared feedback will fight.",
      },
      {
        title: "Fit the low plates and the ball race", basis: "tutorial",
        spot: [B(67, 30, -2), B(-67, 30, -2), B(0, 98, 0)],
        body: "Clamp the two low plates in place and screw them with countersunk heads. Grease the flat bed, lay in the balls, and fix the stomach gear to its attach ring with four screws. Snug, not tight: the body has to turn on the balls.",
        pieces: [p("bassin", "TStoLowLeft64"), p("bassin", "TStoLowRightV64"), p("centre", "StoGearAttach64")],
        hardware: ["65 to 70 balls, 6 mm at full size. The race is about 3.8 mm here: measure it", "4 screws into the gear: 4 mm at full size, so M2.5"],
        check: "The top turns a quarter turn each way by hand, smoothly.",
      },
      {
        title: "Mount the two lean servos and their pistons", basis: "tutorial",
        body: "Each lean servo stands in a holster in the top stomach with a threaded piston on its horn. The pistons push the two roll plates, which rock on the servo-back pivot. On min-E the servos stand in the two windows of the stomach frame, their ends flush with its back.",
        pieces: [p("stomTop", "TStoServoHolsterV2", 1, "Not in the 64% download"), p("stomTop", "TStoPistonLeftV2", 1, "Not in the 64% download"), p("stomTop", "TStoPistonRightV2", 1, "Not in the 64% download"), p("centre", "ServoBackV64"), p("centre", "grouperoll64", 1, "The roll plates, joined")],
        hardware: [WOOD, "Grease on the threads"],
        installs: ["servo:waist_roll_l", "servo:waist_roll_r"],
        focus: ["stomach_top"],
        caution: "Gael runs this pair from one control board and one 5 kΩ potentiometer on TStomPotHolder too. The same choice applies as for the turn servos.",
      },
      {
        title: "Join the stomach to the torso", basis: "tutorial",
        spot: B(0, 168, 0),
        body: "The front and back stomach plates carry the torso's low plates, and the rotating centre sits on its own ring of balls under the disk.",
        pieces: [p("centre", "tstomrotfron64"), p("centre", "stofrontstandv2"), p("centre", "tstobackstandcomplet", 1, "220 mm wide: check its scale"), p("stomTop", "DiskExternV2", 4, "Not in the 64% download"), p("stomTop", "DiskUnderV1", 1, "Not in the 64% download")],
        hardware: ["50 to 60 balls for the top race", "Bolts: M4 × 16 and × 25 and M8 × 35 at full size, so M2.5 and M5 here"],
        focus: ["stomach_top", "stomach_mid", "torso"],
      },
      {
        title: "Mount the stomach's driver board", basis: "plan",
        body: "The fourth PCA9685 goes on the back of the stomach frame, next to the four servos it drives, with its servo pins facing down. Solder both the A0 and A1 jumpers so it answers at 0x43.",
        hardware: ["4 nylon spacers and M2.5 screws"],
        installs: ["item:pcaLow"],
        focus: ["stomach_top"], view: VIEW.stomachBack,
      },
      {
        title: "Fit the hip covers", basis: "tutorial",
        spot: [B(88, 50, 0), B(-88, 50, 0)], aside: true,
        body: "The left and right hip covers close the pelvis. Leave them off until the stomach's four leads are plugged in and tested.",
        pieces: [p("bassin", "HipCoverLeftV64"), p("bassin", "HipCoverRightV64")],
        focus: ["stomach_mid"],
      },
    ],
  },
  {
    id: "legs", title: "Stand and legs",
    lede: "The legs do not move. Each is a stack of printed sections clamped on a threaded rod, and the robot's weight is carried by a pole.",
    source: { label: "Legs Non Motorized, InMoov", url: "https://inmoov.fr/legs-non-motorized/" },
    note: "Gael's page lists the parts and shows photos, with no written steps. Each joint here was fitted on Lecagnois's 64% files by matching one section's outline on the next and checking that the screw holes meet. The legs lean out by about 3° below the hip: that angle is read from photos of built robots, not from the files.",
    focus: ["thighs"], view: VIEW.thighs, from: [0, -1, 0],
    steps: [
      {
        title: "Put the body on its pole", basis: "tutorial",
        body: "At full size two temporary supports screw to the low stomach from the sides and clamp a pole. Lecagnois's 64% set has a pole foot and a support bored 25.5 mm, for a 25 mm pole. Bolt the foot to a base plate; Gael's is 60 × 60 cm for the full-size robot.",
        pieces: [p("bassin", "suppotpied64dia25.5"), p("bassin", "piedpoteau"), p("bassin", "stromsupport064")],
        hardware: ["25 mm pole, about 0.7 m", "Base plate, about 40 × 40 cm"],
        focus: ["stomach_mid"], view: VIEW.pole, spot: B(0, -8, 6),
        caution: "With the legs fitted as below, a 25 mm pole on the body's centre line overlaps the inner edge of the thigh tops by about 4 mm. The 3D view stands it 6 mm forward of centre, in front of where the thighs meet. Check this on the printed parts before drilling the base.",
      },
      {
        title: "Join the three thigh sections", basis: "files",
        body: "The thigh prints as three sections: low, mid and high. Neighbouring sections overlap by about 10 mm, a lip on one seating inside the wall of the next. Dry-fit all three before gluing, then build the other leg the same way.",
        pieces: [p("legR", "ThighLowRightV64"), p("legR", "ThighMidRightV64"), p("legR", "ThighHighRightV64")],
        hardware: [GLUE],
        differs: "jambeGauche.zip has the same parts for the left leg, so nothing needs mirroring.",
        spot: both(55, -112, -40), posed: true,
      },
      {
        title: "Add the knee", basis: "files",
        body: "The knee is two parts on one hinge bolt. KneeHigh prints base down and goes on the other way up: its base screws to the underside of the thigh, where three screw holes line up in the files. KneeLow hangs from it on the hinge bolt. The knee stays straight: the rod passes just behind the hinge and holds it.",
        pieces: [p("legR", "KneeHighRightV64"), p("legR", "KneeLowRightV64"), p("legR", "KneeClampRightV64", 1, "Its place was not worked out. Not in the 3D view")],
        hardware: ["3 small screws into the thigh", "1 hinge bolt: measure the printed hole"],
        focus: ["knees"], view: VIEW.knees, spot: both(52, -258, -55), posed: true,
      },
      {
        title: "Build the shin", basis: "files",
        body: "TibiaHigh goes knee end up under KneeLow, where four screw holes line up. The tibia seats on the step around TibiaHigh's lower end, and the ankle part on the tibia's in the same way.",
        pieces: [p("legR", "TibiaHighRightV64"), p("legR", "tibiadroite64"), p("legR", "AnkpartDroiteV64")],
        hardware: ["4 small screws into the knee", GLUE],
        focus: ["shins"], view: VIEW.shins, spot: both(62, -398, -70), posed: true,
      },
      {
        title: "Run the threaded rod", basis: "files",
        body: "Gael's page says a 10 mm rod runs from the bottom plate to the top of each leg and holds all the leg parts tight to each other, like a big sandwich. Thread it up through the ankle, through KneeLow's hole just behind the hinge, and on up inside the thigh.",
        hardware: ["M10 threaded rod, about 0.6 m per leg. Cut it to length on the stacked leg", "M10 nuts and washers"],
        differs: "The rod does not shrink with the rest. Lecagnois's leg holder and leg fixer are bored 10.4 mm and the knee's rod hole 12 mm, so the 64% leg takes the same M10 rod as the full-size one.",
        focus: ["rods", "thighs", "knees", "shins"], view: VIEW.rods, spot: both(55, -235, -60), posed: true,
      },
      {
        title: "Hang the legs from the pelvis", basis: "files",
        body: "The hip shell sits on the ridge around the top of the thigh. A round boss on its inner face, 30 mm across, plugs into the ring in the pelvis side plate. The leg fixer is a flat bar screwed under the back edge of the pelvis, and the top of the rod passes through it. In Gael's photos a leg holder bar across the top of the thigh takes the rod's top nut, and the side access plate on the thigh comes off to reach it.",
        pieces: [p("legR", "ThighHighTempDroiteV64", 1, "The hip shell"), p("legR", "LegFixerDroiteV64"), p("legR", "LegHolderDroite64", 1, "Not in the 3D view"), p("legR", "ThighSideAccessRightV64", 1, "Not in the 3D view"), p("groin", "sexe2", 1, "Groin cover. Not in the 3D view")],
        focus: ["hips", "stomach_mid"], view: VIEW.hips, spot: both(68, 24, -2), posed: true,
        check: "The boss turns in its ring without play, and the thigh tops meet at the middle.",
      },
      {
        title: "Add the feet", basis: "files",
        body: "The 64% download stops at the ankle, and so does the 3D view. Gael's foot is four parts on an ankle base: print them at 64% and mirror them for the left. min-E hangs on its pole with the soles clear of the floor, so the feet carry no weight.",
        pieces: [p("ankle", "AnkleBaseV1"), p("ankle", "AnkBackFootV1"), p("ankle", "AnkMidleFootV1"), p("ankle", "AnkToesFootV2")],
        focus: ["shins"], view: VIEW.feet, spot: both(66, -503, -72),
        caution: "How Gael's foot joins Lecagnois's 64% ankle part has not been worked out.",
      },
    ],
  },
  {
    id: "back", title: "Boards and power on the back",
    lede: "The battery lies across the lower back. Above it, the regulators, the upper-torso driver board, the ESP32 and the Pi stand upright beside the neck servo.",
    source: { label: "Back, InMoov", url: "https://inmoov.fr/back/" },
    note: "Gael's back holds two Arduino Megas, a NervoBoard and a 6 V battery. min-E has none of those, so the layout here is the plan's own, set out on the measured back plate. His Back page still gives the way holders fix to the torso.",
    focus: ["torso"], view: VIEW.back, from: [0, 0, -1],
    steps: [
      {
        title: "Fix a mounting plate to the back", basis: "tutorial",
        spot: B(0, 270, -26), aside: true,
        body: "On the full-size robot the holders are glued to the torso plates and the centre holders screwed, fitted in place with clamps. Parts that give access are left unglued. Lecagnois's 64% plate is drawn for two Arduino Megas, so min-E needs a new plate with holes for its own boards.",
        pieces: [p("mounts", "demidos assemble", 1, "Drawn for two Megas. For reference"), p("mounts", "support carte dos")],
        hardware: ["Every board stands on 4 mm nylon spacers"],
        caution: "The plate for this layout has not been drawn.",
        view: VIEW.torsoBack,
      },
      {
        title: "Strap the battery across the lower back", basis: "plan",
        body: "The 2S pack lies across the lower back with its leads to the robot's right, held by two hook-and-loop straps. Its own lead reaches the XT60 plug beside it. Do not plug it in yet.",
        pieces: [p("mounts", "supportpile3", 1, "Lecagnois's battery support. Not sized for this pack")],
        installs: ["item:battery", "item:xt60", "wire:pwr_batt"],
        view: VIEW.backLow,
        check: "The pack is 138 × 47 mm on a lower back of 180 × 52 mm. Measure the pack you bought.",
      },
      {
        title: "Fit the fuse and the main switch", basis: "plan",
        body: "One pair of 12 AWG wires runs from the plug up the right edge of the back to the main switch at the top right, where a hand can reach it. The 30 A fuse is in the red wire, close to the plug.",
        installs: ["item:fuse", "item:switch", "wire:pwr_main"],
        caution: "The switch is also the emergency stop. Nothing may be wired around it.",
      },
      {
        title: "Mount the three regulators", basis: "plan",
        body: "The two 6 V regulators are 43 × 32 mm each and the plate beside the neck servo is 54 mm wide, so they stack: A on the plate and B on spacers over it. A feeds the upper-torso board; B feeds both arms and the stomach. The 5 V regulator for the Pi goes above the Pi. Set both 6 V regulators to 6.0 V before anything is connected to them.",
        installs: ["item:regA", "item:regB", "item:reg5", "wire:pwr_regA", "wire:pwr_regB", "wire:pwr_reg5"],
        check: "Each regulator's output reads 6.0 V, and the Pi's reads 5.1 V, with the switch on and nothing else connected.",
        caution: "A full 2S pack is 8.4 V, above the 6 V limit of the micro servos. No servo may ever be fed from the battery side of a regulator.",
      },
      {
        title: "Mount the upper-torso driver board", basis: "plan",
        body: "This PCA9685 stands upright under the neck servo, where the head and shoulder leads come down, with its servo pins toward the middle. Solder the A1 jumper so it answers at 0x42. Its power terminal takes the pair from regulator A.",
        installs: ["item:pcaTop", "wire:pwr_top"],
      },
      {
        title: "Mount the ESP32 on its carrier", basis: "plan",
        body: "The dev board has no mounting holes. It plugs into two socket strips on a piece of perfboard that has, with a row of four pins for each of the four bus cables: 3.3 V, SDA, SCL and ground. The carrier stands upright on the right of the back with the USB socket down.",
        hardware: ["Perfboard, two 22-pin socket strips, pin headers"],
        installs: ["item:esp"],
      },
      {
        title: "Mount the Raspberry Pi", basis: "plan",
        body: "The Pi stands upright between the neck servo and the left shoulder with its USB sockets up. It is 56 mm wide on 54 mm of plate, so it overhangs the edge by 2 mm and clears the shoulder by 4 mm. The USB-C lead from the 5 V regulator and the USB cable to the ESP32 go in now.",
        installs: ["item:pi", "wire:pwr_pi", "wire:usb"],
        check: "Swing the left shoulder through its travel: it must not touch the Pi.",
      },
    ],
  },
  {
    id: "wiring", title: "Wiring",
    lede: "Power to the three boards off the back, the four bus cables, then every servo lead to its own output, one board at a time.",
    note: "Every length is a route drawn over the measured back and through its openings, plus 15% for bends and 30 mm of slack for each moving joint crossed. Expect them to move by a few centimetres on the printed robot.",
    focus: ["torso"], view: VIEW.backWide, from: [0, 0, -1],
    steps: [
      {
        title: "Run 6 V to the arms and the stomach", basis: "plan",
        body: "Three pairs leave regulator B. Two go over the shoulders and down the back of each upper arm to the arm boards, and one goes down the right edge of the back to the stomach board. Leave a loop where a pair crosses a joint.",
        installs: ["wire:pwr_pcaL", "wire:pwr_pcaR", "wire:pwr_low"],
        check: "With the switch on, each board's power terminal reads 6.0 V, the right way round.",
      },
      {
        title: "Run the four bus cables", basis: "plan",
        body: "One 4-wire cable goes from the ESP32's carrier to each driver board: 3.3 V, SDA, SCL and ground. The two for the arms follow the power pairs over the shoulders.",
        installs: ["wire:i2c_top", "wire:i2c_low", "wire:i2c_pcaR", "wire:i2c_pcaL"],
        check: "An I²C scan from the ESP32 finds 0x40, 0x41, 0x42 and 0x43.",
      },
      {
        title: "Plug in the right arm", basis: "plan",
        body: "The elbow servo is beside its board. The wrist and the two hand servos' leads come up behind the elbow into the upper arm. Each lead takes the output listed for it.",
        installs: ["wire:r_elbow", "wire:r_hand_a", "wire:r_hand_b", "wire:r_wrist"],
        focus: ["r_bicep", "r_forearm"], view: VIEW.rBicepBack,
        check: "Bend the elbow fully by hand: no lead goes tight.",
      },
      {
        title: "Plug in the left arm", basis: "plan",
        body: "The same four leads on the left, to the board at 0x40.",
        installs: ["wire:l_elbow", "wire:l_hand_a", "wire:l_hand_b", "wire:l_wrist"],
        focus: ["l_bicep", "l_forearm"], view: VIEW.lBicepBack,
      },
      {
        title: "Plug in the stomach", basis: "plan",
        body: "The four stomach servos are within a hand's width of their board, so their own leads reach.",
        installs: ["wire:waist_roll_l", "wire:waist_roll_r", "wire:waist_pan_l", "wire:waist_pan_r"],
        focus: ["stomach_top", "stomach_mid"], view: VIEW.stomachBack,
      },
      {
        title: "Plug in the shoulders", basis: "plan",
        body: "Six leads, three from each shoulder, come through the openings at the top of the back and down the neck servo's housing to the upper-torso board. The upper arm twist servos' leads cross two joints and need the most slack.",
        installs: ["wire:l_shoulder_out", "wire:l_shoulder_lift", "wire:l_arm_roll", "wire:r_shoulder_out", "wire:r_shoulder_lift", "wire:r_arm_roll"],
        view: VIEW.back,
      },
      {
        title: "Plug in the head and neck", basis: "plan",
        body: "Seven leads: the nod servo's from under its housing, and the other six down the back of the neck in one bundle. Gael's note for the neck is that the servo cables run inside it.",
        installs: ["wire:head_tilt", "wire:head_pan", "wire:head_roll_l", "wire:head_roll_r", "wire:jaw", "wire:eyes_tilt", "wire:eyes_pan"],
        focus: ["torso", "neck"], view: VIEW.neckBack,
        check: "Turn and nod the head by hand to its limits: the bundle follows without pulling a plug.",
      },
      {
        title: "Connect the camera and the microphone", basis: "plan",
        body: "The camera's ribbon follows the head's bundle down the neck to the Pi's camera socket. The microphone sits in the chest and its own USB lead goes over the left shoulder to the Pi.",
        installs: ["item:mic", "wire:camera", "wire:mic"],
        view: VIEW.back,
      },
      {
        title: "Tie the bundles down", basis: "plan",
        body: "Seven cable ties hold the bundles to the back: three on the neck servo's housing, one on the neck, and one each on the right edge, the lower right and the top left.",
        installs: ["ties"],
      },
      {
        title: "First power", basis: "plan",
        spot: itemAt("switch"),
        body: "Unplug every servo lead at its board. Switch on and check 6.0 V at each board and 5.1 V at the Pi. Then plug in one board's servos at a time, send each to its rest angle, and move it a little each way before using its range.",
        check: "Watch the current as servos are added. Regulator A carries thirteen servos through one board, so that board's power terminal is the first thing to feel for heat.",
        caution: "A LiPo pack must not be run flat or left on charge unattended. Fit a low-voltage alarm on the balance lead.",
      },
    ],
  },
  {
    id: "covers", title: "Chest, back and covers",
    lede: "The shells go on only after every joint has moved under power.",
    source: { label: "Back, InMoov", url: "https://inmoov.fr/back/" },
    note: "Gael has no page for the chest. The 64% chest and back shells are Lecagnois's.",
    focus: ["chest"], view: VIEW.chest, from: [0, 0, 1],
    steps: [
      {
        title: "Fit the chest", basis: "files",
        spot: B(0, 262, 45),
        body: "The chest is a left and a right shell with a middle piece and the two InMoov logo plates between them. The microphone sits behind the middle piece.",
        pieces: [p("torse", "chestdroite"), p("torse", "chestgauche"), p("sternum", "MiddleChestV64"), p("sternum", "InMLeftV1HollowV64"), p("sternum", "InMrightV1HollowV64")],
        focus: ["chest", "torso"],
      },
      {
        title: "Fit the back covers and the door", basis: "tutorial",
        spot: B(0, 262, -42),
        body: "The top cover and the two low covers close the back around the boards, and the door over the battery stays removable. Gael's advice is to assemble the back in place with clamps and to leave unglued any part that gives access.",
        pieces: [p("dos", "baccovertop"), p("dos", "baclcoverlowleft"), p("dos", "baclcoverlowdroite"), p("dos", "backhilps064"), p("dos", "backdoor", 1, "Or the two halves, BackDoorLeftV3 and BackDoorRightV3")],
        focus: ["torso"], view: VIEW.torsoBack,
        caution: "These covers were drawn around Gael's boards. Whether they close over the stacked regulators and the Pi has not been checked.",
      },
      {
        title: "Glue the arm covers and close the skull", basis: "tutorial",
        spot: [B(-141, 215, 25), B(141, 215, 25), B(0, 535, 0)],
        body: "Glue the three covers on each bicep and fit each forearm's top cover. Close the skull last.",
        focus: ["r_cover", "l_cover", "skull"], view: VIEW.all,
        check: "Every joint still moves through its range with the covers on.",
      },
    ],
  },
];

/* ---- the walk-through ----
   Taken one at a time, the written steps above are a long list to click through. The 3D view
   and the guide take them a few at a time: each step of the walk-through covers `take` of a
   stage's written steps, in order, under one short title and one line. */
type Move = { title: string; line: string; take: number; view?: View };
const SHORT_LEADS = WIRES.filter((w) => w.kind === "servo" && extensionMm(w) > 0).length;
const MOVES: Record<string, Move[]> = {
  prep: [
    { take: 4, title: "Before the first print", view: VIEW.all, line: "Tune the slicer, try one servo of each size in a printed pocket, open the ten worm-drive servos and bench-test the electronics." },
  ],
  forearm: [
    { take: 3, title: "Forearm shells and wrist", line: "Glue the four shells into two halves, glue on the wrist housing, then fit the wrist's micro servo and gears." },
    { take: 3, title: "Hand servos and line guides", line: "Two standard servos sit side by side at the widest part of the forearm, with the line guides between them and the wrist." },
  ],
  hand: [
    { take: 6, title: "Fingers, lines and a test", view: VIEW.rHandTest, line: "Hinge four fingers and the thumb on the palm, hinge the hand to the wrist, then run a line from each finger to the two servos." },
  ],
  bicep: [
    { take: 3, title: "Elbow gear and upper-arm twist", line: "Fix the elbow gear to the forearm, then mount the twist servo and its worm in RotCenter." },
    { take: 5, title: "Frame, elbow servo and driver board", view: VIEW.rBicepBack, line: "Build the upper-arm frame, mount the elbow servo with its piston, and screw the arm's driver board behind the bicep." },
  ],
  shoulder: [
    { take: 6, title: "Lift servo, then join the arm", line: "Mount the lift servo and its worm on PivCenter, join the shoulder to the upper arm and add the shoulder-out servo." },
  ],
  left: [
    { take: 4, title: "Mirror the right arm", view: VIEW.lArm, line: "Print the housings mirrored and the gears as they are, then build the left arm the same way." },
  ],
  torso: [
    { take: 4, title: "Frame and nod servo", line: "Build the back and the front of the frame, seat the nod servo in the front, then join the two." },
    { take: 1, title: "Hang both shoulders", line: "Each shoulder hangs between its two clavicle plates on one long bolt." },
  ],
  neck: [
    { take: 3, title: "Neck and nod piston", view: VIEW.nod, line: "Print Gael's full-size neck at 64%, stand it on the throat block and link the front piston to the nod servo." },
    { take: 2, title: "Tilt servos and head-turn servo", view: VIEW.neckBack, line: "Two tilt servos and their side pistons go either side of the column. The head-turn servo and its gear go on top." },
  ],
  head: [
    { take: 3, title: "Jaw servo, face frame and jaw", line: "Fit the jaw servo behind the turn servo, build the face frame and hang the jaw from its hinges." },
    { take: 3, title: "Eyes, camera and skull", line: "Build the eye mechanism with its two micro servos and mount the camera. The skull is printed now and stays off until the end." },
  ],
  stomach: [
    { take: 3, title: "Mid stomach and turn servos", line: "Glue the base, mount the two turn servos with their worms, then fit the low plates and the ball race." },
    { take: 4, title: "Lean servos and the joint to the torso", view: VIEW.stomachBack, line: "Mount the two lean servos and their pistons, join the stomach to the torso and fit its driver board." },
  ],
  legs: [
    { take: 1, title: "Put the body on its pole", view: VIEW.pole, line: "A printed foot and support, bored for a 25 mm pole, carry the body while the legs go on." },
    { take: 4, title: "Build both legs", view: VIEW.legs, line: "Each leg is three thigh sections, a knee and a shin, held together by an M10 threaded rod." },
    { take: 2, title: "Hang the legs, add the feet", view: VIEW.legsHung, line: "A boss on each hip shell plugs into the pelvis. The feet are Gael's at 64%, and their joint to this ankle is not worked out yet." },
  ],
  back: [
    { take: 4, title: "Battery, fuse and regulators", view: VIEW.back, line: "The 2S pack straps across the lower back and feeds a 30 A fuse, the main switch and three regulators." },
    { take: 3, title: "Driver board, ESP32 and Raspberry Pi", view: VIEW.back, line: "The upper-torso driver board, the ESP32 on its carrier and the Raspberry Pi screw to the upper back." },
  ],
  wiring: [
    { take: 2, title: "Power and bus cables", view: VIEW.backWide, line: "Run 6 V from the regulators to both arms and the stomach, then the four I²C cables from the ESP32 to the driver boards." },
    { take: 5, title: "Plug in the servos", view: VIEW.backWide, line: `Each lead goes to the nearest driver board. ${SHORT_LEADS} of the ${SERVOS.length} need an extension.` },
    { take: 3, title: "Camera, cable ties and first power", view: VIEW.back, line: "Connect the camera and the microphone to the Pi, tie the bundles down, then power up with every servo unplugged." },
  ],
  covers: [
    { take: 3, title: "Close it up", view: VIEW.closed, line: "Fit the chest and the back covers, glue the arm covers and close the skull. The battery door stays removable." },
  ],
};

/** the most printed pieces the 3D view brings in for one step, and the most spots it rings */
export const TRAY = 12, SPOTS = 12;
/** a piece the 3D view brings in: where it goes and the ring it lands on, or `to` null when it is printed now and fitted later */
export type TrayPiece = { piece: Piece; to: V3 | null; ring: number };
export type FlatStep = {
  index: number; stage: number; n: number; of: number;
  title: string; line: string;
  /** the written steps it covers, in order */
  parts: Step[];
  /** every printed piece, bolt and electronic part those steps name, once each */
  pieces: Piece[]; hardware: string[]; installs: string[];
  /** how many of its written steps carry a warning */
  cautions: number;
  tray: TrayPiece[];
  focus: Region[]; view: View; from: V3; spots: V3[]; demo?: Demo;
};
const middle = (pts: V3[]): V3 => [0, 1, 2].map((k) => pts.reduce((sum, q) => sum + q[k], 0) / pts.length) as V3;
const spotsOf = (step: Step): V3[] => (step.spot ? (typeof step.spot[0] === "number" ? [step.spot as V3] : (step.spot as V3[])) : fittedAt(step.installs ?? []));
const once = <T,>(list: T[], key: (item: T) => unknown = (item) => item) => [...new Map(list.map((item) => [key(item), item])).values()];
export const FLAT: FlatStep[] = STAGES.flatMap((stage, s) => {
  const moves = MOVES[stage.id];
  let at = 0;
  return moves.map((move, m): FlatStep => {
    const parts = stage.steps.slice(at, at + move.take);
    at += move.take;
    // a ring on every spot its written steps work on, and each piece sent to its own step's spot
    const spots: V3[] = [];
    const ringOf = (q: V3) => {
      let i = spots.findIndex((o) => near(o, q, 0.03));
      if (i < 0 && spots.length < SPOTS) i = spots.push(q) - 1;
      return i;
    };
    const waiting: { piece: Piece; to: V3 | null | undefined }[] = [];
    for (const part of parts) {
      const own = spotsOf(part);
      own.forEach(ringOf);
      if (!part.posed) (part.pieces ?? []).forEach((piece, i) => waiting.push({ piece, to: part.aside ? null : own[i % (own.length || 1)] }));
    }
    // with no view of its own, a step is seen from the stage's side, looking at its spots and far enough back to hold them all
    let view = move.view;
    if (!view && spots.length) {
      const mid = middle(spots), reach = Math.max(...spots.map((q) => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2])));
      view = [stage.view[0], stage.view[1], Math.max(stage.view[2], reach * 2.6 + 0.35), mid, stage.view[4]];
    }
    view ??= stage.view;
    const target = view[3];
    return {
      index: 0, stage: s, n: m + 1, of: moves.length, title: move.title, line: move.line, parts,
      pieces: once(parts.flatMap((part) => part.pieces ?? []), (piece) => piece.img),
      hardware: once(parts.flatMap((part) => part.hardware ?? [])),
      installs: once(parts.flatMap((part) => part.installs ?? [])),
      cautions: parts.filter((part) => part.caution).length,
      tray: waiting.slice(0, TRAY).map(({ piece, to }) => ({ piece, to: to === undefined ? target : to, ring: to ? ringOf(to) : -1 })),
      focus: once(parts.flatMap((part) => part.focus ?? stage.focus)),
      view, from: stage.from, spots, demo: parts.find((part) => part.demo)?.demo,
    };
  });
});
FLAT.forEach((step, i) => { step.index = i; });
/** the first step of each stage */
export const STAGE_START = STAGES.map((_, s) => FLAT.findIndex((f) => f.stage === s));
/** how many written steps the walk-through covers */
export const WRITTEN = STAGES.reduce((sum, stage) => sum + stage.steps.length, 0);

/** the step at which each part of the body first appears */
export const REGION_START = Object.fromEntries(REGIONS.map((r) => [r, FLAT.findIndex((f) => f.focus.includes(r))])) as Record<Region, number>;
/* How a step plays out in the 3D view, in seconds: when its body sections start to slide in and
   how long each takes, how long its printed pieces wait beside the robot before the first one
   leaves, the gap between pieces, a piece's flight, and when its electronics come in. */
export const PLAY = { region: 0.3, slide: 0.95, hold: 1.25, gap: 0.18, fly: 0.9, kit: 0.45, kitSlide: 1.1 };
/** the most a step's sections are spread out in time */
export const STAGGER = 0.9;
/** how long a step takes to play out */
export const settleSeconds = (step: FlatStep) => {
  const last = step.tray.reduce((n, t, i) => (t.to ? i : n), -1); // the last piece to leave
  return Math.max(
    0.6,
    Object.values(REGION_START).includes(step.index) ? PLAY.region + STAGGER + PLAY.slide : 0,
    last >= 0 ? PLAY.hold + last * PLAY.gap + PLAY.fly : 0,
    step.installs.length ? PLAY.kit + PLAY.kitSlide : 0,
  );
};

const INSTALLED = new Map<string, number>();
FLAT.forEach((step) => step.installs.forEach((id) => INSTALLED.set(id, step.index)));
/** the step at which a servo, board or cable is fitted; one never listed counts as fitted at the end */
export const installStep = (id: string) => INSTALLED.get(id) ?? FLAT.length - 1;

/* ---- what a step's electronics are, in words ---- */
export type Fitted = { kind: "servo" | "board" | "cable"; name: string; detail: string };
const BOARD_NAME: Record<string, string> = { pcaL: "left arm board, 0x40", pcaR: "right arm board, 0x41", pcaTop: "upper-torso board, 0x42", pcaLow: "stomach board, 0x43" };
export const fitted = (step: { installs?: string[] }): Fitted[] =>
  (step.installs ?? []).flatMap((id): Fitted[] => {
    const [kind, key] = id.split(":");
    if (kind === "servo") {
      const s = SERVOS.find((o) => o.id === key);
      if (!s) return [];
      const [L, W] = SERVO[s.cls].body;
      return [{ kind: "servo", name: s.label, detail: `${SERVO[s.cls].model}, ${L} × ${W} mm body` }];
    }
    if (kind === "item") {
      const it = ITEMS.find((o) => o.id === key);
      return it ? [{ kind: "board", name: it.name, detail: `${it.size[0]} × ${it.size[1]} × ${it.size[2]} mm${it.lies ? `. ${it.lies}` : ""}` }] : [];
    }
    if (kind === "wire") {
      const w = WIRES.find((o) => o.id === key);
      if (!w) return [];
      if (w.kind === "servo") {
        const s = SERVOS.find((o) => o.id === key)!, ext = extensionMm(w);
        return [{ kind: "cable", name: `${s.label} → ${BOARD_NAME[s.board]}`, detail: `Output ${channelOf(s)}. ${cutMm(w)} mm route: ${ext ? `add a ${ext} mm extension` : `its own ${w.stock} mm lead reaches`}` }];
      }
      // a bought cable is not cut: its length is how far it has to reach
      return [{ kind: "cable", name: `${w.from} → ${w.to}`, detail: w.own ? w.what : `${w.what}. ${w.draw === "round" ? "It has to reach" : "Cut"} ${cutMm(w)} mm` }];
    }
    return [];
  });

/** every printed piece the steps name, once each */
export const PIECES = once(FLAT.flatMap((step) => step.pieces), (piece) => piece.img);
