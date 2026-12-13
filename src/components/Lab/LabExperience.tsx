"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { useRouter } from "next/navigation";
import Header from "@/components/Shared/Header/Header";
import { PROMPTS, type LabScene, type Tour } from "./scene";
import { deployedAppPreview } from "../../../public/data/ResearchDeployedData";
import RobotInspector from "./RobotInspector";
import { AWARDS, BIO, EXHIBIT_PAGES, EXHIBIT_PAGE_IDS, exhibitPreview, GARAGE_STOP_ORDER, ORGS, PAPERS, ROOM_PHOTOS, type ExhibitPage, type GarageStopId } from "./content";
import { PROJECT_COLLECTIONS } from "./projects";
import { EXHIBIT_ITEMS, EXHIBIT_LAYOUTS, type BrowseSection } from "./exhibitItems";
import { TOOL } from "./tool";
import "./lab.css";

/* The cards and controls over the scene are set in IBM Plex Sans, with Plex Mono for file names
   and counts. The site's own Jost stays on its header and on the introduction. */
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

/* The page is one scroll through the garage. First the robot's story, one beat per step
   (the robot is the subject, not the builder), then the camera goes along the back wall,
   where the rest of the portfolio hangs as real things. Each stop has a small card. */
const STEPS = [
  {
    key: "Built",
    title: "It started in a garage.",
    body: "Scroll to watch the parts fly from the printer and assemble on the stand.",
    specs: [["Platform", "Open-source humanoid"], ["Build", "3D printed, assembled by hand"]],
  },
  {
    key: "Trained",
    title: "The model in its head is PhD research.",
    body: "A sentence goes in through CLIP. A masked transformer fills in motion tokens, and a decoder turns them into poses.",
    specs: [["Model", "MMM-272: VQ-VAE + masked transformer"], ["Trained with", "PyTorch on HumanML3D"]],
  },
  {
    key: "Virtual",
    title: "It runs on a digital character first.",
    body: "Before a motor turns, the output drives a digital character. The preview uses sample motions.",
    specs: [["Pose", "272 numbers per frame"], ["Rotations", "SMPL, recovered directly"], ["Works in", "Unity, Unreal, Blender"]],
  },
  {
    key: "Deployed",
    title: "Then on the real joints.",
    body: "The same motion, sent to the robot. The covers are see-through here to show the signal path and the gears.",
    specs: [["Stack", "ROS 2, Python, C++"], ["Control", "Reinforcement learning"], ["Shown", "Upper body with illustrative gears"]],
  },
];
const STOP_COPY: Record<GarageStopId, { title: string; body: string; exhibit?: ExhibitPage }> = {
  Work: { title: "Projects", body: "Hover a build or tap its tag." },
  Tool: { title: deployedAppPreview.title, body: "The motion research, commercialized with my advisor. Its home page is on the screen." },
  Research: { title: "Research", body: "Hover or tap a paper for its summary.", exhibit: "research" },
  Speaking: { title: "Speaking", body: "Hover or tap an event for its photo and details.", exhibit: "speaking" },
  Talks: { title: "Presentations", body: "", exhibit: "presentations" },
  Affiliations: { title: "Affiliations", body: "" },
  Hackathons: { title: "Hackathons", body: "A badge on the rail for every result. Six so far." },
  Photos: { title: "Photos", body: "From hackathon stages, workbenches and talks." },
  End: { title: "That is the garage.", body: "The rest is on the other pages." },
};
const STOPS = GARAGE_STOP_ORDER.map((key) => ({ key, ...STOP_COPY[key] }));
const CARDS = [...STEPS, ...STOPS];
/* Shown once: as the page's last line on a wide screen, inside the last card on a tall one. */
const CREDITS = (
  <>
    Humanoid model by Gaël Langevin (CC BY-NC) and <a href="https://github.com/apirrone/Open_Duck_Mini/tree/v2">Open Duck Mini v2</a> (Apache 2.0). Character: Mixamo X Bot. Workshop tools and materials: Poly Haven (CC0).
  </>
);
/** a label with a shorter form for narrow screens; the stylesheet shows one of the two */
const Label = ({ full, short }: { full: string; short: string }) => (
  <>
    <span className="rl-long">{full}</span>
    <span className="rl-short">{short}</span>
  </>
);
const PROJECT_STAGE = CARDS.findIndex((card) => card.key === "Work") + 1;
const EXHIBIT_STAGES = Object.fromEntries(
  STOPS.flatMap(({ exhibit }, i) => exhibit ? [[exhibit, STEPS.length + i + 1]] : []),
) as Record<ExhibitPage, number>;
const ANCHOR_STAGES = new Map<string, number>([
  ["#projects", PROJECT_STAGE],
  ...EXHIBIT_PAGE_IDS.map((page) => [`#${page}`, EXHIBIT_STAGES[page]] as const),
]);
const GARAGE_SECTIONS = { "/research": "#research", "/speaking": "#speaking" };
const BROWSE_SECTIONS = ["research", "speaking"] as const;
const INITIAL_BROWSE = { research: { layout: 0, item: -1 }, speaking: { layout: 0, item: -1 } };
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

