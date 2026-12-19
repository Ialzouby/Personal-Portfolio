"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { LabScene, Tour } from "./scene";
import { MORE_SIZES, REAL, SERVO, SERVOS, SIZES, WIRES, cutMm, extensionMm, type BoardId } from "./minEPlan";
import { BASIS, FLAT, SPOTS, STAGES, STAGE_START, fitted, settleSeconds, type Piece, type PieceFrom } from "./minEAssembly";
import * as BE from "./budEv2";
import { sizeOf } from "../Pages/MinMoov/files";

type Part = {
  id: string;
  name: string;
  where: string;
  body: string;
  facts?: [string, string][];
  /** a counted breakdown, shown as a small table with a total */
  rows?: [string, number][];
  /** measurements, shown as a small table without a total */
  list?: [string, string][];
  note?: string;
};

/* What the tour says about each part. The order is the pin numbers on the robot.
   The servo counts come from the reference bill of materials. */
const PARTS: Part[] = [
  {
    id: "boards",
    name: "Two Arduino Megas, each with a custom PCB",
    where: "On its back",
    body: "One board for each side of the body, each carrying a custom PCB.",
    facts: [["Controllers", "2 × Arduino Mega"], ["Add-on", "1 custom PCB per board"]],
  },
  {
    id: "breakouts",
    name: "Breakout boards and wiring",
    where: "Shoulders, elbows, chest and head",
    body: "Each servo's three wires run to the nearest breakout board. A ribbon cable takes each board back to its side's Mega.",
    rows: [["Shoulders", 2], ["Elbows", 2], ["Chest", 2], ["Head", 1]],
    note: "The head's breakout board sits next to a PCA9685.",
  },
  {
    id: "battery",
    name: "6 V 12 Ah battery",
    where: "On its back, under the boards",
    body: "A sealed lead-acid battery sits on the back, under the two boards.",
    facts: [["Type", "Sealed lead-acid"], ["Rating", "6 V, 12 Ah"]],
  },
  {
    id: "speaker",
    name: "Speaker",
    where: "Front plate of the belly",
    body: "A speaker is built into the front plate of the belly.",
  },
  {
    id: "cameras",
    name: "Cameras",
    where: "In the eyes",
    body: "The eyes hold the cameras.",
  },
  {
    id: "servos",
    name: "A servo in every joint",
    where: "Whole body",
    body: "Every joint has its own actuator. The reference build calls for 31 servos:",
    rows: [["Fingers", 10], ["Wrists", 2], ["Arms and shoulders", 8], ["Head", 2], ["Neck", 2], ["Jaw", 1], ["Eyes", 2], ["Stomach", 4]],
    note: "Counted from the reference bill of materials.",
  },
  {
    id: "actuators",
    name: "Makeshift actuators",
    where: "Some joints",
    body: "Some joints run on actuators I put together myself instead of store-bought servos, to keep the cost down.",
  },
];

/* min-E is a plan, not a finished robot: every number below comes from minEPlan.ts, where
   each one is marked as measured from the 64% files, scaled from this model, or estimated. */
const wire = (id: string) => `${cutMm(WIRES.find((w) => w.id === id)!)} mm`;
const onBoard = (board: BoardId) => SERVOS.filter((s) => s.board === board).length;
const ofClass = (cls: keyof typeof SERVO) => SERVOS.filter((s) => s.cls === cls).length;
const leads = WIRES.filter((w) => w.kind === "servo");
const short = leads.filter((w) => extensionMm(w) > 0);
const MINE_PARTS: Part[] = [
  {
    id: "size",
    name: "64% of the InMoov",
    where: "1.14 m standing",
    body: "Every length is 0.64 of the full-size robot. The head in the official 64% files is within about 1 mm of this model.",
    list: [...SIZES.map((s): [string, string] => [s.label, `${s.mm} mm`]), ...MORE_SIZES.map(([k, v]): [string, string] => [k, v])],
    note: "The standing height and the leg lengths are estimates from the 64% leg files. The rest is measured.",
  },
  {
    id: "computers",
    name: "Raspberry Pi 5 and ESP32-S3",
    where: "Upper back",
    body: "The Pi plans each motion and sends it to the ESP32-S3 over USB. The ESP32 drives the four servo boards over I²C, so no NervoBoard set is needed.",
    list: [["Raspberry Pi 5", "85 × 56 mm"], ["ESP32-S3 on its carrier", "63 × 37 mm"], ["Pi to ESP32, USB", wire("usb")]],
    note: "The ESP32 board has no mounting holes, so it plugs into a small carrier board that screws to the plate.",
  },
  {
    id: "drivers",
    name: "Four PCA9685 servo drivers",
    where: "Each upper arm, upper back and stomach",
    body: "One board behind each upper arm, one on the upper back and one on the stomach. Only two cables cross each shoulder: I²C and 6 V. Servos on each board:",
    rows: [["Left arm, 0x40", onBoard("pcaL")], ["Right arm, 0x41", onBoard("pcaR")], ["Upper torso, 0x42", onBoard("pcaTop")], ["Stomach, 0x43", onBoard("pcaLow")]],
    note: `The forearm narrows to ${REAL.forearm.wrist[0]} × ${REAL.forearm.wrist[1]} mm and already holds three servos, so each arm board goes on a bracket behind the upper arm.`,
  },
  {
    id: "power",
    name: "2S LiPo and three regulators",
    where: "Back plate",
    body: "A 7.4 V pack lies across the lower back and runs through a 30 A fuse to the main switch. Two regulators make 6 V for the servos and a third makes 5 V for the Pi.",
    list: [["Battery", "138 × 47 × 25 mm"], ["6 V regulator, each", "43 × 32 × 12.5 mm"], ["Battery to the switch", wire("pwr_main")], ["Servo supply", "6 V"]],
    note: "A full 2S pack is 8.4 V, above the 6 V limit of the micro servos, so no servo plugs into it directly.",
  },
  {
    id: "servos",
    name: `${SERVOS.length} servos in two sizes`,
    where: "Every joint",
    body: "The shoulder and bicep pockets in the 64% files measure 41.0 × 20.5 mm and take a 40.5 × 20.2 mm servo. The wrist housing only takes a micro servo.",
    rows: [[`${SERVO.std.model}, 40 × 20 mm`, ofClass("std")], [`${SERVO.micro.model}, 23 × 12 mm`, ofClass("micro")]],
    note: "Not yet checked on a print: the two hand servos in each forearm, which have no published holder, and the eye servos.",
  },
  {
    id: "senses",
    name: "Camera and microphone",
    where: "Forehead and chest",
    body: `The camera sits in the forehead. Its ribbon runs about ${wire("camera")} to the Pi, so it needs the 500 mm one. A USB microphone sits behind the chest plate.`,
  },
  {
    id: "wiring",
    name: "Cable lengths",
    where: "Whole body",
    body: `${leads.length - short.length} of the ${leads.length} servo leads reach their board as supplied. ${short.length} need an extension of ${Math.min(...short.map(extensionMm))} to ${Math.max(...short.map(extensionMm))} mm.`,
    list: [
      ["Back to left arm, I²C", wire("i2c_pcaL")], ["Back to left arm, 6 V", wire("pwr_pcaL")],
      ["Back to right arm, I²C", wire("i2c_pcaR")], ["Back to right arm, 6 V", wire("pwr_pcaR")],
      ["ESP32 to upper driver", wire("i2c_top")], ["ESP32 to stomach driver", wire("i2c_low")],
      ["6 V to upper driver", wire("pwr_top")], ["6 V to stomach driver", wire("pwr_low")],
      ["Camera ribbon", wire("camera")],
    ],
    note: "Each length is the route plus 15% for bends and 30 mm of slack per joint crossed. They stay estimates until the parts are printed.",
  },
];

