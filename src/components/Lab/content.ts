/* The portfolio's content for the /lab pages, in one place so every layout draws on the same
   facts. Papers, authors and summaries are the ones on the site's research page; affiliations
   are the footer's; hackathon results are the site's awards. */
export type Award = { place: string; event: string; year?: string; note?: string };

/* The introduction, as chosen for the hero. */
export const BIO = "I\u2019m a PhD student at UNC Charlotte. I build robots, research AI for human motion and for medicine, and enter a lot of hackathons.";

export const NAV = [
  ["Portfolio", "/portfolio"],
  ["Research", "/research"],
  ["Presentations", "/presentations"],
  ["Speaking", "/speaking"],
  ["Resume", "/resume"],
];

/* Same four papers, authors and summaries as the site's research page. */
export const PAPERS = [
  {
    title: "Is Artificial Intelligence Saving Lives? A Meta-Analysis of Real-World Clinical Impact",
    journal: "Nature Communications",
    status: "In revision",
    authors: ["Chouffani El Fassi, S.", "Ngan, Z.", "Alzouby, I.", "et al."],
    summary: "A meta-analysis of the real-world clinical impact of AI interventions across healthcare settings.",
  },
  {
    title: "Gaps and Opportunities in the Medical AI Market",
    journal: "Nature Medicine",
    status: "Under review",
    authors: ["Alzouby, I.", "Chouffani El Fassi, S.", "Shahrour, L.", "et al."],
    summary: "An analysis of the current gaps and future opportunities in the medical AI industry.",
  },
  {
    title: "Computer Algorithms to Optimize Organ Donation After Circulatory Death (DCD)",
    journal: "Nature Medicine",
    status: "Under review",
    authors: ["Chouffani El Fassi, S.", "Alzouby, I.", "Yüksel, I.", "Khan, T.", "et al."],
    summary: "Algorithms designed to improve organ donation outcomes after circulatory death.",
  },
  {
    title: "AI Tool to Time ECMO for SVC Syndrome Relief",
    journal: "Nature Medicine",
    status: "Under review",
    authors: ["Chouffani El Fassi, S.", "Khoury, L.", "Alzouby, I.", "Haithcock, B."],
    summary: "An AI tool for timing ECMO in nonseminomatous germ cell tumor resection cases.",
  },
];
export const ME = "Alzouby, I.";

export const AWARDS: Award[] = [
  { place: "1st", event: "NASA Space Apps Challenge", year: "2025", note: "Global Nominee" },
  { place: "1st", event: "HackNC at UNC Chapel Hill", year: "2024" },
  { place: "1st", event: "Truist Immersive FinTech Experience", year: "2024" },
  { place: "1st", event: "NASA Hackathon: Solar/Moon Data Sonification", year: "2023" },
  { place: "1st", event: "NC State Competitive Programming Hackathon" },
  { place: "2nd", event: "NC State Hackathon: Unity Vision iOS App" },
];

/* The affiliations shown in the site footer, with the same logo files (/images/<file>.png).
   `h` is the drawn height in px, tuned per logo so the marks look the same size. */
export const ORGS = [
  { file: "uncc", name: "UNC Charlotte", h: 78 },
  { file: "stanford-hai", name: "Stanford HAI", h: 34 },
  { file: "duke", name: "Duke Heart Center", h: 34 },
  { file: "unc-som", name: "UNC School of Medicine", h: 32 },
  { file: "charlotte", name: "Charlotte AI4Health Center", h: 74 },
  { file: "stanford", name: "Stanford University", h: 72 },
  { file: "dc", name: "Data Connectors", h: 46 },
  { file: "irepair", name: "iRepair", h: 78 },
];

/* Eight of the gallery's photos for the wall, as web-sized copies in /public/images/lab-gallery
   (the originals in /public/images/gallery run to tens of megabytes each). */
export const ROOM_PHOTOS = ["g1", "g13", "project8", "g19", "g14", "g17", "p13", "g18"];

/* Every display along the wall that the camera can frame. */
export const GARAGE_STOPS = [
  "Work", "Tool", "Research", "Speaking", "Talks", "Affiliations", "Hackathons", "Photos", "End",
] as const;
export type GarageStopId = (typeof GARAGE_STOPS)[number];
/* The stops the Garage Lab tour visits: the builds. Research, speaking, presentations and
   affiliations are the Research Portfolio's; their displays stay on the wall as part of the room.
   Put an id back in this list to put its stop back in the tour. */
export const GARAGE_STOP_ORDER: readonly GarageStopId[] = ["Work", "Tool", "Hackathons", "Photos", "End"];

export const EXHIBIT_PAGES = {
  research: { title: "Research", screenTitle: "Research & Publications", linkLabel: "Open research on the display" },
  presentations: { title: "Presentations", screenTitle: "Machine Learning & AI Presentations", linkLabel: "Open presentations on the smart board" },
  speaking: { title: "Speaking", screenTitle: "Public Speaking & Education", linkLabel: "Open speaking on the projection screen" },
} as const;

export type ExhibitPage = keyof typeof EXHIBIT_PAGES;
export const EXHIBIT_PAGE_IDS = Object.keys(EXHIBIT_PAGES) as ExhibitPage[];

export function exhibitPreview(page: ExhibitPage, size: "wide" | "tall") {
  return `/images/lab-work/${page}-${size}.webp`;
}
