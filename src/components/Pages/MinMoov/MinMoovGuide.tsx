import Link from "next/link";
import {
  BOM, CLEAR, FIT, ITEMS, MORE_SIZES, PRINT, REAL, SERVO, SERVOS, SIZES, SOURCES, WAIST, WIRES,
  cutMm, extensionMm, footprint, routeMm, total,
  type BoardId, type Bom, type Item, type Size, type Wire,
} from "@/components/Lab/minEPlan";
import { BASIS, FLAT, PIECES, STAGES, STAGE_START, fitted, type PieceFrom } from "@/components/Lab/minEAssembly";
import { BED, FILE_SETS, sizeOf } from "./files";
import GuideToc from "./GuideToc";
import Rows from "./Rows";
import "./minmoov.css";

/* The build guide for min-E. Every number on the page is read from minEPlan.ts (the same
   file the 3D plan in the garage draws from) or from files.ts (the measured STL list), so
   the page and the 3D view cannot disagree. */

const PLAN_3D = "/?inside=min-e";

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const each = ([lo, hi]: [number, number]) => (lo === hi ? usd(lo) : `${usd(lo)} to ${usd(hi)}`);
const sum = ([lo, hi]: [number, number]) => `$${Math.round(lo).toLocaleString("en-US")} to $${Math.round(hi).toLocaleString("en-US")}`;
const line = (r: Bom): [number, number] => [r.qty * r.each[0], r.qty * r.each[1]];

const FROM: Record<Size["from"], string> = {
  stl: "Measured in the 64% files",
  model: "Full-size model × 0.64",
  estimate: "Estimate",
};

const BOARDS: { id: BoardId; where: string; addr: string; jumpers: string }[] = [
  { id: "pcaL", where: "Left arm", addr: "0x40", jumpers: "None" },
  { id: "pcaR", where: "Right arm", addr: "0x41", jumpers: "A0" },
  { id: "pcaTop", where: "Upper torso", addr: "0x42", jumpers: "A1" },
  { id: "pcaLow", where: "Stomach", addr: "0x43", jumpers: "A0 and A1" },
];
const on = (board: BoardId) => SERVOS.filter((s) => s.board === board);
const count = (list: typeof SERVOS, cls: keyof typeof SERVO) => list.filter((s) => s.cls === cls).length;

const leads = WIRES.filter((w) => w.kind === "servo");
const trunks = WIRES.filter((w) => w.kind !== "servo");
const short = leads.filter((w) => extensionMm(w) > 0);
const all = total(BOM);
const offboard = total(BOM.filter((r) => !r.onboard));
const sections = [...new Set(BOM.map((r) => r.section))];
const files = FILE_SETS.reduce((n, s) => n + s.files.length, 0);
const tooLong = FILE_SETS.flatMap((s) => s.files.filter(([, x, y, z]) => Math.max(x, y, z) > BED));
const regA = on("pcaTop");
const regB = SERVOS.filter((s) => s.board !== "pcaTop");

const BUILD_3D = "/?inside=min-e-build";
/** how many steps of the walk-through each stage has */
const STAGE_STEPS = STAGES.map((_, s) => FLAT.filter((f) => f.stage === s).length);
const PIECE_FROM: Record<PieceFrom, string> = { official: "64% file", community: "64% file, Lecagnois", full: "Full-size file: print at 64%" };
const FITTED: Record<"servo" | "board" | "cable", string> = { servo: "Servo", board: "Part", cable: "Cable" };
const opened = SERVOS.filter((sv) => /shoulder_lift|arm_roll|elbow|waist/.test(sv.id)).length;

