import { featureds } from "../../../public/data/ProjectData";

export type ProjectModel = "head" | "humanoid" | "race-drone" | "waterproof-drone" | "computer" | "servers" | "vintage";

export type ShelfProject = {
  key: string;
  title: string;
  category: string;
  description: string;
  href: string;
  screen: string;
  model: ProjectModel;
  tags: string[];
};

const displays: Partial<Record<number, { title: string; summary?: string; model?: ProjectModel; screen?: string }>> = {
  26: { title: "Raptor RAG", summary: "A retrieval system for NASA’s space biology datasets. It won first place and earned a global nomination at the 2025 NASA Space Apps Challenge.", screen: "/images/lab-work/raptor-rag.webp" },
  21: { title: "MMM-272 Motion", summary: "A text-to-motion model that generates character animation using 272 values per frame, including joint rotations.", screen: "/images/lab-work/mmm272.jpg" },
  22: { title: "Humanoid Robot", model: "humanoid" },
  23: { title: "Expressive Head V2", summary: "A 3D-printed robotic head with 17 degrees of freedom for facial expressions, driven by servos and ROS.", model: "head" },
  25: { title: "FPV Race Drone", summary: "A 5-inch racing quadcopter with a low-latency digital video feed and custom Betaflight tuning.", model: "race-drone" },
  24: { title: "Waterproof FPV", summary: "An FPV prototype with coated electronics built to test signal and flight performance around water.", model: "waterproof-drone" },
  1: { title: "Solar & Moon Audio" },
  7: { title: "Truist FinTech" },
  2: { title: "NC State Coding" },
  10: { title: "HackNC 2024", summary: "A web project that won first place at the 2024 HackNC event at UNC Chapel Hill." },
  8: { title: "Organ Donation AI" },
  6: { title: "Wav2Lip on iOS" },
  4: { title: "GitScan" },
  5: { title: "VitalHealth" },
  11: { title: "GPU Lab Cluster", model: "servers" },
  16: { title: "Vintage Apple", model: "vintage" },
  15: { title: "Hospital Map" },
};

const projects: ShelfProject[] = featureds.map((project) => {
  const { id, category, description, intro, img, tag1, tag2, tag3 } = project;
  const display = id === 3 ? { title: category === "AI/ML" ? "Chest X-ray AI" : "Unity Vision" } : displays[id];
  const duplicatedId = featureds.some((other) => other !== project && other.id === id);
  return {
    key: `${id}-${category}`,
    title: display?.title ?? project.title,
    category,
    description: display?.summary ?? description ?? intro,
    href: `/portfolio_details/${id}${duplicatedId ? `?category=${encodeURIComponent(category)}` : ""}`,
    screen: display?.screen ?? img.src,
    model: display?.model ?? "computer",
    tags: [tag1, tag2, tag3].filter(Boolean),
  };
});

export const PROJECT_COLLECTIONS = [
  { label: "Featured projects", items: [23, 25, 24, 26, 21, 10].map((id) => projects.find((project) => project.key.startsWith(`${id}-`))!) },
  ...["Robotics", "AI/ML", "Hackathons", "Personal Explorations"].map((label) => ({
    label,
    items: projects.filter((project) => project.category === label),
  })),
];
