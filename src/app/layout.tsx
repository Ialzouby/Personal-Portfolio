"use client";
import { Jost } from "next/font/google";
import "./globals.css";
import "@/../public/scss/style.scss";
import Bootstrap from "@/components/Bootstrap/Bootstrap";
import Provider from "@/components/DarkMode/Provider/Provider";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import Loading from "./loading";
// import ColorSwitcher from "@/components/Shared/ColorPalettes/ColorSwitcher";

const jost = Jost({ subsets: ["latin"] });

const SITE = "https://issamalzouby.com";
const TITLE = "Issam Alzouby | AI Researcher, Humanoid Robotics & Motion Generation | UNC Charlotte";
const DESCRIPTION =
  "Issam Alzouby is a PhD student at UNC Charlotte researching AI for human motion generation, humanoid robotics and medical AI. See his robots, projects and research in a 3D garage.";
const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Issam Alzouby",
  alternateName: ["Issam AlZouby", "Issam Al Zouby"],
  url: SITE,
  image: `${SITE}/headshot.png`,
  jobTitle: "PhD Student and AI Researcher",
  affiliation: { "@type": "CollegeOrUniversity", name: "University of North Carolina at Charlotte" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "University of North Carolina at Charlotte" },
  knowsAbout: ["Human motion generation", "Humanoid robotics", "Generative AI", "Medical AI", "Digital twins"],
  sameAs: [
    "https://scholar.google.com/citations?user=G51wdWQAAAAJ",
    "https://github.com/ialzouby",
    "https://linkedin.com/in/Alzouby",
    "https://x.com/ialzouby",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const path = usePathname();
  const url = SITE + (path === "/" ? "" : path);
  return (
    <html lang="en" suppressHydrationWarning={true}>
<head>
  <title>{TITLE}</title>
  <meta name="description" content={DESCRIPTION} />
  {/* one address per page, on the main domain (the site also answers on www and the Railway address) */}
  <link rel="canonical" href={url} />
  {/* Open Graph Meta (for LinkedIn, Facebook, etc.) */}
  <meta property="og:title" content={TITLE} />
  <meta property="og:description" content={DESCRIPTION} />
  <meta property="og:image" content={`${SITE}/images/og-garage.jpg`} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:url" content={url} />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Issam Alzouby" />
  {/* Twitter Card Meta */}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:creator" content="@ialzouby" />
  <meta name="twitter:title" content={TITLE} />
  <meta name="twitter:description" content={DESCRIPTION} />
  <meta name="twitter:image" content={`${SITE}/images/og-garage.jpg`} />
  {/* Favicon - Explicit declarations required by Google (mandatory) */}
  <link rel="icon" href="/favicon.ico" sizes="256x256" />
  <link rel="icon" href="/favicon-192x192.png" sizes="192x192" type="image/png" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  {/* who the site is about, for search engines */}
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />
</head>

      <body className={jost.className}   cz-shortcut-listen="true">
        <Provider>
          <Bootstrap>
            <Suspense fallback={<Loading />}>
              <div>{children}</div>
            </Suspense>
          </Bootstrap>
        </Provider>
      </body>
    </html>
  );
}
