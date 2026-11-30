"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { LabScene } from "./scene";
import type { HardwareId } from "./hardware";

type Part = {
  id: HardwareId;
  name: string;
  where: string;
  body: string;
  facts?: [string, string][];
  /** a counted breakdown, shown as a small table with a total */
  rows?: [string, number][];
  note?: string;
};

/* What the tour says about each part. The order is the pin numbers on the robot.
   The servo counts are the quantities in the InMoov bill of materials (inmoov.fr,
   "default hardware map"): 10 + 2 + 8 + 2 + 2 + 1 + 2 + 4 = 31. */
const PARTS: Part[] = [
  {
    id: "boards",
    name: "Two Arduino Megas, each with a custom PCB",
    where: "On its back",
    body: "Two Arduino Mega boards are mounted on the back of the torso, and each one carries a custom PCB. The left board controls the left side of the body and the right board controls the right side.",
    facts: [["Controllers", "2 × Arduino Mega"], ["Add-on", "1 custom PCB per board"]],
  },
  {
    id: "breakouts",
    name: "Breakout boards and wiring",
    where: "Shoulders, elbows, chest and head",
    body: "Each servo has three wires, and they run to the closest breakout board. From every breakout board, a ribbon cable runs back to the main board for its side.",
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
    body: "Every joint has its own actuator. The InMoov parts list calls for 31 servos:",
    rows: [["Fingers", 10], ["Wrists", 2], ["Arms and shoulders", 8], ["Head", 2], ["Neck", 2], ["Jaw", 1], ["Eyes", 2], ["Stomach", 4]],
    note: "Counted from the InMoov bill of materials.",
  },
  {
    id: "actuators",
    name: "Makeshift actuators",
    where: "Some joints",
    body: "Some joints run on actuators I put together myself instead of store-bought servos, to keep the cost down.",
  },
];

/* "Inside the robot": the story steps aside, the robot's shells turn to glass and the camera
   orbits it freely. Each part has a numbered pin on the robot and a row in the panel; picking
   either flies the camera to that part. The 3D side lives in scene.ts and hardware.ts. */
export default function RobotInspector({ open, onClose, scene }: { open: boolean; onClose: () => void; scene: RefObject<LabScene | null> }) {
  const [part, setPart] = useState<HardwareId | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pinEls = useRef<Partial<Record<HardwareId, HTMLElement | null>>>({});
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const closeCb = useRef(onClose);
  closeCb.current = onClose;

  const pick = (id: HardwareId | null) => {
    setPart(id);
    scene.current?.inspectPart(id);
  };

  useEffect(() => {
    const s = scene.current;
    if (!open || !s) return;
    s.setPins(pinEls.current);
    s.setInspect(true);
    const root = document.documentElement, was = root.style.overflow;
    root.style.overflow = "hidden"; // the page behind stays where it is
    const focus = setTimeout(() => closeRef.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCb.current();
      else if (e.key === "ArrowLeft") s.inspectOrbit(-0.3, 0);
      else if (e.key === "ArrowRight") s.inspectOrbit(0.3, 0);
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
    };
  }, [open, scene]);

  return (
    <div className={`rl-inspect ${open ? "is-open" : ""}`} role="dialog" aria-modal="true" aria-label="Inside the robot" aria-hidden={!open}>
      <div
        ref={stageRef}
        className="rl-inspect-stage"
        onPointerDown={(e) => { drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          scene.current?.inspectOrbit(-(e.clientX - d.x) * 0.007, (e.clientY - d.y) * 0.004);
          d.x = e.clientX; d.y = e.clientY;
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      />

      {/* the pins repeat the list below, so they are for pointers only */}
      {PARTS.map((p, i) => (
        <button
          key={p.id}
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

      <aside className="rl-inspect-panel">
        <p className="rl-index">InMoov, built in my garage</p>
        <h2 className="rl-inspect-title">Inside the robot</h2>
        <p className="rl-inspect-lede">Pick a part to fly to it. Drag the robot to turn it.</p>
        <ol className="rl-inspect-list">
          {PARTS.map((p, i) => {
            const on = part === p.id;
            return (
              <li key={p.id} className={`rl-part ${on ? "is-active" : ""}`}>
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
                    {p.rows && (
                      <table className="rl-part-rows">
                        <tbody>
                          {p.rows.map(([k, n]) => (
                            <tr key={k}>
                              <th scope="row">{k}</th>
                              <td>{n}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr>
                            <th scope="row">Total</th>
                            <td>{p.rows.reduce((sum, [, n]) => sum + n, 0)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    )}
                    {p.note && <p className="rl-part-note">{p.note}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <p className="rl-inspect-note">Sizes are the real parts&rsquo;; exact positions and cable routes are approximate.</p>
      </aside>

      <div className="rl-inspect-bar">
        {part && <button type="button" className="rl-chip" onClick={() => pick(null)}>Whole robot</button>}
        <button type="button" ref={closeRef} className="rl-chip is-active" tabIndex={open ? 0 : -1} onClick={onClose}>
          Close <span aria-hidden="true">✕</span>
        </button>
      </div>
      <p className="rl-inspect-hint">Drag to turn · scroll to zoom</p>
    </div>
  );
}
