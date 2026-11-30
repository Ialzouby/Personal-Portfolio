import type { Metadata } from "next";
import LabExperience from "@/components/Lab/LabExperience";

// Keep the garage preview out of search results and site navigation.
export const metadata: Metadata = {
  title: "Issam Alzouby — new home page (test build)",
  robots: { index: false, follow: false },
};

export default function LabPage() {
  return <LabExperience />;
}