const OPEN: [string, string][] = [
  ["Hand servos", "The MinMoovHand files include no holder for the two servos in each forearm. A bracket has to be drawn."],
  ["Eye servos", "The 64% eye mount was not measured and may be too small for a 9 g servo. Print it and test before buying."],
  ["Arm driver boards", `The board is 62.5 mm long and the flat back of the bicep is about ${REAL.bicep.x1 - REAL.bicep.x0} × ${REAL.bicep.y1 - REAL.bicep.y0} mm, so it needs a printed bracket that has not been drawn. The bicep turns with the arm, so the two cables that cross the shoulder need slack.`],
  ["Neck servo housing", `The drawing gives it ${REAL.housing.x * 2} × ${REAL.housing.y1 - REAL.housing.y0} mm on the back, read off a photo of a built 64% robot. The Pi and the regulators sit beside it, so measure it on the print.`],
  ["Battery size", "138 × 47 × 25 mm is the usual size of a 2S hard-case pack. Check the pack's own size before buying it."],
  ["Servo current", `Two 10 A regulators feed ${SERVOS.length} servos. Regulator A carries ${regA.length} servos through one driver board, so that board's power terminal is the first thing to check under load.`],
  ["Leg lengths", "The standing height comes from the sizes of the 64% leg files. How the sections stack is an estimate."],
  ["Cable routes", "Every cable length is a route drawn over the measured back and through its openings. They will move by a few centimetres once the parts are printed."],
  ["Opened servos", `${opened} of the ${SERVOS.filter((sv) => sv.cls === "std").length} standard servos drive a worm or a threaded piston. On the full-size robot those are opened, with the potentiometer moved out to the joint and the gear's stop removed. That has not been tried on the ${SERVO.std.model}.`],
  ["Stomach servo pairs", "Gael runs each pair of stomach servos from one control board and one potentiometer. The plan gives all four their own output on the driver board. One of the two has to change."],
  ["Bearing balls", "The ball races take 6 mm balls at full size. If they scaled with everything else they are about 3.8 mm at 64%: measure a printed race before buying."],
  ["Neck", "The current three-piston neck has no written tutorial and no 64% files. Its steps are read from the full-size part files."],
  ["Speaker", "The plan has a microphone and no speaker yet."],
  ["Prices", "Lines marked as estimates were not looked up in a shop."],
];

const mm = (n: number) => `${n} mm`;
/* a part's centre in body millimetres: to the robot's left of the middle, and up from the waist */
const cx = (i: Item) => i.pos[0] * 1000;
const cy = (i: Item) => (i.pos[1] - WAIST) * 1000;
const bands = REAL.back.bands;
const BACK = { w: 2 * Math.max(...bands.map((b) => b[2])), low: bands[0][0], top: bands[bands.length - 1][1] };
// the second 6 V regulator sits on the first, so the drawing and the table show the pair once
const backParts = ITEMS.filter((i) => (i.on === "back" || i.on === "stomach") && i.id !== "regB");
const offCentre = (x: number) => (Math.abs(x) < 0.5 ? "Centred" : `${Math.round(Math.abs(x))} mm ${x > 0 ? "left" : "right"}`);
const dims = (x: number, y: number, z: number) => `${x.toFixed(1)} × ${y.toFixed(1)} × ${z.toFixed(1)}`;

/* The back of the torso and the stomach frame under it, drawn to scale from the same outline
   and positions the 3D plan uses. Seen from behind the robot, so its left arm is on the left. */
