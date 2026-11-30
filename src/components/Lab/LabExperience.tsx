"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Header from "@/components/Shared/Header/Header";
import { PROMPTS, type LabScene } from "./scene";
import { presentations } from "../../../public/data/PresentationData";
import { deployedAppPreview } from "../../../public/data/ResearchDeployedData";
import RobotInspector from "./RobotInspector";
import { AWARDS, BIO, ORGS, PAPERS, ROOM_PHOTOS, WORK } from "./content";
import { TOOL } from "./tool";
import "./lab.css";

/* The page is one scroll through the garage. First the robot's story, one beat per step
   (the robot is the subject, not the builder), then the camera goes along the back wall,
   where the rest of the portfolio hangs as real things. Each stop has a small card. */
const STEPS = [
  {
    key: "Built",
    title: "It started in a garage.",
    body: "This is an InMoov, an open-source humanoid. The parts came off a 3D printer one at a time. Keep scrolling and they go together.",
    specs: [["Platform", "InMoov, an open-source humanoid"], ["Build", "3D printed and assembled by hand"]],
  },
  {
    key: "Trained",
    title: "The model in its head is PhD research.",
    body: "This is the inside of its head. A sentence goes in through CLIP. A masked transformer fills in motion tokens over a few passes, keeping the ones it is sure of, and a decoder turns them into poses.",
    specs: [["Model", "MMM-272: VQ-VAE + masked transformer"], ["Trained with", "PyTorch on HumanML3D"]],
  },
  {
    key: "Virtual",
    title: "It runs on a digital character first.",
    body: "Before a motor turns, the output drives a digital character. Each frame includes 272 numbers with joint rotations for Unity, Unreal or Blender. The preview uses sample motions.",
    specs: [["Pose", "272 numbers per frame"], ["Rotations", "SMPL, recovered directly"]],
  },
  {
    key: "Deployed",
    title: "Then on the real joints.",
    body: "Same motion, now sent to the robot. The covers are see-through at this step, so the signal path and the gears are visible.",
    specs: [["Stack", "ROS 2, Python, C++"], ["Control", "Reinforcement learning"], ["Shown", "Upper body only (InMoov has no legs); gears are illustrative"]],
  },
];
/* The wall, left to right as the camera reaches it. The order here is the order in garage.ts. */
const STOPS = [
  { key: "Tool", title: deployedAppPreview.title, body: "The motion research, commercialized with my advisor and running as a platform you can try. Its home page is on the screen." },
  { key: "Work", title: "Selected work", body: "" },
  { key: "Research", title: "Research", body: "Medical AI, with clinical teams at Duke and UNC. Four papers, framed, all in peer review." },
  { key: "Hackathons", title: "Hackathons", body: "A badge on the rail for every result. Six so far." },
  { key: "Photos", title: "Photos", body: "From hackathon stages, workbenches and talks." },
  { key: "Affiliations", title: "Affiliations", body: "" },
  { key: "Talks", title: "Presentations", body: "The three most recent." },
  { key: "End", title: "That is the garage.", body: "The rest is on the other pages." },
];
const CARDS = [...STEPS, ...STOPS];
const TALKS = [...presentations].sort((a, b) => b.id - a.id).slice(0, 3);
const two = (n: number) => String(n).padStart(2, "0");
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/* The header of each card: its number, and a tick for every card so far. */
function StoryMark({ step }: { step: number }) {
  return (
    <p className="rl-mark">
      <span className="rl-mark-n" aria-hidden="true">{two(step)}</span>
      <span className="rl-mark-label">Build log<span className="rl-visually-hidden">, part {step} of {CARDS.length}</span></span>
      <span className="rl-mark-ticks" aria-hidden="true">
        {CARDS.map((c, n) => <span key={c.key} className={n < step ? "is-done" : ""} />)}
      </span>
    </p>
  );
}

