"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { useRouter } from "next/navigation";
import Header from "@/components/Shared/Header/Header";
import type { LabScene, Tour } from "./scene"; // types only: the 3D engine is loaded after the page
import { PROMPTS } from "./prompts";
import { deployedAppPreview } from "../../../public/data/ResearchDeployedData";
import dynamic from "next/dynamic";
import { AWARDS, BIO, EXHIBIT_PAGES, EXHIBIT_PAGE_IDS, exhibitPreview, GARAGE_STOP_ORDER, ORGS, PAPERS, ROOM_PHOTOS, type ExhibitPage, type GarageStopId } from "./content";
import { PROJECT_COLLECTIONS } from "./projects";
import { EXHIBIT_ITEMS, type BrowseSection } from "./exhibitItems";
import { TOOL, TV_VIDEO } from "./tool";
import { lockSections } from "./sectionLock";
import "./lab.css";

// the tour of the robots, with every build step in it: fetched once the scene is up, or when it is opened
const RobotInspector = dynamic(() => import("./RobotInspector"), { ssr: false });

/* The cards and controls over the scene are set in IBM Plex Sans, with Plex Mono for file names
   and counts. The site's own Jost stays on its header and on the introduction. */
// the introduction is in the site's own font; these two are for the cards further down, so they do not hold it up
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap", preload: false });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap", preload: false });

/* The page is one scroll through the garage. First the robot's story, one beat per step
   (the robot is the subject, not the builder), then the camera goes along the back wall,
   where the rest of the portfolio hangs as real things. Each stop has a small card. */
const STEPS = [
  {
    key: "Built",
    title: "It started in a garage.",
    body: "Watch the parts fly from the printer and assemble on the stand.",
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
  Work: { title: "Projects", body: "Pick a build on the shelf for its details." },
  Tool: { title: deployedAppPreview.title, body: "The motion research, commercialized with my advisor. On the screen: how a humanoid learns to follow a motion, from my video on SuperMimic." },
  Research: { title: "Research", body: "Pick a paper for its summary.", exhibit: "research" },
  Speaking: { title: "Speaking", body: "Pick an event for its photo and details.", exhibit: "speaking" },
  Talks: { title: "Presentations", body: "", exhibit: "presentations" },
  Affiliations: { title: "Affiliations", body: "" },
  Hackathons: { title: "Hackathons", body: "A badge on the rail for every result. Six so far." },
  Photos: { title: "Photos", body: "From hackathon stages, workbenches and talks." },
  End: { title: "That is the garage.", body: "Papers, talks and awards are in the Research Portfolio." },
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
  ...EXHIBIT_PAGE_IDS.flatMap((page) => EXHIBIT_STAGES[page] ? [[`#${page}`, EXHIBIT_STAGES[page]] as const] : []),
]);
const STAGE_ANCHORS = new Map([...ANCHOR_STAGES].map(([hash, stage]) => [stage, hash] as const));
/* The whole page as one rail along the bottom: the robot's story as one long segment, then a
   segment for each stop along the wall. It shows how far through the garage the visitor is and
   names the part in view, and each segment goes to its stop. */
const WAY = [
  { label: "The robot", first: 1, cards: STEPS.length },
  ...STOPS.map((stop, i) => ({ label: stop.key === "End" ? "Contact and CV" : stop.title, first: STEPS.length + i + 1, cards: 1 })),
];
const BROWSE_SECTIONS = ["research", "speaking"] as const;
const INITIAL_BROWSE = { research: { layout: 0, item: -1 }, speaking: { layout: 0, item: -1 } };
const two = (n: number) => String(n).padStart(2, "0");
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/* The header of each card of the robot's story: its number, and a tick for every part so far.
   The stops along the wall carry no count; the rail under the header says where they are. */
function StoryMark({ step }: { step: number }) {
  return (
    <p className="rl-mark">
      <span className="rl-mark-n" aria-hidden="true">{two(step)}</span>
      <span className="rl-mark-label">Build log<span className="rl-visually-hidden">, part {step} of {STEPS.length}</span></span>
      <span className="rl-mark-ticks" aria-hidden="true">
        {STEPS.map((c, n) => <span key={c.key} className={n < step ? "is-done" : ""} />)}
      </span>
    </p>
  );
}

