import { Hero, Guesswork, ProductBento, HowStory, SampleBrief, UseCasesSection, TrustSection, FAQ, FinalCTA } from "@/components/landing/Marketing";
import { useLenis } from "@/hooks/useLenis";
export default function Landing(){useLenis();return <main id="main-content"><Hero/><Guesswork/><ProductBento/><HowStory/><SampleBrief/><UseCasesSection/><TrustSection/><FAQ/><FinalCTA/></main>;}
