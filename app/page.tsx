import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { Results } from "@/components/Results";
import { site } from "@/data/site";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/", site.name, `${site.tagline}.`);

export default function Home() {
  return (
    <>
      <Hero />
      <main>
        <Results />
      </main>
      <Footer home />
    </>
  );
}