function BrowseExhibitPanel({ section, selected, chooseItem }: {
  section: BrowseSection;
  selected: number;
  chooseItem: (section: BrowseSection, index: number) => void;
}) {
  const item = EXHIBIT_ITEMS[section][selected];
  const title = EXHIBIT_PAGES[section].title;
  return (
    <>
      {/* each exhibit keeps its first arrangement (EXHIBIT_LAYOUTS); the card offers the one choice that changes what is read */}
      <div className="rl-browse-controls">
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
          {item.href && <a href={item.href} className="rl-link">Read more</a>}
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
  const jumpToStage = useRef<((stage: number) => boolean) | null>(null);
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
  const [inspectorOn, setInspectorOn] = useState(false); // mounted, open or not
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
    // research, speaking and presentations left the garage for the Research Portfolio: old links go there
    const moved = EXHIBIT_PAGE_IDS.find((page) => hash === `#${page}` && !ANCHOR_STAGES.has(hash));
    if (moved) window.location.replace(moved === "research" ? "/research-portfolio/research" : "/research-portfolio/teaching");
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

    // the words come first: the 3D code is asked for once the page itself has loaded and drawn
    const pageReady = new Promise<void>((resolve) => {
      const drawn = () => requestAnimationFrame(() => setTimeout(resolve, 0));
      if (document.readyState === "complete") drawn();
      else window.addEventListener("load", drawn, { once: true });
    });
    pageReady
      .then(() => import("./scene"))
      .then(({ createLabScene }) => {
        if (disposed) return;
        sceneRef.current = createLabScene(canvas, {
          monoFont: getComputedStyle(document.body).fontFamily, reducedMotion, bubble: bubbleRef.current,
          projects: { stage: PROJECT_STAGE, elements: projectTargets.current },
          exhibits: { stages: EXHIBIT_STAGES, target: exhibitTarget, items: exhibitItems.current, overlay: exhibitOverlay },
          onDuckReady: () => {
            if (disposed) return;
            setInspectorOn(true);
            if (anchor) settleLandingAnchor();
            setDuckReady(true);
          },
          room: {
            papers: PAPERS.map((p) => ({ journal: p.journal, title: p.title, status: p.status, authors: p.authors.join(", ").replace(", et al.", " et al.") })),
            badges: AWARDS,
            screen: { video: TV_VIDEO.src, poster: TV_VIDEO.poster },
            projects: PROJECT_COLLECTIONS[collectionRef.current].items,
            photos: ROOM_PHOTOS.map((id) => `/images/lab-gallery/${id}.webp`),
            logos: ORGS.map((o) => `/images/logos-wall/${o.file}.webp`),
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
    // each section is a stop: it takes a deliberate push to move on, and the page glides there (sectionLock.ts)
    const root = canvas.parentElement!;
    const way = () => root.querySelector<HTMLElement>(".rl-way");
    let arrivedTimer = 0;
    const lock = lockSections({
      stages: () => stageEls.current.slice(0, CARDS.length + 2),
      free: () => false, // every card is one stop: the build on the first plays by itself
      paused: () => root.matches(".rl--flat, .rl--inspect, .rl--duck, .rl--opening-exhibit"),
      reducedMotion,
      push: (amount, dir) => {
        root.style.setProperty("--rl-push", amount.toFixed(3));
        root.dataset.push = dir > 0 ? "down" : dir < 0 ? "up" : "";
      },
      arrived: () => {
        const el = way();
        if (!el) return;
        el.classList.remove("is-arrived");
        void el.offsetWidth; // restart the animation
        el.classList.add("is-arrived");
        window.clearTimeout(arrivedTimer);
        arrivedTimer = window.setTimeout(() => el.classList.remove("is-arrived"), 900);
      },
    });
    // a stage with an address of its own (#projects, #research…) is remembered in the history; the others are only travelled to
    const goToStage = (destination: number, fragment?: string, remember = true) => {
      const step = stageEls.current[destination];
      if (!step) return false;
      lock.stop();

      leaveLandingAnchor();
      cancelAnimationFrame(landingFrame);
      if (fragment !== undefined && remember && location.hash !== fragment) {
        window.history.pushState(null, "", fragment || location.pathname + location.search);
      }
      const moving = sceneRef.current?.travelToStage(destination, () => setMovingSection(false));
      setMovingSection(moving ?? false);
      setDuckView(false);
      window.scrollTo({ top: Math.ceil(window.scrollY + step.getBoundingClientRect().top), behavior: "instant" });
      onScroll();
      return true;
    };
    const goToSection = (fragment: string, remember = true) => {
      const destination = fragment === "" ? 0 : ANCHOR_STAGES.get(fragment);
      return destination === undefined ? false : goToStage(destination, fragment, remember);
    };
    jumpToSection.current = goToSection;
    jumpToStage.current = (stage) => goToStage(stage, STAGE_ANCHORS.get(stage));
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
      jumpToStage.current = null;
      window.removeEventListener("load", settleLandingAnchor);
      window.removeEventListener("wheel", leaveLandingAnchor);
      window.removeEventListener("pointerdown", leaveLandingAnchor);
      window.removeEventListener("keydown", leaveLandingAnchor);
      document.body.classList.remove("rl-body");
      lock.dispose();
      window.clearTimeout(arrivedTimer);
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

      {/* the site's pill header, here with only the two views and Contact */}
      <Header views="garage" interceptNavigation={interceptNavigation} />

      <nav className={`rl-way ${active >= 1 ? "is-on" : ""}`} aria-label="Stops in the garage">
        <span className="rl-way-now" aria-hidden="true">{(WAY.find((w) => active >= w.first && active < w.first + w.cards) ?? WAY[WAY.length - 1]).label}</span>
        <span className="rl-way-segs">
        {WAY.map((w) => {
          const done = active >= w.first + w.cards, now = !done && active >= w.first;
          return (
            <button
              key={w.label}
              type="button"
              className={`rl-way-seg ${done ? "is-done" : now ? "is-now" : ""}`}
              style={{ flexGrow: w.cards }}
              data-label={w.label}
              aria-label={w.label}
              aria-current={now ? "step" : undefined}
              tabIndex={active >= 1 && !inspect ? 0 : -1}
              onClick={() => jumpToStage.current?.(w.first)}
            >
              {now && <span style={{ width: `${((active - w.first + 1) / w.cards) * 100}%` }} />}
            </button>
          );
        })}
        </span>
        <span className="rl-way-push" aria-hidden="true" />
      </nav>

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
            <div className="rl-hero-who">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="rl-face" src="/images/headshot-132.webp" alt="" width={44} height={44} />
              <div>
                <h1 className="rl-name">Issam Alzouby</h1>
                PhD student, UNC Charlotte
              </div>
            </div>
            <p className="rl-bio">{BIO}</p>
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
                  <li><a href={TV_VIDEO.youtube} className="rl-link" target="_blank" rel="noreferrer">Watch the video</a></li>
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
                      {shelfProjects.map(({ key, title }) => <li key={key}>{title}</li>)}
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
                      </div>
                    )}
                  </div>
                  <a href="/research-portfolio/projects" className="rl-project-all">All projects</a>
                </>
              )}
              {g.key === "Affiliations" && (
                <ul className="rl-stop-list rl-stop-list--tight rl-stop-list--pairs">
                  {ORGS.map((o) => <li key={o.file}>{o.name}</li>)}
                </ul>
              )}
              {g.exhibit && g.exhibit !== "presentations" && (
                <BrowseExhibitPanel section={g.exhibit} selected={browse[g.exhibit].item} chooseItem={chooseExhibitItem} />
              )}
              {g.exhibit && (
                <Link href={`/${g.exhibit}`} className="rl-link rl-exhibit-link" onNavigate={(event) => onExhibitNavigate(`/${g.exhibit}`, event)}>
                  {g.exhibit === "presentations" ? "Open presentations" : `View all ${g.title.toLowerCase()}`}
                </Link>
              )}
              {g.key === "End" && (
                <ul className="rl-stop-links">
                  <li><a href="/research-portfolio" className="rl-link">Research Portfolio</a></li>
                  <li><a href="/research-portfolio/research" className="rl-link">Papers</a></li>
                  <li><a href="/research-portfolio/teaching" className="rl-link">Talks</a></li>
                  {[["Projects", "#projects"], ["Contact", "/contact"]].map(([label, href]) => (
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
          {/* one way in: the three robots are named inside, where each says what it is. It reopens on the robot last looked at */}
          <button type="button" ref={inspectBtn} className="rl-chip" onClick={() => setInspect(true)}>
            Look inside the robots
          </button>
          <span className="rl-tools-hint">Drag to rotate</span>
        </div>
      )}
      {webgl && (inspect || inspectorOn) && <RobotInspector key={inspectTour} open={inspect} scene={sceneRef} initial={inspectTour} initialBuild={inspectBuild} onClose={() => setInspect(false)} />}
    </div>
  );
}
