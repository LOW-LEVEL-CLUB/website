import Link from "next/link";
import { Page } from "@/components/Page";
import { writeups } from "@/content/writeups";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/writeups/", "Write-ups", "How Low Level Club solved some of the challenges at idktheCTF 2026, where we finished 5th of 610 teams.");

const sentence = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function Writeups() {
  return (
    <Page>
      <h1 className="text-5xl leading-none font-bold sm:text-7xl">Write-ups</h1>
      <p className="mt-5 max-w-2xl text-lg sm:text-xl">
        How we solved some of the challenges at idktheCTF 2026, where we finished 5th of 610 teams.{" "}
        <span className="text-ice/70">
          Arnav Garg&rsquo;s write-ups are also on <a href="https://arnavgarg.in/blog/idkthectf" className="link">arnavgarg.in</a>.
        </span>
      </p>
      <ul className="mt-14 sm:mt-20">
        {writeups.map(({ slug, title, category, author, excerpt }) => (
          <li key={slug} className="border-t border-ice/15 last:border-b">
            <Link href={`/writeups/${slug}/`} className="group block py-6">
              <span className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <span className="text-2xl font-semibold sm:text-3xl">
                  <span className="link group-hover:decoration-current">{title}</span>
                </span>
                <span className="text-ice/70">{category}, by {author.name}</span>
              </span>
              <span className="mt-2 block text-lg text-ice/70">{sentence(excerpt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}
