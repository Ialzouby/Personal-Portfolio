import Link from "next/link";
import { BASIS, COUNTS, DEMO, FLAT, HAND_THIGH, HARDWARE, HARDWARE_TOTAL, ORDER_NOTES, PARTS, RS05_TURN, STAGES, STAGE_START, type Basis, type Part } from "@/components/Lab/budEv2";
import GuideToc from "../MinMoov/GuideToc";
import Rows from "../MinMoov/Rows";
import "../MinMoov/minmoov.css";
import "./budev2.css";

/* The written guide for BUD-E v2. Every part, count and step is read from budEv2.ts, the same file
   the 3D walk-through in the garage plays, so the page and the 3D view cannot disagree. */

const BUILD_3D = "/?inside=bud-e-v2-build";
const ROBOT_3D = "/?inside=bud-e-v2";

const fileNames = (p: Part) => (p.files ?? []).map((f) => f.slice(f.lastIndexOf("/") + 1));
const sizeOf = (p: Part) => (p.size ? `${p.size.join(" × ")} mm` : "");
const of = (kind: Part["kind"]) => PARTS.filter((p) => p.kind === kind);
const GROUPS = ["Heat-set inserts", "Screws", "Pins", "Other"] as const;
// by thread, then by length
const order = (kind: string) => { const m = /^m(\d)x?(\d+)?/.exec(kind); return m ? +m[1] * 1000 + +(m[2] ?? 0) : 0; };
const kinds = (group: (typeof GROUPS)[number]) => Object.entries(HARDWARE_TOTAL).filter(([kind]) => HARDWARE[kind].group === group).sort(([a], [b]) => order(a) - order(b));
const STAGE_STEPS = STAGES.map((_, s) => FLAT.filter((f) => f.stage === s).length);
const TAG: Record<Basis, string> = { kit: "is-fits", cad: "is-check", open: "" };

/* what the kit leaves undecided, gathered from the steps, and what its CAD shows that its README does not say */
const OPEN: [string, string][] = [
  ...FLAT.flatMap((f) => f.details.filter((d) => d.open).map((d): [string, string] => [d.title, d.open!])),
  ["Left and right", "The kit calls the arm on its +X side the left one. With the face forward that arm is on the robot's own right, and on your left as you face it. The parts only fit one way, so this matters for wiring and software, not for assembly."],
  ["Right-arm RS05 keyways", RS05_TURN],
  ["Powered legs", "The kit sized actuators for powered legs but did not design them. These legs are a display stand with no motors."],
];

function Thumb({ part }: { part: Part }) {
  // eslint-disable-next-line @next/next/no-img-element
  return part.img ? <img className="be-thumb" src={part.img} alt="" width={132} height={132} loading="lazy" decoding="async" /> : <span className="be-thumb" aria-hidden="true" />;
}