/* BUD-E v2 is drawn from its print kit: the numbers are the kit's own, counted from budEv2.ts. */
const printedIn = (folder: string) => BE.PARTS.filter((p) => p.kind === "print" && p.files!.some((f) => f.startsWith(folder))).reduce((n, p) => n + p.files!.filter((f) => f.startsWith(folder)).length, 0);
const BUDE_PARTS: Part[] = [
  {
    id: "size",
    name: "1,058 mm tall",
    where: "Feet to the top of the head",
    body: "An upper body on a waist that turns, standing on printed legs whose feet bolt to a board.",
    list: [["Height", "1,058 mm"], ["Across both arms", "315 mm"], ["Upper arm", "174.1 mm"], ["Forearm", "162.7 mm"], ["Hip to knee", "260.7 mm"], ["Knee to ankle", "255.5 mm"]],
    note: "The wrists, the neck and the hands are fixed for now. The legs have no motors.",
  },
  {
    id: "actuators",
    name: `${BE.COUNTS.actuators} RobStride actuators`,
    where: "Waist, shoulders, elbows and forearms",
    body: "Each arm has five: shoulder pitch, shoulder roll, upper-arm twist, elbow and forearm twist. One more turns the waist.",
    rows: [["RS00: waist, shoulders, upper-arm twist", BE.PART.RS00.qty], ["RS05: elbows, forearm twist", BE.PART.RS05.qty]],
  },
  {
    id: "printed",
    name: `${BE.COUNTS.printed} printed parts`,
    where: "Whole robot",
    body: "Every file lies flat side down and fits a 240 mm bed. White for the body, the cap, the upper arms, the lower forearms, the head, the thighs and the shins. Dark for the rest.",
    rows: [["Chest", printedIn("chest/")], ["Left arm", printedIn("arm_left/")], ["Right arm", printedIn("arm_right/")], ["Head and neck", printedIn("head_neck/")], ["Abdomen and pelvis", printedIn("abdomen_pelvis/")], ["Legs", printedIn("leg_left/") + printedIn("leg_right/")]],
    note: "5 to 6 kg of filament, by the kit's estimate.",
  },
  {
    id: "cooling",
    name: "A fan and two heat plates",
    where: "Inside the chest",
    body: "A 3 mm aluminium plate slides in behind each shoulder actuator. A 50 mm fan sits inside the rear wall, behind five slots.",
    note: "The kit lists no thermal pad between plate and actuator.",
  },
  {
    id: "waist",
    name: "Waist on a 6814 bearing",
    where: "Between the chest and the pelvis",
    body: "The chest rests on a 70 × 90 × 10 mm bearing. An RS00 under it turns the chest through three dowels and six screws.",
  },
  {
    id: "legs",
    name: "Display legs, no motors",
    where: "Hip, knee and ankle",
    body: "A thigh, a knee module, a shin and a foot on each side. Every joint is a plug in a socket, locked by three M4 screws, and both feet bolt to a board.",
    list: [["Hip joints apart", "120.5 mm"], ["Joint positions", "SOMA skeleton at 60%"], ["Board", "500 × 400 × 18 mm or larger"]],
    note: "The legs carry the robot. Their printed joints have not been analysed for strength.",
  },
  {
    id: "fasteners",
    name: `${BE.COUNTS.screws} screws, ${BE.COUNTS.inserts} inserts, ${BE.COUNTS.dowels} dowels`,
    where: "Every joint",
    body: "Each one is drawn in its own hole. The assembly view puts them in one group at a time.",
    rows: Object.entries(BE.HARDWARE_TOTAL).map(([kind, n]): [string, number] => [BE.HARDWARE[kind].name, n]),
  },
];

