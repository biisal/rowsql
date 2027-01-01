import { ArchitectureBoard } from "@/components/ArchitectureBoard";
import { CommunitySection } from "@/components/CommunitySection";
import { FaqSection } from "@/components/FaqSection";
import { FeatureStories } from "@/components/FeatureStories";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { InstallSection } from "@/components/InstallSection";
import { LightFloodScene } from "@/components/LightFloodScene";
import { Navbar } from "@/components/Navbar";
import { ThemeComparison } from "@/components/ThemeComparison";
import { WorkspaceShowcase } from "@/components/WorkspaceShowcase";
import { useEnterObserver } from "@/hooks/useEnterObserver";
import { useSmoothStage } from "@/hooks/useSmoothStage";

export function App() {
  useSmoothStage();
  useEnterObserver();

  return (
    <>
      <Navbar />
      <main id="top">
        <Hero />
        <ArchitectureBoard />
        <FeatureStories />
        <ThemeComparison />
        <InstallSection />
        <WorkspaceShowcase />
        <FaqSection />
        <CommunitySection />
        <LightFloodScene />
      </main>
      <Footer />
    </>
  );
}