function BackPlate() {
  const K = 2, PAD = 46, W = BACK.w, TOP = BACK.top, H = TOP - REAL.stomach.y0;
  const x = (m: number) => PAD + (W / 2 - m) * K;
  const y = (m: number) => PAD + (TOP - m) * K;
  const box = (x0: number, x1: number, y0: number, y1: number) => ({ x: x(Math.max(x0, x1)), y: y(y1), width: Math.abs(x1 - x0) * K, height: (y1 - y0) * K });
  // up the robot's left edge, then down its right
  const outline = [...bands.flatMap(([y0, y1, half]) => [[half, y0], [half, y1]]), ...[...bands].reverse().flatMap(([y0, y1, half]) => [[-half, y1], [-half, y0]])]
    .map(([px, py], i) => `${i ? "L" : "M"}${x(px)} ${y(py)}`).join("") + "Z";
  const holes = [
    ...REAL.holes.flatMap(([x0, x1, y0, y1]) => [box(x0, x1, y0, y1), box(-x1, -x0, y0, y1)]),
    box(-REAL.window.x, REAL.window.x, REAL.window.y0, REAL.window.y1),
  ];
  const neck = box(-REAL.housing.x, REAL.housing.x, REAL.housing.y0, REAL.housing.y1);
  const short: Record<string, string> = {
    pcaTop: "PCA9685 · 0x42", pi: "Raspberry Pi 5", esp: "ESP32-S3", regA: "6 V × 2", reg5: "5 V",
    fuse: "Fuse", switch: "Stop", battery: "2S LiPo · 5300 mAh", xt60: "XT60", pcaLow: "PCA9685 · 0x43",
  };
  const upright = new Set(["pcaTop", "esp", "fuse", "xt60"]); // too narrow for a level label
  return (
    <svg className="mm-plate" viewBox={`0 0 ${W * K + PAD * 2} ${H * K + PAD * 2}`} role="img" aria-label="The back of the torso seen from behind, with each part drawn to scale. Left of the neck servo: the 5 V regulator above the Raspberry Pi 5. Right of it: the two stacked 6 V regulators and the main switch. Under it: the upper-torso servo driver and the ESP32-S3. Across the lower back: the battery, with its plug and the fuse on the right edge. On the stomach frame below: the stomach servo driver.">
      <path className="mm-plate-edge" d={outline} />
      <rect className="mm-plate-edge" {...box(-REAL.stomach.x, REAL.stomach.x, REAL.stomach.y0, REAL.stomach.y1)} rx="3" />
      {holes.map((h, i) => <rect key={i} className="mm-plate-hole" {...h} rx="2" />)}
      <rect className="mm-plate-fixed" {...neck} rx="3" />
      <text className="mm-plate-note" transform={`translate(${x(0)} ${neck.y + neck.height / 2}) rotate(-90)`} textAnchor="middle" dominantBaseline="central">Neck servo</text>
      {backParts.map((b) => {
        const [w, h] = footprint(b).map((v) => v * K), px = x(cx(b)), py = y(cy(b));
        return (
          <g key={b.id}>
            <rect className={`mm-plate-part is-${b.group}`} x={px - w / 2} y={py - h / 2} width={w} height={h} rx="3" />
            <text className={`mm-plate-name ${w < 60 ? "is-small" : ""}`} transform={`translate(${px} ${py})${upright.has(b.id) ? " rotate(-90)" : ""}`} textAnchor="middle" dominantBaseline="central">{short[b.id]}</text>
          </g>
        );
      })}
      {/* width across the top, height of the torso's back down the right side */}
      <path className="mm-plate-rule" d={`M${PAD} ${PAD - 16}H${PAD + W * K}M${PAD} ${PAD - 22}v12M${PAD + W * K} ${PAD - 22}v12`} />
      <text className="mm-plate-size" x={PAD + (W * K) / 2} y={PAD - 26} textAnchor="middle">{W} mm</text>
      <path className="mm-plate-rule" d={`M${PAD + W * K + 16} ${PAD}V${y(BACK.low)}M${PAD + W * K + 10} ${PAD}h12M${PAD + W * K + 10} ${y(BACK.low)}h12`} />
      <text className="mm-plate-size" transform={`translate(${PAD + W * K + 32} ${(PAD + y(BACK.low)) / 2}) rotate(90)`} textAnchor="middle">{BACK.top - BACK.low} mm</text>
      <text className="mm-plate-side" x={PAD} y={PAD + H * K + 26}>Left arm</text>
      <text className="mm-plate-side" x={PAD + W * K} y={PAD + H * K + 26} textAnchor="end">Right arm</text>
    </svg>
  );
}

const reach = (w: Wire) => {
  const ext = extensionMm(w);
  return ext ? `Add a ${ext} mm extension` : "Reaches";
};

