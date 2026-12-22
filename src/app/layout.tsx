import type { Metadata, Viewport } from "next";
import { Jost } from "next/font/google";
import "./globals.css";
import "@/../public/scss/style.scss";
import Bootstrap from "@/components/Bootstrap/Bootstrap";
import Provider from "@/components/DarkMode/Provider/Provider";

const jost = Jost({ subsets: ["latin"] });

const SITE = "https://issamalzouby.com";
const TITLE = "Issam Alzouby | AI Researcher & Robotics, UNC Charlotte";
const DESCRIPTION =
  "Issam Alzouby is a PhD student at UNC Charlotte researching AI for human motion, humanoid robots and medicine. Explore his robots and projects in a 3D garage.";

/* Every page inherits this and may set its own title and description. The canonical address
   resolves to each page's own path on the main domain. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  authors: [{ name: "Issam Alzouby", url: SITE }],
  alternates: { canonical: "./" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "./",
    siteName: "Issam Alzouby",
    type: "website",
    locale: "en_US",
    images: [{ url: "/images/og-garage.jpg", width: 1200, height: 630, alt: "Issam Alzouby's 3D garage with a humanoid robot on a stand" }],
  },
  twitter: { card: "summary_large_image", creator: "@ialzouby", images: ["/images/og-garage.jpg"] },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "256x256" },
      { url: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning={true}>
      <body className={jost.className}>
        <Provider>
          <Bootstrap>
            <div>{children}</div>
          </Bootstrap>
        </Provider>
      </body>
    </html>
  );
}
