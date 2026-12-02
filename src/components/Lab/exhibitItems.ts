import { PAPERS } from "./content";

export type BrowseSection = "research" | "speaking";

export type ExhibitItem = {
  label: string;
  title: string;
  category: string;
  description: string;
  photo?: string;
  href?: string;
};

export const EXHIBIT_LAYOUTS = {
  research: ["Framed paper wall", "Lit archive table"],
  speaking: ["Hologram stage", "Projection screen", "Conference posters"],
};

export const EXHIBIT_ITEMS: Record<BrowseSection, ExhibitItem[]> = {
  research: PAPERS.map((paper, index) => ({
    label: ["AI & clinical outcomes", "Medical AI market", "DCD organ donation", "ECMO timing"][index],
    title: paper.title,
    category: paper.journal + " · " + paper.status,
    description: paper.summary,
    href: `/products_details/${index + 1}`,
  })),
  speaking: [
    {
      label: "AI @ Work",
      title: "AI @ Work",
      category: "Panel · UNC School of Medicine",
      description: "A panel on medical AI during a FALD-sponsored professional development session.",
      photo: "/images/lab-work/speaking-ai-at-work.webp",
    },
    {
      label: "HabibiTech 2025",
      title: "HabibiTech 2025",
      category: "Panel · New York City",
      description: "A conference panel on artificial intelligence in medicine.",
      photo: "/images/lab-work/speaking-habibitech.webp",
    },
    {
      label: "ECTSS 2025",
      title: "ECTSS 2025",
      category: "Oral presentation · Cardiac surgery",
      description: "An oral presentation on cardiac surgery research at the 2025 ECTSS meeting.",
      photo: "/images/lab-work/speaking-ectss.webp",
    },
    {
      label: "UNC poster session",
      title: "ESS-AI Tool Poster Presentation",
      category: "Poster · UNC School of Medicine",
      description: "A poster presentation introducing the ESS-AI research tool.",
      photo: "/images/lab-work/speaking-ess-ai.webp",
    },
  ],
};
