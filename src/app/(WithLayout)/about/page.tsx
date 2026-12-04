import Banner from "@/components/Pages/About/Banner";
import Counter from "@/components/Pages/About/Counter";
import Featured from "@/components/Pages/About/Featured/Featured";
import NextProject from "@/components/Pages/About/NextProject";
import Testimonials from "@/components/Pages/About/Testimonials";
import WhatDo from "@/components/Pages/About/WhatDo";
import Footer from "@/components/Shared/Footer/Footer";
import Gallery from "@/components/Pages/About/Gallery";
import FeaturedResearch from "@/components/Pages/About/Research/FeaturedResearch";
import ResearchDeployed from "@/components/Pages/About/ResearchDeployed/ResearchDeployed";

export const metadata = {
  title: "Issam Alzouby | AI Engineer & Medical AI Researcher",
  description:
    "Issam Alzouby is an AI engineer focused on medical AI, motion modeling, and real-time digital twins. Explore his research, publications, and portfolio.",
  keywords: [
    "Issam Alzouby",
    "AI Engineer",
    "Medical AI",
    "Digital Twin",
    "Healthcare AI",
    "AI Research",
    "FastAPI Developer",
    "React Developer",
    "Organ Donation AI",
  ],
  openGraph: {
    title: "Issam Alzouby | AI Engineer & Medical AI Researcher",
    description:
      "Discover AI research and medical innovation by Issam Alzouby. Real-time digital twins, organ donation prediction, and more.",
    url: "https://issamalzouby.com/about",
    type: "website",
    images: [
      {
        url: "https://issamalzouby.com/p13.jpg",
        width: 1200,
        height: 630,
        alt: "Issam Alzouby AI Researcher",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Issam Alzouby | AI Engineer & Medical AI Researcher",
    description:
      "Explore Issam’s portfolio, publications, and medical AI work across Stanford, Duke, UNC and beyond.",
    creator: "@issamalzouby",
    images: ["https://issamalzouby.com/p13.jpg"],
  },
};



const About = () => {
  return (
    <main>
      <section className="banner-section-fullheight br-bottom-n3">
        <div className="banner-tint-overlay"></div>
        <div className="container h-100">
          <div className="banner-content-wrapper h-100 d-flex flex-column justify-content-center">
            <Banner />
          </div>
        </div>
      </section>
      <section className="pt-0 pb-0 mt-0 br-bottom-n3">
        <Gallery />
        <FeaturedResearch />
        <ResearchDeployed />
        <Featured />

      </section>
      {/* <WhatDo /> */}
      <NextProject />
      <Footer />
    </main>
  );
};



export default About;
