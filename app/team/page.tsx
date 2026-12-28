import { Binary } from "@/components/Binary";
import { Page } from "@/components/Page";
import { team } from "@/data/team";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta("/team/", "Team", "The people who play CTFs as Low Level Club, BITS Pilani, Pilani Campus.");

export default function Team() {
  return (
    <Page>
      <h1 className="text-5xl leading-none font-bold sm:text-7xl">Team</h1>
      <p className="mt-5 text-lg sm:text-xl">
        {team.length === 7 ? "Seven heads, seven players." : "The players behind the heads."}{" "}
        <span className="text-ice/70">Under each handle is the same handle in binary.</span>
      </p>
      <ul className="mt-14 sm:mt-20">
        {team.map(({ handle, ctftime, name, plays }) => (
          <li key={handle} className="border-t border-ice/15 last:border-b">
            <a href={`https://ctftime.org/user/${ctftime}`} className="group block py-6">
              <span className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <span className="text-3xl font-semibold wrap-anywhere sm:text-4xl">
                  <span className="link group-hover:decoration-current">{handle}</span>
                </span>
                {(name || plays) && <span className="text-ice/70">{[name, plays].filter(Boolean).join(", ")}</span>}
              </span>
              <Binary text={handle} className="mt-3 text-xs transition-colors group-hover:text-ice sm:text-sm" />
            </a>
          </li>
        ))}
      </ul>
    </Page>
  );
}
