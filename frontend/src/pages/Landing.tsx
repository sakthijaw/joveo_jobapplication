import { useRef } from "react";
import { Hero, Guesswork, ProductBento, HowStory, SampleBrief, UseCasesSection, TrustSection, FAQ, FinalCTA } from "@/components/landing/Marketing";
import { useLenis } from "@/hooks/useLenis";
import { useLandingMotion } from "@/hooks/useLandingMotion";
export default function Landing(){
  const ref = useRef<HTMLElement>(null);
  useLenis();
  useLandingMotion(ref);
  return <main id="main-content" ref={ref}><Hero/><Guesswork/><ProductBento/><HowStory/><SampleBrief/><UseCasesSection/><TrustSection/><FAQ/><FinalCTA/></main>;
}
