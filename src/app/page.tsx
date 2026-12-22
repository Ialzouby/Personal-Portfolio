import LabExperience from "@/components/Lab/LabExperience";

const SITE = "https://issamalzouby.com";
const COLLEGE = { "@type": "CollegeOrUniversity", name: "University of North Carolina at Charlotte", url: "https://www.charlotte.edu" };
/* who the site is about, for search engines. The Research Portfolio's pages point to the same #person */
const GRAPH = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE}/#website`, url: SITE, name: "Issam Alzouby", inLanguage: "en", publisher: { "@id": `${SITE}/#person` } },
    {
      "@type": "Person",
      "@id": `${SITE}/#person`,
      name: "Issam Alzouby",
      alternateName: ["Issam AlZouby", "Issam Al Zouby"],
      url: SITE,
      image: `${SITE}/headshot.png`,
      jobTitle: "PhD Student and AI Researcher",
      affiliation: COLLEGE,
      alumniOf: COLLEGE,
      knowsAbout: ["Human motion generation", "Humanoid robotics", "Generative AI", "Medical AI", "Digital twins"],
      sameAs: [
        "https://scholar.google.com/citations?user=G51wdWQAAAAJ",
        "https://github.com/ialzouby",
        "https://www.linkedin.com/in/alzouby/",
        "https://x.com/ialzouby",
      ],
    },
  ],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(GRAPH) }} />
      <LabExperience />
    </>
  );
}
