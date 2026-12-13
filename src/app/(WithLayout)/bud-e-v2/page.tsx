import { COUNTS, FLAT } from "@/components/Lab/budEv2";
import BudEv2Guide from "@/components/Pages/BudEv2/BudEv2Guide";
import Footer from "@/components/Shared/Footer/Footer";

export const metadata = {
  title: "BUD-E v2 assembly guide | Issam Alzouby",
  description:
    `How BUD-E v2 goes together from its print kit: ${COUNTS.printed} printed parts, ${COUNTS.actuators} RobStride actuators and every insert, screw and dowel, in ${FLAT.length} steps with a 3D walk-through.`,
  openGraph: {
    title: "BUD-E v2 assembly guide",
    description: `The print list, the hardware list and ${FLAT.length} assembly steps for BUD-E v2, an upper body on printed display legs.`,
    url: "https://issamalzouby.com/bud-e-v2",
    type: "article",
  },
};

export default function BudEv2Page() {
  return (
    <div>
      <BudEv2Guide />
      <Footer />
    </div>
  );
}