export default function LabExperience() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<LabScene | null>(null);
  const stageEls = useRef<(HTMLElement | null)[]>([]);
  const panelEls = useRef<(HTMLElement | null)[]>([]);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [prompt, setPrompt] = useState(0);
  const [active, setActive] = useState(0);
  const [webgl, setWebgl] = useState(true);
  const [xray, setXray] = useState(false);
  const [inspect, setInspect] = useState(false);
  const inspectBtn = useRef<HTMLButtonElement>(null);
  const wasInspecting = useRef(false);
  // leaving the tour puts keyboard focus back on the button that opened it (once it is visible again)
  useEffect(() => {
    if (wasInspecting.current && !inspect) inspectBtn.current?.focus();
    wasInspecting.current = inspect;
  }, [inspect]);
  useEffect(() => {
    document.body.classList.add("rl-body");
    const canvas = canvasRef.current!;
    let disposed = false;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

    import("./scene")
      .then(({ createLabScene }) => {
        if (disposed) return;
        sceneRef.current = createLabScene(canvas, {
          monoFont: getComputedStyle(document.body).fontFamily, reducedMotion, bubble: bubbleRef.current,
          room: {
            papers: PAPERS.map((p) => ({ journal: p.journal, title: p.title, status: p.status, authors: p.authors.join(", ").replace(", et al.", " et al.") })),
            badges: AWARDS,
            screen: TOOL.shot.src,
            work: WORK.map((w) => ({ src: w.img, title: w.title })),
            photos: ROOM_PHOTOS.map((id) => `/images/lab-gallery/${id}.jpg`),
            logos: ORGS.map((o) => `/images/${o.file}.png`),
            talks: TALKS.map((t) => ({ date: t.date, title: t.title })),
          },
        });
        onScroll();
      })
      .catch(() => setWebgl(false));

    /* The page stage is a continuous number: 0 the hero, then one per card. Each step holds
       the camera for the first part of its scroll, then travels on; `local` is the 0-1
       progress through that hold, which is what drives the assembly in step 1. */
    const onScroll = () => {
      const vh = window.innerHeight;
      const tops = stageEls.current.map((el) => (el ? el.getBoundingClientRect().top : 0));
      let stage = tops.length - 1, local = 1;
      for (let i = 0; i < tops.length - 1; i++) {
        if (tops[i + 1] > 0) {
          const span = tops[i + 1] - tops[i];
          const f = clamp01(-tops[i] / span);
          const hold = i === 0 ? 0 : clamp01((span - vh) / span) * 0.8;
          stage = i + clamp01((f - hold) / (1 - hold));
          local = hold > 0 ? clamp01(f / hold) : f;
          break;
        }
      }
      sceneRef.current?.setStage(stage, local);
      panelEls.current.forEach((el, i) => {
        if (!el) return;
        const d = stage - (i + 1);
        const o = d < 0 ? 1 - clamp01((-d - 0.25) / 0.3) : 1 - clamp01((d - 0.2) / 0.35);
        el.style.opacity = String(o);
        el.style.pointerEvents = o > 0.9 ? "auto" : "none"; // a card's links work only while it is the one showing
        el.style.transform = `translate3d(0, ${(1 - o) * (d < 0 ? 28 : -28)}px, 0)`;
      });
      setActive(Math.round(stage));
    };
    /* Drag sideways anywhere that isn't a control to orbit the scene; it eases back on release.
       Vertical drags are left alone so touch scrolling still works. */
    let drag: { x: number; y: number; id: number; live: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, .rl-panel, .rl-inspect")) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, live: false };
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "mouse")
        sceneRef.current?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.live && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.5) { drag.live = true; document.body.classList.add("rl-dragging"); }
      if (drag.live) sceneRef.current?.setOrbit(-dx * 0.006, e.pointerType === "mouse" ? Math.max(-0.25, Math.min(0.35, dy * 0.0015)) : 0);
    };
    const onUp = () => {
      if (drag?.live) { sceneRef.current?.setOrbit(0, 0); document.body.classList.remove("rl-dragging"); }
      drag = null;
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("pointermove", onPointer, { passive: true });
    onScroll();

    return () => {
      disposed = true;
      document.body.classList.remove("rl-body");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const choose = (i: number) => {
    setPrompt(i);
    sceneRef.current?.setPrompt(i);
  };
  const onCards = active >= 1 && active <= CARDS.length;
  const activeCard = CARDS[active - 1]?.key;
  const robotInView = active <= STEPS.length || active >= CARDS.length;

  return (
    <div className={`rl ${webgl ? "" : "rl--flat"} ${inspect ? "rl--inspect" : ""}`}>
      <div className="rl-bg" aria-hidden="true" />
      <canvas ref={canvasRef} className="rl-canvas" aria-hidden="true" />
      {webgl && (
        <div ref={bubbleRef} className="rl-bubble">
          Scroll for a brief intro <span aria-hidden="true">↓</span>
        </div>
      )}

      {/* the site's own pill header, with its tabs */}
      <Header />

      <main>
        <section className="rl-hero" ref={(el) => { stageEls.current[0] = el; }}>
          <div className="rl-hero-inner">
            <p className="rl-hero-who">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="rl-face" src="/headshot.png" alt="" width={44} height={44} />
              <span>
                <b>Issam Alzouby</b>
                PhD student, UNC Charlotte
              </span>
            </p>
            <h1 className="rl-bio">{BIO}</h1>
            <div className="rl-hero-ctas">
              <Link href="/portfolio" className="rl-link">Portfolio</Link>
              <Link href="/contact" className="rl-link">Contact</Link>
              <a href="/IssamAlzouby-CV.pdf" className="rl-link" target="_blank" rel="noreferrer">CV</a>
            </div>
          </div>
        </section>

        {/* the cards: fixed in place, cross-fading as the camera moves */}
        <div className={`rl-panels ${onCards ? "is-on" : ""}`}>
          {STEPS.map((s, i) => (
            <article key={s.key} className="rl-panel" ref={(el) => { panelEls.current[i] = el; }}>
              <StoryMark step={i + 1} />
              <h2 className="rl-h2">{s.title}</h2>
              <p className="rl-body-copy">{s.body}</p>
              <dl className="rl-specs">
                {s.specs.map(([k, v]) => (
                  <div key={k} className="rl-spec">
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {webgl && s.key === "Virtual" && activeCard === "Virtual" && (
                <div className="rl-motion-picker">
                  <select
                    aria-label="Sample motion prompt"
                    value={prompt}
                    onChange={(event) => choose(Number(event.target.value))}
                  >
                    {PROMPTS.map((p, index) => <option key={p.id} value={index}>{p.label}</option>)}
                  </select>
                </div>
              )}
            </article>
          ))}
          {STOPS.map((g, i) => (
            <article key={g.key} className="rl-panel" ref={(el) => { panelEls.current[STEPS.length + i] = el; }}>
              <StoryMark step={STEPS.length + i + 1} />
              <h2 className="rl-h2">{g.title}</h2>
              {g.body && <p className="rl-body-copy">{g.body}</p>}
              {g.key === "Research" && (
                <ol className="rl-stop-list">
                  {PAPERS.map((p) => (
                    <li key={p.title}>
                      <Link href="/research">{p.title}</Link>
                      <span>{p.journal}, {p.status.toLowerCase()}</span>
                    </li>
                  ))}
                </ol>
              )}
              {g.key === "Hackathons" && (
                <ol className="rl-stop-list rl-stop-list--tight">
                  {AWARDS.map((a) => (
                    <li key={a.event}>
                      <b>{a.place}</b> {a.event}
                      <span>{[a.year, a.note].filter(Boolean).join(", ")}</span>
                    </li>
                  ))}
                </ol>
              )}
              {g.key === "Tool" && (
                <ul className="rl-stop-links">
                  <li><a href={TOOL.url} className="rl-link" target="_blank" rel="noreferrer">Open the live app</a></li>
                </ul>
              )}
              {g.key === "Work" && (
                <ol className="rl-stop-list">
                  {WORK.map((w) => (
                    <li key={w.id}>
                      <Link href={`/portfolio_details/${w.id}`}>{w.title}</Link>
                      <span>{w.meta}</span>
                    </li>
                  ))}
                </ol>
              )}
              {g.key === "Affiliations" && (
                <ul className="rl-stop-list rl-stop-list--tight rl-stop-list--pairs">
                  {ORGS.map((o) => <li key={o.file}>{o.name}</li>)}
                </ul>
              )}
              {g.key === "Talks" && (
                <ol className="rl-stop-list">
                  {TALKS.map((t) => (
                    <li key={t.id}>
                      <Link href={`/presentations/${t.slug}`}>{t.title}</Link>
                      <span>{t.date}</span>
                    </li>
                  ))}
                </ol>
              )}
              {g.key === "End" && (
                <ul className="rl-stop-links">
                  {[["Portfolio", "/portfolio"], ["Research", "/research"], ["Presentations", "/presentations"], ["Speaking", "/speaking"], ["Contact", "/contact"]].map(([label, href]) => (
                    <li key={href}><Link href={href} className="rl-link">{label}</Link></li>
                  ))}
                  <li><a href="/IssamAlzouby-CV.pdf" className="rl-link" target="_blank" rel="noreferrer">CV</a></li>
                </ul>
              )}
            </article>
          ))}
        </div>
        {/* Scroll distance for each card; the copy above is fixed and cross-fades. */}
        {CARDS.map((s, i) => (
          <div key={s.key} className={`rl-step ${i === 0 ? "rl-step--long" : ""} ${i >= STEPS.length ? "rl-step--stop" : ""}`} ref={(el) => { stageEls.current[i + 1] = el; }} />
        ))}
        <div className="rl-rest" ref={(el) => { stageEls.current[CARDS.length + 1] = el; }}>
          <p className="rl-foot">
            Robot model: InMoov, designed by Gaël Langevin (CC BY-NC). Character: Mixamo X Bot. Workshop tools and materials: Poly Haven (CC0).<br />
            Test build of the new home page. Not public.
          </p>
        </div>
      </main>

      {webgl && (
        <div className={`rl-tools ${robotInView ? "is-on" : ""}`} role="group" aria-label="Robot controls">
          <button
            type="button"
            className={`rl-chip ${xray ? "is-active" : ""}`}
            aria-pressed={xray}
            onClick={() => { setXray(!xray); sceneRef.current?.setXray(!xray); }}
          >
            X-ray
          </button>
          <button type="button" ref={inspectBtn} className="rl-chip" onClick={() => setInspect(true)}>
            See inside the robot
          </button>
          <span className="rl-tools-hint">Drag to rotate</span>
        </div>
      )}
      {webgl && <RobotInspector open={inspect} scene={sceneRef} onClose={() => setInspect(false)} />}
    </div>
  );
}