const TOURS: Record<Tour, { label: string; index: string; title: string; lede: string; note: string; parts: Part[] }> = {
  inmoov: {
    label: "InMoov",
    index: "Humanoid built in my garage",
    title: "Inside the robot",
    lede: "Pick a part to fly to it.",
    note: "Sizes are the real parts’; exact positions and cable routes are approximate.",
    parts: PARTS,
  },
  mine: {
    label: "min-E",
    index: "Next build: a 64% InMoov",
    title: "Planning min-E",
    lede: "Every part at its real size, on a body 64% of the InMoov's.",
    note: "A plan, not a finished robot. It builds on Gael Langevin’s MinMoov files (CC BY-NC).",
    parts: MINE_PARTS,
  },
  budev2: {
    label: "BUD-E v2",
    index: "In design: print kit v1.2",
    title: "Inside BUD-E v2",
    lede: "Every part where the kit's CAD puts it. Pick one to fly to it.",
    note: "Drawn from the print kit. Nothing in it has been printed yet.",
    parts: BUDE_PARTS,
  },
};

const PIECE_FROM: Record<PieceFrom, string> = { official: "64% file", community: "64% file, Lecagnois", full: "Full-size file: print at 64%" };
const FITTED: Record<"servo" | "board" | "cable", string> = { servo: "Servo", board: "Part", cable: "Cable" };

/* one printed piece of a step: its picture, rendered from the real file, and what to print */
function PieceTile({ piece }: { piece: Piece }) {
  const size = piece.from === "full" ? null : sizeOf(piece.set, piece.file);
  return (
    <li className="rl-piece">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={piece.img} alt="" width={132} height={132} loading="lazy" decoding="async" />
      <span className="rl-piece-text">
        <span className="rl-piece-name">{piece.file}{piece.qty > 1 && <b> × {piece.qty}</b>}</span>
        <span className="rl-piece-from">{PIECE_FROM[piece.from]}{size && ` · ${size}`}</span>
        {piece.note && <span className="rl-piece-note">{piece.note}</span>}
      </span>
    </li>
  );
}

/* what a step keeps folded away until asked for */
type More = "detail" | "parts" | "careful" | "source";

/* A build as the card shows it. min-E's and BUD-E v2's are written differently (minEAssembly.ts,
   budEv2.ts); this is the part they share, so one card serves both. */
type BuildStep = {
  stage: number; n: number; of: number; title: string; line: string;
  /** pictures of the step's pieces */
  strip: { key: string; img: string; name: string; qty: number }[];
  /** names for what waits beside the robot, in the scene's order */
  tags: { label: string; later?: boolean }[];
  detail: { title: string; body: string; check?: string; caution?: string; aside?: [string, string]; basis: string }[];
  cautions: number;
  hasParts: boolean;
  /** seconds "Play" stays on it */
  wait: number;
};
type Build = { stages: string[]; stageSteps: number[]; stageStart: number[]; steps: BuildStep[]; basis: Record<string, string> };
const MINE_BUILD: Build = {
  stages: STAGES.map((st) => st.title),
  stageSteps: STAGES.map((_, s) => FLAT.filter((f) => f.stage === s).length),
  stageStart: STAGE_START,
  basis: BASIS,
  steps: FLAT.map((f) => ({
    stage: f.stage, n: f.n, of: f.of, title: f.title, line: f.line,
    strip: f.pieces.map((piece) => ({ key: piece.img, img: piece.img, name: piece.file, qty: piece.qty })),
    tags: f.tray.map(({ piece, to }) => ({ label: `${piece.file}${piece.qty > 1 ? ` × ${piece.qty}` : ""}`, later: !to })),
    detail: f.parts.map((item) => ({ title: item.title, body: item.body, check: item.check, caution: item.caution, aside: item.differs ? ["At 64%", item.differs] : undefined, basis: item.basis })),
    cautions: f.cautions,
    hasParts: f.pieces.length + f.hardware.length + fitted(f).length > 0,
    wait: settleSeconds(f) + (f.demo ? 6.5 : 2.8),
  })),
};
const BUDE_BUILD: Build = {
  stages: BE.STAGES,
  stageSteps: BE.STAGES.map((_, s) => BE.FLAT.filter((f) => f.stage === s).length),
  stageStart: BE.STAGE_START,
  basis: BE.BASIS,
  steps: BE.FLAT.map((f) => ({
    stage: f.stage, n: f.n, of: f.of, title: f.title, line: f.line,
    strip: f.parts.filter(({ part }) => part.img).map(({ part, qty }) => ({ key: part.id, img: part.img!, name: part.name, qty })),
    // on the last step the tags name each joint as it moves
    tags: f.demo ? BE.DEMO.map((d) => ({ label: `${d.name} · ${d.says}` })) : f.cues.map((c) => ({ label: c.kind === "item" ? BE.ITEM[c.id].tag : `${c.count} × ${BE.HARDWARE[c.hw].short}` })),
    detail: f.details.map((d) => ({ title: d.title, body: d.body, check: d.check, caution: d.caution, aside: d.open ? ["Open", d.open] : undefined, basis: d.basis })),
    cautions: f.cautions,
    hasParts: f.parts.length + f.hardware.length > 0,
    wait: BE.settleSeconds(f) + 2.6,
  })),
};
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const BUILDS: Partial<Record<Tour, Build>> = { mine: MINE_BUILD, budev2: BUDE_BUILD };
/* A view's address: ?inside=bud-e-v2 is the robot, ?inside=bud-e-v2-build&step=5 a step of its assembly.
   LabExperience opens whatever the address names, so a reload or a shared link lands where it was copied. */