export default function MinMoovGuide() {
  return (
    <article className="mm">
      <header className="mm-head">
        <p className="mm-kicker">Unofficial build plan · not built yet</p>
        <h1>min-E, a 64% InMoov</h1>
        <p className="mm-lede">
          MinMoov is Gael Langevin&rsquo;s InMoov at 64% of its size. The files are published, and they come without instructions. This page
          collects what a build needs: the robot&rsquo;s sizes, the servos that fit the printed pockets, where each board goes, how long each
          cable is, what to print and what it costs.
        </p>
        <p className="mm-lede">
          Nothing here has been built. Each number says whether it was measured in the files, scaled from the full-size robot, or estimated.
        </p>
        <dl className="mm-facts">
          <div><dt>Standing height</dt><dd>1.14 m</dd></div>
          <div><dt>Servos</dt><dd>{SERVOS.length}</dd></div>
          <div><dt>Files measured</dt><dd>{files}</dd></div>
          <div><dt>Parts and filament</dt><dd>{sum(all)}</dd></div>
        </dl>
        <Link className="mm-button" href={PLAN_3D}>Open the plan in 3D <span aria-hidden="true">→</span></Link>
      </header>
      <GuideToc items={[["sizes", "Sizes"], ["servos", "Servos"], ["boards", "Boards"], ["cables", "Cables"], ["prices", "Prices"], ["printing", "Printing"], ["order", "Assembly"], ["open", "Not settled"], ["credit", "Credit"]]} />

      <section id="sizes" className="mm-section">
        <h2>Sizes</h2>
        <p>
          Every length is 0.64 of the full-size robot. Two sources agree: the 64% head files measure 102.6 × 139.7 mm, and the full-size model
          scaled by 0.64 gives 103.7 × 140.8 mm.
        </p>
        <Rows count={SIZES.length + MORE_SIZES.length} of="lengths">
        <table className="mm-table">
          <thead><tr><th scope="col">Length</th><th scope="col" className="is-num">Size</th><th scope="col">Source</th></tr></thead>
          <tbody>
            {SIZES.map((s) => (
              <tr key={s.id}><th scope="row">{s.label}</th><td className="is-num" data-label="Size">{mm(s.mm)}</td><td data-label="Source">{FROM[s.from]}</td></tr>
            ))}
            {MORE_SIZES.map(([label, size, from]) => (
              <tr key={label}><th scope="row">{label}</th><td className="is-num" data-label="Size">{size}</td><td data-label="Source">{FROM[from]}</td></tr>
            ))}
          </tbody>
        </table>
        </Rows>
      </section>

      <section id="servos" className="mm-section">
        <h2>Servos that fit</h2>
        <p>
          Gael&rsquo;s note with the files says that a 64% robot swaps each HS805BB for an HK15298B, and each HK15298B for a JX-1109MG. The
          HK15298B is no longer made. The {SERVO.std.model} has the same 40 × 20 mm body, so this plan uses {count(SERVOS, "std")} of them and{" "}
          {count(SERVOS, "micro")} {SERVO.micro.model} micro servos.
        </p>
        <table className="mm-table is-prose">
          <thead><tr><th scope="col">Pocket</th><th scope="col">Measured opening</th><th scope="col">What goes in</th><th scope="col">Status</th></tr></thead>
          <tbody>
            {FIT.map((f) => (
              <tr key={f.where}>
                <th scope="row">{f.where}</th>
                <td data-label="Measured opening">{f.pocket}</td>
                <td data-label="What goes in">{f.takes}</td>
                <td data-label="Status"><span className={`mm-tag is-${f.ok}`}>{f.ok === "fits" ? "Fits" : f.ok === "no" ? "Changed" : "Test first"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3>Which board each servo plugs into</h3>
        <table className="mm-table">
          <thead><tr><th scope="col">Driver board</th><th scope="col" className="is-num">Standard</th><th scope="col" className="is-num">Micro</th><th scope="col">Servos</th></tr></thead>
          <tbody>
            {BOARDS.map((b) => (
              <tr key={b.id}>
                <th scope="row">{b.where}, {b.addr}</th>
                <td className="is-num" data-label="Standard">{count(on(b.id), "std")}</td>
                <td className="is-num" data-label="Micro">{count(on(b.id), "micro")}</td>
                <td data-label="Servos">{on(b.id).map((s) => s.label.replace(/, (left|right)$/, "")).filter((v, i, a) => a.indexOf(v) === i).join(", ")}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th scope="row">Total</th><td className="is-num" data-label="Standard">{count(SERVOS, "std")}</td><td className="is-num" data-label="Micro">{count(SERVOS, "micro")}</td><td /></tr></tfoot>
        </table>
      </section>

      <section id="boards" className="mm-section">
        <h2>Boards and where they go</h2>
        <p>
          A Raspberry Pi 5 plans each motion and sends it over USB to an ESP32-S3. The ESP32 passes joint positions over I²C to four PCA9685
          servo drivers: one on the upper back, one on the stomach and one behind each upper arm. This replaces the NervoBoard set of the
          full-size robot. Only two cables cross each shoulder: four wires of I²C and a 6 V pair.
        </p>
        <p>
          The ESP32-S3 dev board has no mounting holes. It plugs into a small carrier board that screws to the back and gives each of the
          four I²C cables its own row of pins.
        </p>
        <div className="mm-chains">
          <div>
            <h3>Signal</h3>
            <ol className="mm-chain">
              <li>Raspberry Pi 5<small>plans the motion</small></li>
              <li>ESP32-S3<small>USB in, I²C out</small></li>
              <li>4 × PCA9685<small>0x40 to 0x43</small></li>
              <li>{SERVOS.length} servos<small>one PWM channel each</small></li>
            </ol>
          </div>
          <div>
            <h3>Power</h3>
            <ol className="mm-chain">
              <li>2S LiPo<small>7.4 V, 5300 mAh</small></li>
              <li>Fuse<small>30 A, in the red wire</small></li>
              <li>Main switch<small>and emergency stop</small></li>
              <li>3 regulators<small>6 V, 6 V and 5 V</small></li>
            </ol>
          </div>
        </div>
        <ul className="mm-list">
          <li>6 V regulator A feeds the upper-torso board: {count(regA, "std")} standard and {count(regA, "micro")} micro servos.</li>
          <li>6 V regulator B feeds the stomach board and both arm boards: {count(regB, "std")} standard and {count(regB, "micro")} micro servos.</li>
          <li>The 5 V regulator feeds the Raspberry Pi 5 over USB-C.</li>
        </ul>
        <div className="mm-split">
          <figure className="mm-figure">
            <BackPlate />
            <figcaption>
              The back of the torso from behind, to scale, with the stomach frame under it. The outline is measured on the model at 64% and
              leaves out the moving shoulders. The dashed block is the neck servo, which the boards have to go around. The small blank
              rectangles are openings that cables pass through.
            </figcaption>
          </figure>
          <table className="mm-table is-tight">
            <thead><tr><th scope="col">On the back</th><th scope="col" className="is-num">Size</th><th scope="col" className="is-num">Centre, above the waist</th><th scope="col" className="is-num">From the middle</th></tr></thead>
            <tbody>
              {backParts.map((i) => (
                <tr key={i.id}>
                  <th scope="row">
                    {i.id === "regA" ? "Two 6 V regulators, stacked" : i.name}
                    {i.lies && <span className="mm-note">{i.id === "regA" ? "Upright. A on the plate with its output down, B on spacers with its output up" : i.lies}</span>}
                  </th>
                  <td className="is-num" data-label="Size">{i.size.join(" × ")} mm</td>
                  <td className="is-num" data-label="Centre, above the waist">{Math.round(cy(i))} mm</td>
                  <td className="is-num" data-label="From the middle">{offCentre(cx(i))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Elsewhere: one driver board sits on a bracket behind each upper arm, {Math.round(cy(ITEMS.find((i) => i.id === "pcaL")!))} mm above
          the waist. The camera sits in the forehead and the microphone behind the chest plate. Left and right are the robot&rsquo;s own.
        </p>
        <h3>How much room there is</h3>
        <Rows count={CLEAR.length} of="parts">
        <table className="mm-table is-prose">
          <thead><tr><th scope="col">Part</th><th scope="col">Room</th></tr></thead>
          <tbody>
            {CLEAR.map(([part, room]) => (
              <tr key={part}><th scope="row">{part}</th><td data-label="Room">{room}</td></tr>
            ))}
          </tbody>
        </table>
        </Rows>
        <h3>Addresses</h3>
        <table className="mm-table">
          <thead><tr><th scope="col">Driver board</th><th scope="col">I²C address</th><th scope="col">Jumpers to solder</th><th scope="col" className="is-num">Servos</th></tr></thead>
          <tbody>
            {BOARDS.map((b) => (
              <tr key={b.id}><th scope="row">{b.where}</th><td data-label="I²C address">{b.addr}</td><td data-label="Jumpers to solder">{b.jumpers}</td><td className="is-num" data-label="Servos">{on(b.id).length}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="cables" className="mm-section">
        <h2>Cable lengths</h2>
        <p>
          Each cable is a route drawn on the model from one part to the next, over the back and through its openings. The length to cut is
          the route plus 15% for bends and 30 mm of slack for every moving joint it crosses, rounded up to 10 mm. Some parts come with a lead
          of their own, which only has to reach.
        </p>
        <Rows count={trunks.length} of="cables">
        <table className="mm-table">
          <thead><tr><th scope="col">Cable</th><th scope="col">Wires</th><th scope="col" className="is-num">Route</th><th scope="col" className="is-num">Cut to</th></tr></thead>
          <tbody>
            {trunks.map((w) => (
              <tr key={w.id}>
                <th scope="row">{w.from} <span aria-hidden="true">→</span><span className="mm-sr"> to </span> {w.to}</th>
                <td data-label="Wires">{w.what}</td>
                <td className="is-num" data-label="Route">{mm(routeMm(w))}</td>
                <td className="is-num" data-label="Cut to">{w.own ? "Its own lead" : <strong>{mm(cutMm(w))}</strong>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </Rows>
        <h3>Servo leads</h3>
        <p>
          The {SERVO.std.model} comes with a {mm(SERVO.std.lead)} lead and the {SERVO.micro.model} with a {mm(SERVO.micro.lead)} lead.{" "}
          {leads.length - short.length} of the {leads.length} leads reach their board as supplied. {short.length} need an extension of{" "}
          {Math.min(...short.map(extensionMm))} to {Math.max(...short.map(extensionMm))} mm.
        </p>
        <Rows count={leads.length} of="servo leads">
        <table className="mm-table">
          <thead><tr><th scope="col">Servo</th><th scope="col">Board</th><th scope="col" className="is-num">Needed</th><th scope="col" className="is-num">Supplied</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {leads.map((w) => (
              <tr key={w.id}>
                <th scope="row">{w.from}</th>
                <td data-label="Board">{w.to.replace("PCA9685, ", "")}</td>
                <td className="is-num" data-label="Needed">{mm(cutMm(w))}</td>
                <td className="is-num" data-label="Supplied">{mm(w.stock!)}</td>
                <td data-label="Result"><span className={`mm-tag is-${extensionMm(w) ? "check" : "fits"}`}>{reach(w)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        </Rows>
      </section>

      <section id="prices" className="mm-section">
        <h2>Price list</h2>
        <p>
          Prices are in US dollars and were collected in December 2026. The total comes to {sum(all)}. Driven from a computer you already own,
          without the Raspberry Pi, its SD card, its regulator, its two USB leads and the camera, it comes to {sum(offboard)}. The low end takes the cheapest
          listing found for every part, so a build under $1,000 is possible and not certain.
        </p>
        <Rows count={BOM.length} of="parts">
        <table className="mm-table mm-prices">
          <thead>
            <tr><th scope="col">Part</th><th scope="col" className="is-num">Qty</th><th scope="col" className="is-num">Each</th><th scope="col" className="is-num">Line</th><th scope="col">Where to buy</th></tr>
          </thead>
          {sections.map((name) => {
            const rows = BOM.filter((r) => r.section === name);
            return (
              <tbody key={name}>
                <tr className="mm-group"><th scope="colgroup" colSpan={3}>{name}</th><td className="is-num">{sum(total(rows))}</td><td /></tr>
                {rows.map((r) => (
                  <tr key={r.item}>
                    <th scope="row">
                      {r.item}
                      {r.note && <span className="mm-note">{r.note}</span>}
                      {!r.checked && <span className="mm-note">Estimate, not looked up.</span>}
                    </th>
                    <td className="is-num" data-label="Qty">{r.qty}</td>
                    <td className="is-num" data-label="Each">{each(r.each)}</td>
                    <td className="is-num" data-label="Line">{each(line(r))}</td>
                    <td data-label="Where to buy">{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.where}</a> : r.where}</td>
                  </tr>
                ))}
              </tbody>
            );
          })}
          <tfoot>
            <tr><th scope="row" colSpan={3}>Total</th><td className="is-num">{sum(all)}</td><td /></tr>
            <tr><th scope="row" colSpan={3}>Without an onboard computer</th><td className="is-num">{sum(offboard)}</td><td /></tr>
          </tfoot>
        </table>
        </Rows>
        <p className="mm-small">None of the shop links are affiliate links. A soldering iron, a multimeter and a 3D printer are not in the list.</p>
      </section>

      <section id="printing" className="mm-section">
        <h2>What to print</h2>
        <p>
          The files come in two downloads from inmoov.fr: <a href={SOURCES.files}>MinMoov.zip</a> and <a href={SOURCES.hand}>MinMoovHand.zip</a>.
          Gael&rsquo;s own 64% sets cover the arms, shoulders, chest plates and hands. The head, back, stomach, pelvis and legs exist only in
          the sets scaled and joined by Lecagnois, which ship in the same download. Some parts appear in both, so compare before printing.
        </p>
        <Rows count={PRINT.length} of="body parts">
        <table className="mm-table is-prose">
          <thead><tr><th scope="col">Body part</th><th scope="col">Gael&rsquo;s 64% files</th><th scope="col">Lecagnois&rsquo;s files</th><th scope="col">Instructions to follow</th></tr></thead>
          <tbody>
            {PRINT.map((p) => (
              <tr key={p.part}>
                <th scope="row">{p.part}</th>
                <td data-label="Gael’s 64% files">{p.official}</td>
                <td data-label="Lecagnois’s files">{p.community}</td>
                <td data-label="Instructions to follow">{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{p.follow}</a> : p.follow}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </Rows>
        <ul className="mm-list">
          <li>Every one of Gael&rsquo;s 64% files fits a {BED} mm bed. The largest is 93 × 69 mm.</li>
          <li>
            {tooLong.length} joined plates in torse.zip and bassinCentre.zip are 278 to 311 mm long. Two of them, habillage_kinect.stl and
            torse3.stl, fit a {BED} mm bed laid corner to corner. The other eight are flat plates that have to be cut in two in the slicer.
          </li>
          <li>
            Filament: one full-size build reported 18 kg. At 64% that is 4.7 kg if the walls shrink with the part and 7.4 kg if they stay the
            same thickness. The price list counts seven 1 kg spools.
          </li>
          <li>Right-side sets are mirrored in the slicer to make the left side.</li>
        </ul>
        <h3>Every file, with its size</h3>
        <p className="mm-small">The size is the file&rsquo;s bounding box in millimetres as it is saved, measured from the downloads.</p>
        <div className="mm-files">
          {FILE_SETS.map((s) => (
            <details key={s.set}>
              <summary>
                <span className="mm-files-name">{s.title}</span>
                <span className="mm-files-meta">{s.set} · {s.by === "official" ? "Gael Langevin" : "Lecagnois"} · {s.files.length} {s.files.length === 1 ? "file" : "files"}</span>
              </summary>
              <table className="mm-table is-files">
                <tbody>
                  {s.files.map(([name, x, y, z]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td className="is-num">{dims(x, y, z)}{Math.max(x, y, z) > BED && <span className="mm-tag is-check">Over {BED} mm</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ))}
        </div>
      </section>

      <section id="order" className="mm-section">
        <h2>Assembly, step by step</h2>
        <p>
          Gael has written no instructions for the 64% parts. The note with his files says to follow the full-size ones, so each stage below
          follows his tutorial for that part of the body, in his order: {STAGES.length} stages, {FLAT.length} steps and {PIECES.length} printed
          files. Each step is a few instructions done together, and the 3D view plays it as one move. A piece is named by its real file. Where the 64% download has none, it is the file from his full-size library, to be printed
          at 64%.
        </p>
        <p>Each instruction says what it rests on:</p>
        <ul className="mm-list">
          <li><span className="mm-tag is-fits">{BASIS.tutorial}</span> His written step. Bolt and ball sizes are his full-size ones times 0.64 and have not been checked on a print.</li>
          <li><span className="mm-tag is-check">{BASIS.files}</span> He has published the parts and no text. The step is read from the files and his photos.</li>
          <li><span className="mm-tag">{BASIS.plan}</span> Where min-E&rsquo;s own boards, servos and cables go, as drawn above.</li>
        </ul>
        <p><Link className="mm-button" href={BUILD_3D}>Walk the build in 3D <span aria-hidden="true">→</span></Link></p>
        <div className="mm-stages">
          {STAGES.map((stage, n) => (
            <details key={stage.id} className="mm-stage" open={n === 0}>
              <summary>
                <span className="mm-stage-n">{n + 1}</span>
                <span className="mm-stage-text">
                  <span className="mm-stage-title">{stage.title} <small>{STAGE_STEPS[n] === 1 ? "1 step" : `${STAGE_STEPS[n]} steps`}</small></span>
                  <span className="mm-stage-lede">{stage.lede}</span>
                </span>
              </summary>
              <div className="mm-stage-body">
                {stage.note && <p className="mm-small">{stage.note}</p>}
                <p className="mm-small">
                  {stage.source && <>Follows <a href={stage.source.url} target="_blank" rel="noopener noreferrer">{stage.source.label}</a>. </>}
                  <Link href={`${BUILD_3D}&step=${STAGE_START[n] + 1}`}>See this stage in 3D</Link>
                </p>
                {FLAT.filter((move) => move.stage === n).map((move) => (
                <div key={move.index} className="mm-move">
                <h3 className="mm-move-title"><span>Step {move.index + 1}</span> {move.title}</h3>
                <p className="mm-move-line">{move.line} <Link href={`${BUILD_3D}&step=${move.index + 1}`}>See it in 3D</Link></p>
                <ol className="mm-steps">
                  {move.parts.map((step) => {
                    const parts = fitted(step);
                    return (
                      <li key={step.title}>
                        <h4>{step.title}</h4>
                        <p><span className={`mm-tag ${step.basis === "tutorial" ? "is-fits" : step.basis === "files" ? "is-check" : ""}`}>{BASIS[step.basis]}</span></p>
                        <p>{step.body}</p>
                        {step.pieces && (
                          <ul className="mm-pieces">
                            {step.pieces.map((piece) => {
                              const size = piece.from === "full" ? null : sizeOf(piece.set, piece.file);
                              return (
                                <li key={piece.img}>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={piece.img} alt="" width={132} height={132} loading="lazy" decoding="async" />
                                  <span>
                                    <b>{piece.file}{piece.qty > 1 && ` × ${piece.qty}`}</b>
                                    <span>{PIECE_FROM[piece.from]}, {piece.set}{size && ` · ${size}`}</span>
                                    {piece.note && <span className="mm-piece-note">{piece.note}</span>}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        {step.hardware && (
                          <ul className="mm-list mm-hardware">{step.hardware.map((h) => <li key={h}>{h}</li>)}</ul>
                        )}
                        {parts.length > 0 && (
                          <ul className="mm-fitted">
                            {parts.map((f) => (
                              <li key={f.name}><small>{FITTED[f.kind]}</small><b>{f.name}</b><span>{f.detail}</span></li>
                            ))}
                          </ul>
                        )}
                        {step.check && <p className="mm-callout is-check"><b>Check</b> {step.check}</p>}
                        {step.caution && <p className="mm-callout is-caution"><b>Careful</b> {step.caution}</p>}
                        {step.differs && <p className="mm-callout"><b>At 64%</b> {step.differs}</p>}
                      </li>
                    );
                  })}
                </ol>
                </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section id="open" className="mm-section">
        <h2>Not settled yet</h2>
        <dl className="mm-open">
          {OPEN.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </section>

      <section id="credit" className="mm-section">
        <h2>Credit and licence</h2>
        <p>
          InMoov and MinMoov are the work of Gael Langevin, published at <a href="https://inmoov.fr" target="_blank" rel="noopener noreferrer">inmoov.fr</a> under
          the Creative Commons BY-NC licence. The joined and modified 64% parts are by Lecagnois. <a href={SOURCES.minmoov} target="_blank" rel="noopener noreferrer">Gael&rsquo;s MinMoov post</a> is
          the place to start.
        </p>
        <p>
          This page is an unofficial plan made by a builder. It is not endorsed by InMoov and it sells nothing. Corrections are welcome
          through the <Link href="/contact">contact page</Link>.
        </p>
        <Link className="mm-button" href={PLAN_3D}>Open the plan in 3D <span aria-hidden="true">→</span></Link>
      </section>
    </article>
  );
}