export default function BudEv2Guide() {
  return (
    <article className="mm">
      <header className="mm-head">
        <p className="mm-kicker">Print kit v1.2 · nothing printed yet</p>
        <h1>BUD-E v2 assembly guide</h1>
        <p className="mm-lede">
          BUD-E v2 is a chest, a head and two arms with five joints each, on a waist that turns. It stands on printed legs that have no
          motors. This page lists every part in its print kit and the order they go together.
        </p>
        <p className="mm-lede">
          The kit&rsquo;s CAD passes its own fit checks. Nothing has been sliced or printed, and no strength or heat analysis has been done.
          Print the test coupon first.
        </p>
        <dl className="mm-facts">
          <div><dt>Height</dt><dd>1,058 mm</dd></div>
          <div><dt>Printed parts</dt><dd>{COUNTS.printed}</dd></div>
          <div><dt>Actuators</dt><dd>{COUNTS.actuators}</dd></div>
          <div><dt>Inserts, screws and pins</dt><dd>{COUNTS.fasteners}</dd></div>
        </dl>
        <Link className="mm-button" href={BUILD_3D}>Walk the build in 3D <span aria-hidden="true">→</span></Link>
      </header>
      <GuideToc items={[["printing", "Print list"], ["buy", "Buy"], ["hardware", "Hardware"], ["order", "Assembly"], ["ranges", "Joint ranges"], ["open", "Not settled"]]} />

      <section id="printing" className="mm-section">
        <h2>What to print</h2>
        <p>
          {COUNTS.printed} parts. Every file is already turned flat side down and fits a 240 mm bed. The right arm&rsquo;s and the right
          leg&rsquo;s files are mirror images of the left&rsquo;s. The kit estimates 5 to 6 kg of filament; that is not a slicer figure.
        </p>
        <Rows count={of("print").length} of="parts">
        <table className="mm-table">
          <thead><tr><th scope="col">Part</th><th scope="col">File</th><th scope="col" className="is-num">Qty</th><th scope="col">Colour</th><th scope="col">Size on the bed</th><th scope="col">Supports</th></tr></thead>
          <tbody>
            {of("print").map((p) => (
              <tr key={p.id}>
                <th scope="row"><span className="be-part"><Thumb part={p} />{p.name}</span></th>
                <td data-label="File"><span className="be-files">{fileNames(p).map((f) => <span key={f} className="be-file">{f}</span>)}</span></td>
                <td className="is-num" data-label="Qty">{p.qty}</td>
                <td data-label="Colour">{p.colour}</td>
                <td data-label="Size on the bed">{sizeOf(p)}</td>
                <td data-label="Supports">{p.supports ?? "None"}{p.note && <span className="mm-note">{p.note}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </Rows>
        <h3>Fit-check prints</h3>
        <p>
          The dummies have the actuators&rsquo; real sizes and hole patterns, so the whole robot can be built before any actuator is bought.
          Screws cut their own thread in a dummy.
        </p>
        <table className="mm-table">
          <thead><tr><th scope="col">Print</th><th scope="col">File</th><th scope="col" className="is-num">Qty</th><th scope="col">Size on the bed</th><th scope="col">Note</th></tr></thead>
          <tbody>
            {of("dummy").map((p) => (
              <tr key={p.id}>
                <th scope="row"><span className="be-part"><Thumb part={p} />{p.name}</span></th>
                <td data-label="File"><span className="be-files">{fileNames(p).map((f) => <span key={f} className="be-file">{f}</span>)}</span></td>
                <td className="is-num" data-label="Qty">{p.qty}</td>
                <td data-label="Size on the bed">{sizeOf(p)}</td>
                <td data-label="Note">{p.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="buy" className="mm-section">
        <h2>What to buy</h2>
        <table className="mm-table">
          <thead><tr><th scope="col">Part</th><th scope="col" className="is-num">Qty</th><th scope="col">Where it goes</th></tr></thead>
          <tbody>
            {[...of("actuator"), ...of("bought")].map((p) => (
              <tr key={p.id}>
                <th scope="row"><span className="be-part"><Thumb part={p} />{p.name}</span></th>
                <td className="is-num" data-label="Qty">{p.qty}</td>
                <td data-label="Where it goes">{p.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mm-small">The kit chooses no controller, CAN adapter, power supply or status light. Its actuator sheet gives 48 V and CAN at 1 Mbps.</p>
      </section>

      <section id="hardware" className="mm-section">
        <h2>Inserts, screws and pins</h2>
        <p>
          {COUNTS.inserts} heat-set inserts, {COUNTS.screws} screws and {COUNTS.dowels} dowel pins. The counts are taken from the positions the
          3D view draws, and they match the kit&rsquo;s own list.
        </p>
        <table className="mm-table">
          <thead><tr><th scope="col">Kind</th><th scope="col">What to get</th></tr></thead>
          <tbody>
            {GROUPS.map((group) => (
              <tr key={group}>
                <th scope="row">{group}</th>
                <td data-label="What to get">
                  <ul className="be-kinds">{kinds(group).map(([kind, n]) => <li key={kind}><b>{n}</b> × {HARDWARE[kind].name}</li>)}</ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mm-list">
          <li>The M3 insert holes are 4.0 mm and the M4 holes 5.6 mm. Check them against the inserts you buy, on the test coupon.</li>
          <li>M3 × 6 into an RS00&rsquo;s rear and M4 × 6 into an RS05&rsquo;s output are limits: those threads are 4.1 mm and 3.5 mm deep.</li>
          <li>The kit gives no length for the dowel pins or for the M6 bolts.</li>
        </ul>
      </section>

      <section id="order" className="mm-section">
        <h2>Assembly, step by step</h2>
        <p>
          {FLAT.length} steps. The order was checked against the kit&rsquo;s CAD, step by step: each part&rsquo;s way in is clear of what is
          already fitted, and each screw can still be reached when it goes in. Each instruction says what it rests on.
        </p>
        <ul className="mm-list">
          <li><span className="mm-tag is-fits">{BASIS.kit}</span></li>
          <li><span className="mm-tag is-check">{BASIS.cad}</span></li>
          <li><span className="mm-tag">{BASIS.open}</span></li>
        </ul>
        <p><Link className="mm-button" href={BUILD_3D}>Walk the build in 3D <span aria-hidden="true">→</span></Link></p>
        <div className="mm-stages">
          {STAGES.map((title, n) => (
            <details key={title} className="mm-stage" open={n === 0}>
              <summary>
                <span className="mm-stage-n">{n + 1}</span>
                <span className="mm-stage-text">
                  <span className="mm-stage-title">{title} <small>{STAGE_STEPS[n] === 1 ? "1 step" : `${STAGE_STEPS[n]} steps`}</small></span>
                </span>
              </summary>
              <div className="mm-stage-body">
                <p className="mm-small"><Link href={`${BUILD_3D}&step=${STAGE_START[n] + 1}`}>See this stage in 3D</Link></p>
                {FLAT.filter((step) => step.stage === n).map((step) => (
                  <div key={step.id} className="mm-move">
                    <h3 className="mm-move-title"><span>Step {step.index + 1}</span> {step.title}</h3>
                    <p className="mm-move-line">{step.line} <Link href={`${BUILD_3D}&step=${step.index + 1}`}>See it in 3D</Link></p>
                    {step.parts.length > 0 && (
                      <ul className="mm-pieces">
                        {step.parts.map(({ part, qty }) => (
                          <li key={part.id}>
                            <Thumb part={part} />
                            <span>
                              <b>{part.name}{qty > 1 && ` × ${qty}`}</b>
                              <span>{[fileNames(part).slice(0, part.kind === "print" ? 2 : 1).join(", "), sizeOf(part)].filter(Boolean).join(" · ")}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {step.hardware.length > 0 && (
                      <ul className="mm-list mm-hardware">{step.hardware.map((h) => <li key={h.kind}>{h.qty} × {HARDWARE[h.kind].name}</li>)}</ul>
                    )}
                    <ol className="mm-steps">
                      {step.details.map((d) => (
                        <li key={d.title}>
                          <h4>{d.title}</h4>
                          <p><span className={`mm-tag ${TAG[d.basis]}`}>{BASIS[d.basis]}</span></p>
                          <p>{d.body}</p>
                          {d.check && <p className="mm-callout is-check"><b>Check</b> {d.check}</p>}
                          {d.caution && <p className="mm-callout is-caution"><b>Careful</b> {d.caution}</p>}
                          {d.open && <p className="mm-callout"><b>Open</b> {d.open}</p>}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
        <h3>Where this order leaves the kit&rsquo;s</h3>
        <p>The kit&rsquo;s README gives a short order. Checked against its CAD, a few moves in it are blocked or leave a screw out of reach. These are the changes.</p>
        <dl className="mm-open">
          {ORDER_NOTES.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </section>

      <section id="ranges" className="mm-section">
        <h2>Joint ranges</h2>
        <p>The ranges the kit checked in CAD, with the arm&rsquo;s parts swept against the chest and each other. The legs have no joints that move.</p>
        <table className="mm-table">
          <thead><tr><th scope="col">Joint</th><th scope="col">Range</th></tr></thead>
          <tbody>
            {DEMO.map((d) => (
              <tr key={d.joint}><th scope="row">{d.name}</th><td data-label="Range">{d.joint === "waist" ? "Not given in the kit" : d.when ? `${d.says} ${d.when}` : d.says}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mm-small">The wrists, the neck and the head&rsquo;s tilt are fixed for now. Set 0 to 90° as the elbow&rsquo;s software limit before powering it.</p>
        <p className="mm-small">{HAND_THIGH}</p>
      </section>

      <section id="open" className="mm-section">
        <h2>Not settled yet</h2>
        <dl className="mm-open">
          {OPEN.map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        <Link className="mm-button" href={ROBOT_3D}>See the finished robot in 3D <span aria-hidden="true">→</span></Link>
      </section>
    </article>
  );
}
