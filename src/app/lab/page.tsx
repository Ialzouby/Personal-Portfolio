import type { Metadata } from "next";
import LabExperience from "@/components/Lab/LabExperience";

// Test page: reachable only by typing /lab, kept out of search and out of the site nav.
export const metadata: Metadata = {
  title: "Issam Alzouby — new home page (test build)",
  robots: { index: false, follow: false },
};

export default function LabPage() {
  return <LabExperience />;
}
