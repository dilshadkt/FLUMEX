import { useScrollToHash } from './hooks';
import { CoursesShowcase } from './sections/CoursesShowcase';
import { FooterScene } from './sections/FooterScene';
import { HeroSection } from './sections/HeroSection';
import { PhilosophySection } from './sections/PhilosophySection';
import { PillarsSection } from './sections/PillarsSection';
import { StatementSection } from './sections/StatementSection';
import { StepsSection } from './sections/StepsSection';
import { TestimonialsSection } from './sections/TestimonialsSection';
import { TopicsMarquee } from './sections/TopicsMarquee';

export function LandingPage() {
  useScrollToHash();
  return (
    <>
      <title>Flumex · Courses and live workshops</title>
      <main id="main">
        <HeroSection />
        <TopicsMarquee />
        <StatementSection />
        <PillarsSection />
        <CoursesShowcase />
        <TestimonialsSection />
        <StepsSection />
        <PhilosophySection />
      </main>
      <FooterScene />
    </>
  );
}
