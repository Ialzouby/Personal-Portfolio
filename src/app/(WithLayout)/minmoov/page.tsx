import MinMoovGuide from "@/components/Pages/MinMoov/MinMoovGuide";
import Footer from "@/components/Shared/Footer/Footer";

export const metadata = {
  title: "min-E: an unofficial MinMoov build plan | Issam Alzouby",
  description:
    "A build plan for MinMoov, the 64% InMoov humanoid: measured sizes, servos that fit the printed pockets, board layout, cable lengths, a price list and the files to print.",
  openGraph: {
    title: "min-E: an unofficial MinMoov build plan",
    description:
      "Sizes, servo fit, board layout, cable lengths, prices and print files for a 64% InMoov, built on Gael Langevin's MinMoov files.",
    url: "https://issamalzouby.com/minmoov",
    type: "article",
  },
};

export default function MinMoovPage() {
  return (
    <div>
      <MinMoovGuide />
      <Footer />
    </div>
  );
}
