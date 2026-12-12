import {
  HeroAndLatticeStory,
  InControlAndPreviewSection,
  NeverGuessesSection,
  ProblemSection,
  SecurityBuiltWithAndCtaSection,
} from "@/components/landing/LandingSections";
import { Footer } from "@/components/layout/Footer";
import { PillNavbar } from "@/components/layout/PillNavbar";
import { useLenis } from "@/hooks/useLenis";

export default function Landing() {
  useLenis(true);

  return (
    <div className="min-h-screen bg-bg">
      <PillNavbar variant="public" />
      <main>
        <HeroAndLatticeStory />
        <ProblemSection />
        <NeverGuessesSection />
        <InControlAndPreviewSection />
        <SecurityBuiltWithAndCtaSection />
      </main>
      <Footer />
    </div>
  );
}