function BrowseExhibitPanel({ section, layout, selected, webgl, chooseLayout, chooseItem }: {
  section: BrowseSection;
  layout: number;
  selected: number;
  webgl: boolean;
  chooseLayout: (section: BrowseSection, index: number) => void;
  chooseItem: (section: BrowseSection, index: number) => void;
}) {
  const item = EXHIBIT_ITEMS[section][selected];
  const title = EXHIBIT_PAGES[section].title;
  return (
    <>
      <div className="rl-browse-controls">
        {webgl && (
          <div className="rl-motion-picker">
            <select aria-label={`${title} layout`} value={layout} onChange={(event) => chooseLayout(section, Number(event.target.value))}>
              {EXHIBIT_LAYOUTS[section].map((name, index) => <option key={name} value={index}>{name}</option>)}
            </select>
          </div>
        )}
        <div className="rl-motion-picker">
          <select aria-label={`${title} item`} value={selected} onChange={(event) => chooseItem(section, Number(event.target.value))}>
            <option value={-1}>{section === "research" ? "Choose a paper" : "Choose an event"}</option>
            {EXHIBIT_ITEMS[section].map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
          </select>
        </div>
      </div>
      {item && (
        <div className="rl-project-detail rl-browse-detail" aria-live="polite">
          <p className="rl-project-category">{item.category}</p>
          <h3>{item.title}</h3>
          <p className="rl-project-description">{item.description}</p>
          {item.href && <Link href={item.href} className="rl-link" prefetch={false}>Read more</Link>}
        </div>
      )}
    </>
  );
}

export default function LabExperience() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<LabScene | null>(null);
  const jumpToSection = useRef<((hash: string) => boolean) | null>(null);
  const [movingSection, setMovingSection] = useState(false);
  const stageEls = useRef<(HTMLElement | null)[]>([]);
  const panelEls = useRef<(HTMLElement | null)[]>([]);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const exhibitTarget = useRef<HTMLAnchorElement>(null);
  const exhibitItems = useRef(new Map<number, HTMLButtonElement>());
  const [browse, setBrowse] = useState(INITIAL_BROWSE);
  const browseRef = useRef(INITIAL_BROWSE);
  const exhibitOverlay = useRef<HTMLDivElement>(null);
  const [openingPage, setOpeningPage] = useState<ExhibitPage | null>(null);
  const projectTargets = useRef(new Map<string, HTMLButtonElement>());
  const collectionRef = useRef(0);
  const [prompt, setPrompt] = useState(0);
  const [active, setActive] = useState(0);
  const [webgl, setWebgl] = useState(true);
  const [inspect, setInspect] = useState(false);
  const [inspectTour, setInspectTour] = useState<Tour>("inmoov");
  const [inspectBuild, setInspectBuild] = useState<number | false>(false); // open min-E or BUD-E v2 on this assembly step
  const [duckReady, setDuckReady] = useState(false);
  const [duckView, setDuckView] = useState(false);
  const [collection, setCollection] = useState(0);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const inspectBtn = useRef<HTMLButtonElement>(null);
  const heroInner = useRef<HTMLDivElement>(null);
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
    const pathname = window.location.pathname;
    const hash = window.location.hash;
    const anchorStage = ANCHOR_STAGES.get(hash);
    const anchor = anchorStage === undefined ? null : stageEls.current[anchorStage];
    let landingFrame = 0;
    let landingInteracted = false;
    const alignLandingAnchor = () => {
      if (anchor && !landingInteracted && window.location.hash === hash) {
        window.scrollTo({ top: Math.ceil(window.scrollY + anchor.getBoundingClientRect().top), behavior: "instant" });
      }
    };
    const settleLandingAnchor = () => {
      cancelAnimationFrame(landingFrame);
      landingFrame = requestAnimationFrame(alignLandingAnchor);
    };
    const leaveLandingAnchor = () => { landingInteracted = true; };
    alignLandingAnchor();
    if (anchor) {
      window.addEventListener("load", settleLandingAnchor, { once: true });
      window.addEventListener("wheel", leaveLandingAnchor, { passive: true, once: true });
      window.addEventListener("pointerdown", leaveLandingAnchor, { once: true });
      window.addEventListener("keydown", leaveLandingAnchor, { once: true });
    }

    import("./scene")
      .then(({ createLabScene }) => {
        if (disposed) return;
        sceneRef.current = createLabScene(canvas, {
          monoFont: getComputedStyle(document.body).fontFamily, reducedMotion, bubble: bubbleRef.current,
          projects: { stage: PROJECT_STAGE, elements: projectTargets.current },
          exhibits: { stages: EXHIBIT_STAGES, target: exhibitTarget, items: exhibitItems.current, overlay: exhibitOverlay },
          onDuckReady: () => {
            if (disposed) return;
            if (anchor) settleLandingAnchor();
            setDuckReady(true);
          },
          room: {
            papers: PAPERS.map((p) => ({ journal: p.journal, title: p.title, status: p.status, authors: p.authors.join(", ").replace(", et al.", " et al.") })),
            badges: AWARDS,
            screen: TOOL.shot.src,
            projects: PROJECT_COLLECTIONS[collectionRef.current].items,
            photos: ROOM_PHOTOS.map((id) => `/images/lab-gallery/${id}.jpg`),
            logos: ORGS.map((o) => `/images/${o.file}.png`),
          },
        });
        for (const section of BROWSE_SECTIONS) {
          const { layout, item } = browseRef.current[section];
          sceneRef.current.setBrowseLayout(section, layout);
          sceneRef.current.selectExhibitItem(section, item);
        }
        alignLandingAnchor();
        onScroll();
        // ?inside=min-e, ?inside=bud-e-v2 (or ?inside=inmoov) opens straight into the tour, so a robot can be shared as a link;
        // ?inside=min-e-build or ?inside=bud-e-v2-build opens it on the assembly steps, and &step=12 on that step
        const inside = new URLSearchParams(window.location.search).get("inside");
        if (inside) {
          setInspectTour(inside.startsWith("min-e") ? "mine" : inside.startsWith("bud-e-v2") ? "budev2" : "inmoov");
          const at = Number(new URLSearchParams(window.location.search).get("step"));
          setInspectBuild(inside.endsWith("-build") && (Number.isInteger(at) && at > 0 ? at - 1 : 0));
          setInspect(true);
        }
      })
      .catch(() => setWebgl(false));

    /* The page stage is a continuous number: 0 the hero, then one per card. Each step holds
       the camera for the first part of its scroll, then travels on; `local` is the 0-1
       progress through that hold, which is what drives the assembly in step 1. */
    const stackedScreen = matchMedia("(max-aspect-ratio: 9/10)");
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
      // On a tall screen the introduction is fixed at the foot of the screen (lab.css): it fades out over the
      // first third of the way to the first card, and stops taking taps once it is mostly gone.
      const hero = heroInner.current;
      if (hero) {
        const o = 1 - clamp01((stage - 0.03) / 0.3), fixed = stackedScreen.matches;
        hero.style.setProperty("--hero", o.toFixed(3));
        hero.inert = fixed && o < 0.6;
        hero.style.visibility = fixed && o <= 0 ? "hidden" : "";
      }
      panelEls.current.forEach((el, i) => {
        if (!el) return;
        const d = stage - (i + 1);
        const o = d < 0 ? 1 - clamp01((-d - 0.25) / 0.3) : 1 - clamp01((d - 0.2) / 0.35);
        el.style.opacity = String(o);
        el.inert = o < 0.9;
        el.style.pointerEvents = o > 0.9 ? "auto" : "none"; // a card's links work only while it is the one showing
        el.style.transform = `translate3d(0, ${(1 - o) * (d < 0 ? 28 : -28)}px, 0)`;
      });
      setActive(Math.round(stage));
    };
    const goToSection = (fragment: string, remember = true) => {
      const destination = fragment === "" ? 0 : ANCHOR_STAGES.get(fragment);
      if (destination === undefined) return false;
      const step = stageEls.current[destination];
      if (!step) return false;

      leaveLandingAnchor();
      cancelAnimationFrame(landingFrame);
      if (remember && location.hash !== fragment) {
        window.history.pushState(null, "", fragment || location.pathname + location.search);
      }
      const moving = sceneRef.current?.travelToStage(destination, () => setMovingSection(false));
      setMovingSection(moving ?? false);
      setDuckView(false);
      window.scrollTo({ top: Math.ceil(window.scrollY + step.getBoundingClientRect().top), behavior: "instant" });
      onScroll();
      return true;
    };
    jumpToSection.current = goToSection;
    let historyFrame = 0;
    const onHistory = () => {
      cancelAnimationFrame(historyFrame);
      historyFrame = requestAnimationFrame(() => {
        if (location.pathname === pathname) goToSection(location.hash, false);
      });
    };
    window.addEventListener("popstate", onHistory);
    /* Drag sideways anywhere that isn't a control to orbit the scene; it eases back on release.
       Vertical drags are left alone so touch scrolling still works. */
    let drag: { x: number; y: number; id: number; live: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, select, .rl-panel, .rl-inspect")) return;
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
      cancelAnimationFrame(landingFrame);
      cancelAnimationFrame(historyFrame);
      window.removeEventListener("popstate", onHistory);
      jumpToSection.current = null;
      window.removeEventListener("load", settleLandingAnchor);
      window.removeEventListener("wheel", leaveLandingAnchor);
      window.removeEventListener("pointerdown", leaveLandingAnchor);
      window.removeEventListener("keydown", leaveLandingAnchor);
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

  useEffect(() => {
    sceneRef.current?.setDuckView(duckView);
    if (!duckView) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDuckView(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [duckView]);

  const choose = (i: number) => {
    setPrompt(i);
    sceneRef.current?.setPrompt(i);
  };
  const onCards = active >= 1 && active <= CARDS.length;
  const activeCard = CARDS[active - 1]?.key;
  const robotInView = active <= STEPS.length || active >= CARDS.length;
  const shelfInView = active === PROJECT_STAGE && !inspect && !duckView && !openingPage;
  const activeExhibit = STOPS[active - STEPS.length - 1]?.exhibit;
  const activeBrowse = activeExhibit && activeExhibit !== "presentations" ? activeExhibit : null;
  const shelfProjects = PROJECT_COLLECTIONS[collection].items;
  const project = shelfProjects.find(({ key }) => key === selectedProject);

  useEffect(() => {
    if (!shelfInView) setSelectedProject(null);
  }, [shelfInView]);

  useEffect(() => {
    sceneRef.current?.highlightProject(selectedProject);
    if (!selectedProject) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedProject(null);
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [selectedProject]);

  const chooseCollection = (index: number) => {
    collectionRef.current = index;
    setCollection(index);
    setSelectedProject(null);
    sceneRef.current?.setProjects(PROJECT_COLLECTIONS[index].items);
  };

  const chooseExhibitLayout = (section: BrowseSection, layout: number) => {
    browseRef.current = { ...browseRef.current, [section]: { ...browseRef.current[section], layout } };
    setBrowse(browseRef.current);
    sceneRef.current?.setBrowseLayout(section, layout);
  };

  const chooseExhibitItem = (section: BrowseSection, item: number) => {
    if (browseRef.current[section].item === item) return;
    browseRef.current = { ...browseRef.current, [section]: { ...browseRef.current[section], item } };
    setBrowse(browseRef.current);
    sceneRef.current?.selectExhibitItem(section, item);
  };

  const openExhibit = (href: string) => {
    const page = EXHIBIT_PAGE_IDS.find((id) => href === `/${id}`);
    if (!page || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (openingPage) return true;
    const started = sceneRef.current?.openExhibitPage(page, () => router.push(href));
    if (!started) return false;
    router.prefetch(href);
    setOpeningPage(page);
    return true;
  };

  const interceptNavigation = (href: string) => Boolean(jumpToSection.current?.(href === "/" ? "" : href)) || openExhibit(href);
  const onExhibitNavigate = (href: string, event: { preventDefault: () => void }) => {
    if (interceptNavigation(href)) event.preventDefault();
  };

  return (
    <div className={`rl ${plex.variable} ${plexMono.variable} ${webgl ? "" : "rl--flat"} ${inspect ? "rl--inspect" : ""} ${duckView ? "rl--duck" : ""} ${openingPage ? "rl--opening-exhibit" : ""} ${movingSection ? "rl--moving-section" : ""}`}>
      <div className="rl-bg" aria-hidden="true" />
      <canvas ref={canvasRef} className="rl-canvas" aria-hidden="true" />
      {webgl && (
        <div ref={bubbleRef} className="rl-bubble">
          Scroll for a brief intro <span aria-hidden="true">↓</span>
        </div>
      )}

      {/* the site's own pill header, with its tabs */}
      <Header
        projectsHref="#projects"
        sectionLinks={GARAGE_SECTIONS}
        interceptNavigation={interceptNavigation}
        viewLink={{ href: "/about", label: "Traditional view" }}
      />

      {openingPage && (
        <>
          <div ref={exhibitOverlay} className="rl-exhibit-preview" aria-hidden="true">
            <picture>
              <source media="(max-width: 680px)" srcSet={exhibitPreview(openingPage, "tall")} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={exhibitPreview(openingPage, "wide")} alt="" />
            </picture>
          </div>
          <div className="rl-visually-hidden" role="status">Opening {EXHIBIT_PAGES[openingPage].title}</div>
        </>
      )}

      <main>
        <section className="rl-hero" ref={(el) => { stageEls.current[0] = el; }}>
          <div className="rl-hero-inner" ref={heroInner}>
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
              <Link href="#projects" className="rl-link" onNavigate={(event) => onExhibitNavigate("#projects", event)}>Projects</Link>
              <Link href="/contact" className="rl-link">Contact</Link>
              <a href="/IssamAlzouby-CV.pdf" className="rl-link" target="_blank" rel="noreferrer">CV</a>
            </div>
          </div>
        </section>

        {/* Each step holds its camera view while the user explores the exhibit. */}
        {CARDS.map((step, i) => (
          <div
            key={step.key}
            id={step.key === "Work" ? "projects" : STOPS[i - STEPS.length]?.exhibit}
            className={`rl-step ${i === 0 ? "rl-step--long" : ""} ${i >= STEPS.length ? "rl-step--stop" : ""}`}
            ref={(el) => { stageEls.current[i + 1] = el; }}
          />
        ))}

        {webgl && shelfInView && (
          <div className="rl-exhibit-targets" role="group" aria-label="Projects on the shelf">
            {shelfProjects.map(({ key, title }) => (
              <button
                key={key}
                type="button"
                hidden
                className="rl-exhibit-target rl-project-target"
                aria-label={title}
                aria-expanded={key === selectedProject}
                aria-controls="rl-project-detail"
                ref={(el) => {
                  if (el) projectTargets.current.set(key, el);
                  else projectTargets.current.delete(key);
                }}
                onPointerEnter={(event) => { if (event.pointerType === "mouse") setSelectedProject(key); }}
                onFocus={() => setSelectedProject(key)}
                onClick={() => setSelectedProject(key)}
              />
            ))}
          </div>
        )}

        {webgl && activeExhibit === "presentations" && !inspect && !duckView && !openingPage && (
          <div className="rl-exhibit-targets">
            <Link
              key={activeExhibit}
              ref={exhibitTarget}
              href={`/${activeExhibit}`}
              onNavigate={(event) => onExhibitNavigate(`/${activeExhibit}`, event)}
              hidden
              className="rl-exhibit-target"
              aria-label={EXHIBIT_PAGES[activeExhibit].linkLabel}
            />
          </div>
        )}

        {webgl && activeBrowse && !inspect && !duckView && !openingPage && (
          <div className="rl-exhibit-targets" role="group" aria-label={`${EXHIBIT_PAGES[activeBrowse].title} items`}>
            {EXHIBIT_ITEMS[activeBrowse].map(({ label }, index) => (
              <button
                key={`${activeBrowse}-${index}`}
                type="button"
                hidden
                className="rl-exhibit-target rl-browse-target"
                aria-label={label}
                aria-pressed={browse[activeBrowse].item === index}
                ref={(el) => {
                  if (el) exhibitItems.current.set(index, el);
                  else exhibitItems.current.delete(index);
                }}
                onPointerEnter={(event) => { if (event.pointerType === "mouse") chooseExhibitItem(activeBrowse, index); }}
                onFocus={() => chooseExhibitItem(activeBrowse, index)}
                onClick={() => chooseExhibitItem(activeBrowse, index)}
              />
            ))}
          </div>
        )}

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
            <article key={g.key} className={`rl-panel ${g.key === "Work" || g.exhibit ? "rl-panel--exhibit" : ""}`} ref={(el) => { panelEls.current[STEPS.length + i] = el; }}>
              {g.key !== "Work" && !g.exhibit && <StoryMark step={STEPS.length + i + 1} />}
              <h2 className="rl-h2">{g.title}</h2>
              {g.body && <p className="rl-body-copy">{g.body}</p>}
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
                <>
                  <div className="rl-project-collection rl-motion-picker">
                    <select aria-label="Project collection" value={collection} onChange={(event) => chooseCollection(Number(event.target.value))}>
                      {PROJECT_COLLECTIONS.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
                    </select>
                  </div>
                  {!webgl && (
                    <ul className="rl-stop-list">
                      {shelfProjects.map(({ key, href, title }) => <li key={key}><Link href={href}>{title}</Link></li>)}
                    </ul>
                  )}
                  <div id="rl-project-detail" hidden={!project}>
                    {project && (
                      <div className="rl-project-detail">
                        <button
                          className="rl-project-close"
                          type="button"
                          aria-label="Close project preview"
                          onClick={(event) => {
                            setSelectedProject(null);
                            event.currentTarget.closest(".rl-panel")?.querySelector("select")?.focus();
                          }}
                        >×</button>
                        <p className="rl-project-category">{project.category}</p>
                        <h3>{project.title}</h3>
                        <p className="rl-project-description">{project.description}</p>
                        <Link href={project.href} className="rl-link" prefetch={false}>View project</Link>
                      </div>
                    )}
                  </div>
                  <Link href="/portfolio" className="rl-project-all" prefetch={false}>All projects</Link>
                </>
              )}
              {g.key === "Affiliations" && (
                <ul className="rl-stop-list rl-stop-list--tight rl-stop-list--pairs">
                  {ORGS.map((o) => <li key={o.file}>{o.name}</li>)}
                </ul>
              )}
              {g.exhibit && g.exhibit !== "presentations" && (
                <BrowseExhibitPanel
                  section={g.exhibit}
                  layout={browse[g.exhibit].layout}
                  selected={browse[g.exhibit].item}
                  webgl={webgl}
                  chooseLayout={chooseExhibitLayout}
                  chooseItem={chooseExhibitItem}
                />
              )}
              {g.exhibit && (
                <Link href={`/${g.exhibit}`} className="rl-link rl-exhibit-link" onNavigate={(event) => onExhibitNavigate(`/${g.exhibit}`, event)}>
                  {g.exhibit === "presentations" ? "Open presentations" : `View all ${g.title.toLowerCase()}`}
                </Link>
              )}
              {g.key === "End" && (
                <ul className="rl-stop-links">
                  {[["Projects", "#projects"], ["Research", "#research"], ["Speaking", "#speaking"], ["Presentations", "/presentations"], ["Contact", "/contact"]].map(([label, href]) => (
                    <li key={href}>
                      <Link href={href} className="rl-link" onNavigate={(event) => onExhibitNavigate(href, event)}>{label}</Link>
                    </li>
                  ))}
                  <li><a href="/IssamAlzouby-CV.pdf" className="rl-link" target="_blank" rel="noreferrer">CV</a></li>
                </ul>
              )}
              {g.key === "End" && <p className="rl-credits">{CREDITS}</p>}
            </article>
          ))}
        </div>
        <div className="rl-rest" ref={(el) => { stageEls.current[CARDS.length + 1] = el; }}>
          <p className="rl-foot">{CREDITS}</p>
        </div>
      </main>

      {webgl && duckReady && (
        <button type="button" className="rl-chip rl-duck-view" onClick={() => setDuckView(!duckView)}>
          {duckView ? "Back to garage" : <Label full="Follow OpenDuck Mini" short="Follow the duck" />}
        </button>
      )}

      {webgl && (
        <div className={`rl-tools ${robotInView ? "is-on" : ""}`} role="group" aria-label="Robot controls">
          {/* on a narrow screen the chips carry the robots' names alone, and this word says what they open */}
          <span className="rl-tools-lead" aria-hidden="true">Look inside</span>
          <button type="button" ref={inspectBtn} className="rl-chip" onClick={() => { setInspectTour("inmoov"); setInspectBuild(false); setInspect(true); }}>
            <Label full="See inside the robot" short="InMoov" />
          </button>
          <button type="button" className="rl-chip" onClick={() => { setInspectTour("mine"); setInspectBuild(false); setInspect(true); }}>
            <Label full="See the min-E plan" short="min-E" />
          </button>
          <button type="button" className="rl-chip" onClick={() => { setInspectTour("budev2"); setInspectBuild(0); setInspect(true); }}>
            <Label full="See the BUD-E v2 build" short="BUD-E v2" />
          </button>
          <span className="rl-tools-hint">Drag to rotate</span>
        </div>
      )}
      {webgl && <RobotInspector key={inspectTour} open={inspect} scene={sceneRef} initial={inspectTour} initialBuild={inspectBuild} onClose={() => setInspect(false)} />}
    </div>
  );
}
