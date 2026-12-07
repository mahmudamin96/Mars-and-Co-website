import { HomeIntro, HomeOutro, Statement, WorkSpineSection } from "@/components/sections/HomeScene";

// The home page is only the immersive experience (Active Theory-style).
// About, stats, testimonials, industries etc. live on the About, Services and Work pages.
export default function Home() {
  return (
    <>
      <HomeIntro />
      <Statement />
      <WorkSpineSection />
      <HomeOutro />
    </>
  );
}