const SLUG: Record<Tour, string> = { inmoov: "inmoov", mine: "min-e", budev2: "bud-e-v2" };
const address = (search: string) => { try { window.history.replaceState(window.history.state, "", window.location.pathname + search + window.location.hash); } catch { /* a browser that limits how often the address may change */ } };
/* The step a visitor had reached in each build stays in the browser, so a later visit carries on from it. */
const placeKey = (which: Tour) => `garage-build-step-${SLUG[which]}`;
const readPlace = (which: Tour) => {
  try { const n = Number(window.localStorage.getItem(placeKey(which))); return Number.isInteger(n) && n > 0 ? Math.min(n, (BUILDS[which]?.steps.length ?? 1) - 1) : 0; } catch { return 0; }
};
const writePlace = (which: Tour, step: number) => { try { window.localStorage.setItem(placeKey(which), String(step)); } catch { /* storage switched off */ } };

/* what one BUD-E v2 step adds: each part with its print file and size, then the fasteners by kind */
function BudeParts({ index }: { index: number }) {
  const step = BE.FLAT[index];
  return (
    <div className="rl-partslist">
      {step.parts.length > 0 && (
        <ul className="rl-pieces">
          {step.parts.map(({ part, qty }) => (
            <li key={part.id} className="rl-piece">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {part.img ? <img src={part.img} alt="" width={132} height={132} loading="lazy" decoding="async" /> : <span className="rl-piece-blank" aria-hidden="true" />}
              <span className="rl-piece-text">
                <span className="rl-piece-name">{part.files ? [...new Set(part.files.map(fileName))].slice(0, qty).join(", ") : part.name}{qty > 1 && !part.files && <b> × {qty}</b>}</span>
                <span className="rl-piece-from">{[part.files && part.name, part.size && `${part.size.join(" × ")} mm`, part.colour].filter(Boolean).join(" · ")}</span>
                {part.supports && <span className="rl-piece-note">Supports: {part.supports}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {step.hardware.length > 0 && (
        <>
          <h3>Hardware</h3>
          <ul className="rl-step-list">{step.hardware.map((h) => <li key={h.kind}>{h.qty} × {BE.HARDWARE[h.kind].name}</li>)}</ul>
        </>
      )}
    </div>
  );
}

/* "Inside the robot": the story steps aside, the robot's shells turn to glass and the camera
   orbits it freely. Each part has a numbered pin on the robot and a row in the panel; picking
   either flies the camera to that part. A switch at the top trades the InMoov for the plan of
   min-E or for BUD-E v2, and those two can be walked through their assembly: each step flies the
   camera to where it happens and brings its parts in, and the card says what to do in a few lines.
   The 3D side lives in scene.ts, hardware.ts, minE.ts and budEv2Scene.ts. */
export default function RobotInspector({ open, onClose, scene, initial = "inmoov", initialBuild = false }: { open: boolean; onClose: () => void; scene: RefObject<LabScene | null>; initial?: Tour; /** open min-E or BUD-E v2 on this assembly step */ initialBuild?: number | false }) {
  const [robot, setRobot] = useState<Tour>(initial);
  const [part, setPart] = useState<string | null>(null);
  // min-E and BUD-E v2 have two views: the finished robot part by part, and the build step by step
  // a link can open either straight on a step; the state starts there, so the panel never shows the plan first
  const [mode, setMode] = useState<"plan" | "build">(initial !== "inmoov" && initialBuild !== false ? "build" : "plan");
  const [step, setStep] = useState(initialBuild === false ? 0 : Math.min((initial === "budev2" ? BUDE_BUILD : MINE_BUILD).steps.length - 1, initialBuild));
  const stepRef = useRef(0);
  stepRef.current = step;
  const robotRef = useRef(robot);
  robotRef.current = robot;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  // the step last seen in each build, and whether the tour has been opened before
  const places = useRef<Record<Tour, number>>({ inmoov: 0, mine: 0, budev2: 0 });
  const opened = useRef(false);
  const [more, setMore] = useState<More | null>(null);
  const [stages, setStages] = useState(false);
  const [playing, setPlaying] = useState(false);
  const spotEls = useRef<Record<number, HTMLElement | null>>({});
  const tagEls = useRef<Record<number, HTMLElement | null>>({});
  const buildRef = useRef(initialBuild);
  buildRef.current = initialBuild;
  const panelRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null); // the step card's own scrolling middle
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pinEls = useRef<Record<string, HTMLElement | null>>({});
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  // every finger on the scene, and how far apart the first two were a moment ago: two fingers zoom
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const spread = useRef(0);
  const closeCb = useRef(onClose);
  closeCb.current = onClose;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const tour = TOURS[robot];

  // a finger lifts: the one left, if any, carries on turning the robot from where it is
  const endTouch = (e: { pointerId: number }) => {
    fingers.current.delete(e.pointerId);
    spread.current = 0;
    const [left] = [...fingers.current.entries()];
    drag.current = left ? { id: left[0], x: left[1].x, y: left[1].y } : null;
  };
  const pick = (id: string | null) => {
    setPart(id);
    scene.current?.inspectPart(id);
  };
  const choose = (which: Tour) => {
    if (which === robot) return;
    // from one assembly to the other robot's: stay in the assembly, at the step last seen there
    const at = places.current[which], stay = mode === "build" && which !== "inmoov";
    setRobot(which);
    setPart(null);
    setMode(stay ? "build" : "plan");
    setStep(at);
    setMore(null);
    setStages(false);
    setPlaying(false);
    scene.current?.setTour(which);
    if (stay) scene.current?.inspectStep(at);
  };
  const view = (next: "plan" | "build") => {
    if (next === mode) return;
    setMode(next);
    setPart(null);
    setPlaying(false);
    setStages(false);
    scene.current?.inspectPart(null);
    scene.current?.inspectStep(next === "build" ? step : null);
    panelRef.current?.scrollTo({ top: 0 });
  };
  const go = (index: number) => {
    const n = Math.max(0, Math.min(build.steps.length - 1, index));
    setStep(n);
    setMore(null);
    setStages(false);
    places.current[robot] = n;
    writePlace(robot, n);
    scene.current?.inspectStep(n);
    scrollRef.current?.scrollTo({ top: 0 });
  };
  // from the finished robot: the whole assembly from its first step, playing on its own
  const watch = () => {
    setMode("build");
    setPart(null);
    scene.current?.inspectPart(null);
    go(0);
    setPlaying(true);
    panelRef.current?.scrollTo({ top: 0 });
  };
  const build = robot === "budev2" ? BUDE_BUILD : MINE_BUILD, last = build.steps.length - 1;
  const building = robot !== "inmoov" && mode === "build";
  const now = build.steps[Math.min(step, last)];
  // min-E's own extras: the electronics a step fits, and the tutorial its stage follows
  const mineStep = FLAT[Math.min(step, FLAT.length - 1)], stage = STAGES[mineStep.stage], parts = fitted(mineStep);
  const fold = (which: More) => ({ className: more === which ? "is-active" : "", "aria-expanded": more === which, tabIndex: open ? 0 : -1, onClick: () => { setStages(false); setMore(more === which ? null : which); } });
  // the arrow keys step through the build; the handler below outlives a render, so it reads these
  const keys = useRef({ building, step, go });
  keys.current = { building, step, go };

  // The robot stands in the middle of what the card leaves free. While building, a strip down
  // the right is kept for the pieces that wait there, on every step, so the robot does not shift.
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const panel = panelRef.current;
      // BUD-E v2's fasteners wait there too, each pile with its count under it, so its strip is wider
      if (panel) scene.current?.setInspectFrame(panel.getBoundingClientRect().right / window.innerWidth, building ? (robot === "budev2" ? 0.2 : 0.14) : 0);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, building, robot, scene]);

  // what a fold holds takes the place of the step's line, under its title: start it from the top
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [more]);

  // the card's middle fades at its foot while there is more of the step below (lab.css)
  useEffect(() => {
    const box = scrollRef.current;
    if (!open || !building || !box) return;
    const mark = () => box.classList.toggle("is-more", box.scrollHeight - box.scrollTop - box.clientHeight > 6);
    const settle = setTimeout(mark, 350); // once the card has finished changing height
    mark();
    box.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    return () => { clearTimeout(settle); box.removeEventListener("scroll", mark); window.removeEventListener("resize", mark); };
  }, [open, building, robot, step, more, stages]);

  // the address follows the view, so a reload or a copied link comes back to this robot and this step
  useEffect(() => {
    if (open) address(`?inside=${SLUG[robot]}${building ? `-build&step=${step + 1}` : ""}`);
  }, [open, robot, building, step]);
  // Closed, the address is the page's own again. Leaving for another page keeps it, so Back returns to this step.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) address("");
    wasOpen.current = open;
  }, [open]);

  // a part opened from its pin, or lower down a short panel, is brought to the top of the list
  useEffect(() => {
    const panel = panelRef.current, row = part ? panel?.querySelector(".rl-part.is-active") : null;
    if (!panel || !row) return;
    const box = panel.getBoundingClientRect(), r = row.getBoundingClientRect();
    if (r.top < box.top + 8 || r.bottom > box.bottom - 8) panel.scrollTo({ top: panel.scrollTop + r.top - box.top - 10, behavior: "smooth" });
  }, [part]);

  // "Play" walks the build on its own: each step gets the time its parts take to arrive, and a little more to look
  useEffect(() => {
    if (!open || !building || !playing) return;
    if (step >= last) { setPlaying(false); return; }
    const wait = setTimeout(() => keys.current.go(step + 1), now.wait * 1000);
    return () => clearTimeout(wait);
  }, [open, building, playing, step, last, now.wait]);

  useEffect(() => {
    const s = scene.current;
    if (!open || !s) return;
    // The first time it opens on what the link asked for, or on the InMoov; after that, on the robot,
    // the view and the step the visitor left it on.
    let which = robotRef.current, onStep = which !== "inmoov" && modeRef.current === "build", at = stepRef.current;
    if (!opened.current) {
      opened.current = true;
      which = initialRef.current;
      onStep = which !== "inmoov" && buildRef.current !== false;
      (["mine", "budev2"] as Tour[]).forEach((t) => { places.current[t] = readPlace(t); });
      if (onStep) places.current[which] = at; // a link's own step comes before the one remembered
      else at = places.current[which];
      setRobot(which);
      setMode(onStep ? "build" : "plan");
      setStep(at);
    }
    s.setPins(pinEls.current);
    s.setStepMarks(spotEls.current, tagEls.current);
    s.setTour(which);
    s.setInspect(true);
    if (onStep) s.inspectStep(at);
    const root = document.documentElement, was = root.style.overflow;
    root.style.overflow = "hidden"; // the page behind stays where it is
    const focus = setTimeout(() => closeRef.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (e.key === "Escape") closeCb.current();
      else if (e.key === "ArrowLeft") { if (k.building) k.go(k.step - 1); else s.inspectOrbit(-0.3, 0); }
      else if (e.key === "ArrowRight") { if (k.building) k.go(k.step + 1); else s.inspectOrbit(0.3, 0); }
    };
    const stage = stageRef.current!;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); s.inspectZoom(Math.exp(e.deltaY * 0.0015)); };
    window.addEventListener("keydown", onKey);
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      clearTimeout(focus);
      window.removeEventListener("keydown", onKey);
      stage.removeEventListener("wheel", onWheel);
      root.style.overflow = was;
      s.setInspect(false);
      setPart(null);
      setPlaying(false);
    };
  }, [open, scene]);

  return (
    <div className={`rl-inspect ${open ? "is-open" : ""}`} role="dialog" aria-modal="true" aria-label={tour.title} aria-hidden={!open}>
      <div
        ref={stageRef}
        className="rl-inspect-stage"
        onPointerDown={(e) => {
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          spread.current = 0;
          drag.current = fingers.current.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger has already lifted */ }
        }}
        onPointerMove={(e) => {
          const f = fingers.current.get(e.pointerId);
          if (f) { f.x = e.clientX; f.y = e.clientY; }
          if (fingers.current.size >= 2) {
            // two fingers: moving them apart comes closer, pinching steps back
            const [a, b] = [...fingers.current.values()], now = Math.hypot(a.x - b.x, a.y - b.y);
            if (spread.current > 0 && now > 0) scene.current?.inspectZoom(spread.current / now);
            spread.current = now;
            return;
          }
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          scene.current?.inspectOrbit(-(e.clientX - d.x) * 0.007, (e.clientY - d.y) * 0.004);
          d.x = e.clientX; d.y = e.clientY;
        }}
        onPointerUp={endTouch}
        onPointerCancel={endTouch}
      />

      {/* the pins repeat the list below, so they are for pointers only */}
      {!building && tour.parts.map((p, i) => (
        <button
          key={`${robot}-${p.id}`}
          type="button"
          ref={(el) => { pinEls.current[p.id] = el; }}
          className={`rl-pin is-hidden ${part === p.id ? "is-active" : ""}`}
          tabIndex={-1}
          aria-hidden="true"
          title={p.name}
          onClick={() => pick(part === p.id ? null : p.id)}
        >
          <span>{i + 1}</span>
        </button>
      ))}

      {/* a step's marks: a ring on each spot it works on, and a name under each piece waiting beside the robot.
          The scene moves them; they repeat what the card says, so they are for the eye only */}
      {building && robot === "mine" && Array.from({ length: SPOTS }, (_, i) => (
        <span key={`spot-${i}`} ref={(el) => { spotEls.current[i] = el; }} className="rl-spot is-hidden" aria-hidden="true"><i /></span>
      ))}
      {building && now.tags.map((tag, i) => (
        <span key={`${robot}-${step}-${i}`} ref={(el) => { tagEls.current[i] = el; }} className="rl-tag is-hidden" aria-hidden="true">
          <span>{tag.label}{tag.later && <em>fitted later</em>}</span>
        </span>
      ))}

      <aside ref={panelRef} className={`rl-inspect-panel ${building ? "is-build" : ""} ${building && (more || stages) ? "is-reading" : ""}`}>
        <div className="rl-robots" role="group" aria-label="Which robot">
          {(Object.keys(TOURS) as Tour[]).map((t) => (
            <button key={t} type="button" className={`rl-robot ${robot === t ? "is-active" : ""}`} aria-pressed={robot === t} tabIndex={open ? 0 : -1} onClick={() => choose(t)}>
              {TOURS[t].label}
            </button>
          ))}
        </div>
        {robot !== "inmoov" && (
          <div className="rl-switch">
            {/* where the card is short (a phone, while building) the row of three robots folds into this list, beside the view switch */}
            <select className="rl-robot-pick" aria-label="Which robot" value={robot} tabIndex={open ? 0 : -1} onChange={(e) => choose(e.target.value as Tour)}>
              {(Object.keys(TOURS) as Tour[]).map((t) => <option key={t} value={t}>{TOURS[t].label}</option>)}
            </select>
            <div className="rl-modes" role="group" aria-label="What to show">
              <button type="button" className={`rl-mode ${mode === "plan" ? "is-active" : ""}`} aria-pressed={mode === "plan"} tabIndex={open ? 0 : -1} onClick={() => view("plan")}>{robot === "mine" ? "Plan" : "Robot"}</button>
              <button type="button" className={`rl-mode ${mode === "build" ? "is-active" : ""}`} aria-pressed={mode === "build"} tabIndex={open ? 0 : -1} onClick={() => view("build")}>Assembly</button>
            </div>
          </div>
        )}
        {building && (
          <div className="rl-build">
            {/* the whole build as one rail: a segment per stage, as long as its steps */}
            <div className="rl-rail" role="group" aria-label="Stages">
              {build.stages.map((title, i) => (
                <button
                  key={title}
                  type="button"
                  className={`rl-rail-seg ${i < now.stage ? "is-done" : i === now.stage ? "is-now" : ""}`}
                  style={{ flexGrow: build.stageSteps[i] }}
                  title={`${i + 1}. ${title}`}
                  aria-label={`Stage ${i + 1} of ${build.stages.length}: ${title}`}
                  aria-current={i === now.stage ? "step" : undefined}
                  tabIndex={open ? 0 : -1}
                  onClick={() => go(build.stageStart[i])}
                >
                  {i === now.stage && <span style={{ width: `${(now.n / now.of) * 100}%` }} />}
                </button>
              ))}
            </div>
            <button type="button" className="rl-stage-name" aria-live="polite" aria-expanded={stages} tabIndex={open ? 0 : -1} onClick={() => setStages(!stages)}>
              <span>{now.stage + 1}. {build.stages[now.stage]}</span>
              <span>{step + 1} of {build.steps.length} <i aria-hidden="true">{stages ? "▴" : "▾"}</i></span>
            </button>
            {/* the card keeps one size and only this middle part scrolls, so Back and Next stay where they are on every step */}
            <div ref={scrollRef} className="rl-step-scroll">
            {stages ? (
              <ol className="rl-stages">
                {build.stages.map((title, i) => (
                  <li key={title}>
                    <button type="button" className={i === now.stage ? "is-active" : ""} aria-current={i === now.stage ? "step" : undefined} tabIndex={open ? 0 : -1} onClick={() => go(build.stageStart[i])}>
                      <span>{i + 1}. {title}</span>
                      <span>{build.stageSteps[i] === 1 ? "1 step" : `${build.stageSteps[i]} steps`}</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <>
                <h2 className="rl-inspect-title rl-step-title">{now.title}</h2>
                {!more && <p className="rl-step-body">{now.line}</p>}
                {!more && now.strip.length > 0 && (
                  <ul className="rl-strip" aria-label="Pieces in this step">
                    {now.strip.map((piece) => (
                      <li key={piece.key}>
                        <button type="button" title={piece.name} aria-label={`${piece.name}${piece.qty > 1 ? `, ${piece.qty} of them` : ""}`} tabIndex={open ? 0 : -1} onClick={() => setMore(more === "parts" ? null : "parts")}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={piece.img} alt="" width={96} height={96} loading="lazy" decoding="async" />
                          {piece.qty > 1 && <b>× {piece.qty}</b>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {more === "detail" && (
                  <ol className="rl-detail">
                    {now.detail.map((item) => (
                      <li key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{item.body}</p>
                        {item.check && <p className="rl-callout is-check"><b>Check</b> {item.check}</p>}
                        {item.caution && <p className="rl-callout is-caution"><b>Careful</b> {item.caution}</p>}
                        {item.aside && <p className="rl-callout"><b>{item.aside[0]}</b> {item.aside[1]}</p>}
                      </li>
                    ))}
                  </ol>
                )}
                {more === "parts" && robot === "budev2" && <BudeParts index={Math.min(step, last)} />}
                {more === "parts" && robot !== "budev2" && (
                  <div className="rl-partslist">
                    {mineStep.pieces.length > 0 && <ul className="rl-pieces">{mineStep.pieces.map((piece) => <PieceTile key={piece.img} piece={piece} />)}</ul>}
                    {mineStep.hardware.length > 0 && (
                      <>
                        <h3>Hardware</h3>
                        <ul className="rl-step-list">{mineStep.hardware.map((h) => <li key={h}>{h}</li>)}</ul>
                      </>
                    )}
                    {parts.length > 0 && (
                      <>
                        <h3>Electronics</h3>
                        <ul className="rl-fitted">
                          {parts.map((f) => (
                            <li key={f.name}>
                              <span className="rl-fitted-kind">{FITTED[f.kind]}</span>
                              <span className="rl-fitted-name">{f.name}</span>
                              <span className="rl-fitted-detail">{f.detail}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}
                {more === "careful" && (
                  <div className="rl-careful">
                    {now.detail.filter((item) => item.caution).map((item) => <p key={item.title} className="rl-callout is-caution"><b>{item.title}</b> {item.caution}</p>)}
                  </div>
                )}
                {more === "source" && robot === "budev2" && (
                  <div className="rl-source">
                    {[...new Set(now.detail.map((item) => item.basis))].map((basis) => <p key={basis} className={`rl-basis is-${basis}`}>{build.basis[basis]}</p>)}
                    <p>Each part and fastener stands where the kit&rsquo;s own CAD puts it. Nothing in the kit has been sliced or printed yet.</p>
                    <Link href="/bud-e-v2" tabIndex={open ? 0 : -1}>The whole build on one page, with the print and hardware lists <span aria-hidden="true">→</span></Link>
                  </div>
                )}
                {more === "source" && robot !== "budev2" && (
                  <div className="rl-source">
                    {[...new Set(now.detail.map((item) => item.basis))].map((basis) => <p key={basis} className={`rl-basis is-${basis}`}>{build.basis[basis]}</p>)}
                    {stage.note && <p>{stage.note}</p>}
                    {stage.source && (
                      <a href={stage.source.url} target="_blank" rel="noopener noreferrer" tabIndex={open ? 0 : -1}>
                        This stage follows: {stage.source.label} <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    <p>The 3D view shows the body one moving section at a time. The pieces that fly in are the real printed files.</p>
                    <Link href="/minmoov" tabIndex={open ? 0 : -1}>The whole build on one page, with the price list <span aria-hidden="true">→</span></Link>
                    <p>Parts: InMoov and MinMoov by Gael Langevin, 64% set by Lecagnois (CC BY-NC).</p>
                  </div>
                )}
              </>
            )}
            </div>
            {/* Everything else a builder needs is one press away, so the card itself stays a title and a line.
                The row keeps its place above Back and Next on every step: what it opens takes the line's place, and a second press brings the line back. */}
            <div className="rl-folds" role="group" aria-label="More about this step">
              <button type="button" {...fold("detail")}>Details</button>
              {now.hasParts && <button type="button" {...fold("parts")}>Parts</button>}
              {now.cautions > 0 && <button type="button" {...fold("careful")} className={`is-caution ${more === "careful" ? "is-active" : ""}`}>Careful · {now.cautions}</button>}
              <button type="button" {...fold("source")}>Source</button>
            </div>
            <div className="rl-step-nav">
              <button type="button" className="rl-step-btn" disabled={step === 0} tabIndex={open ? 0 : -1} onClick={() => go(step - 1)}><span aria-hidden="true">←</span> Back</button>
              <span className="rl-step-mid">
                <button type="button" className="rl-step-icon" aria-label="Show this step again" title="Show this step again" tabIndex={open ? 0 : -1} onClick={() => scene.current?.inspectReplay()}><span aria-hidden="true">↻</span></button>
                <button type="button" className={`rl-step-play ${playing ? "is-active" : ""}`} title={playing ? "Pause" : "Play the build from here"} disabled={step >= last} tabIndex={open ? 0 : -1} onClick={() => setPlaying(!playing)}><span aria-hidden="true">{playing ? "❚❚" : "▶"}</span> {playing ? "Pause" : "Play"}</button>
              </span>
              <button type="button" className="rl-step-btn is-next" disabled={step >= last} tabIndex={open ? 0 : -1} onClick={() => go(step + 1)}>Next <span aria-hidden="true">→</span></button>
            </div>
          </div>
        )}
        {!building && (
        <>
        <p className="rl-index">{tour.index}</p>
        <h2 className="rl-inspect-title">{tour.title}</h2>
        <p className="rl-inspect-lede">{tour.lede}</p>
        {robot !== "inmoov" && (
          <button type="button" className="rl-watch" tabIndex={open ? 0 : -1} onClick={watch}>
            <span aria-hidden="true">▶</span> Watch the build <small>{build.steps.length} steps</small>
          </button>
        )}
        <ol className="rl-inspect-list">
          {tour.parts.map((p, i) => {
            const on = part === p.id;
            return (
              <li key={`${robot}-${p.id}`} className={`rl-part ${on ? "is-active" : ""}`}>
                <button type="button" className="rl-part-head" aria-expanded={on} tabIndex={open ? 0 : -1} onClick={() => pick(on ? null : p.id)}>
                  <span className="rl-part-n" aria-hidden="true">{i + 1}</span>
                  <span className="rl-part-label">
                    <span className="rl-part-name">{p.name}</span>
                    <span className="rl-part-where">{p.where}</span>
                  </span>
                </button>
                {on && (
                  <div className="rl-part-body">
                    <p>{p.body}</p>
                    {p.facts && (
                      <dl className="rl-part-facts">
                        {p.facts.map(([k, v]) => (
                          <div key={k}>
                            <dt>{k}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {(p.rows || p.list) && (
                      <table className="rl-part-rows">
                        <tbody>
                          {(p.rows ?? p.list)!.map(([k, n]) => (
                            <tr key={k}>
                              <th scope="row">{k}</th>
                              <td>{n}</td>
                            </tr>
                          ))}
                        </tbody>
                        {p.rows && (
                          <tfoot>
                            <tr>
                              <th scope="row">Total</th>
                              <td>{p.rows.reduce((sum, [, n]) => sum + n, 0)}</td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    )}
                    {p.note && <p className="rl-part-note">{p.note}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        </>
        )}
        {robot === "mine" && !building && (
          <Link className="rl-inspect-link" href="/minmoov" tabIndex={open ? 0 : -1}>
            Build guide and price list <span aria-hidden="true">→</span>
          </Link>
        )}
        {robot === "budev2" && !building && (
          <Link className="rl-inspect-link" href="/bud-e-v2" tabIndex={open ? 0 : -1}>
            Print list and written guide <span aria-hidden="true">→</span>
          </Link>
        )}
        {!building && <p className="rl-inspect-note">{tour.note}</p>}
      </aside>

      <div className="rl-inspect-bar">
        {part && <button type="button" className="rl-chip" onClick={() => pick(null)}>Whole robot</button>}
        <button type="button" ref={closeRef} className="rl-chip is-active" tabIndex={open ? 0 : -1} onClick={onClose}>
          Close <span aria-hidden="true">✕</span>
        </button>
      </div>
      <p className="rl-inspect-hint">{building ? "Drag to turn · scroll to zoom · ← → for steps" : "Drag to turn · scroll to zoom"}</p>
    </div>
  );
}
