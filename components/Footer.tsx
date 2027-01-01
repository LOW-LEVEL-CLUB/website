import Link from "next/link";
import { site } from "@/data/site";
import { ReplayIntro } from "./ReplayIntro";

export function Footer({ home = false }: { home?: boolean }) {
  return (
    <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-8 gap-y-6 px-6 pt-8 pb-16">
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimise */}
      <img src="/logo.svg" alt="" width={52} height={56} />
      <p className="mr-auto leading-snug">
        {site.name}
        <br />
        <span className="text-ice/70">BITS Pilani, Pilani Campus</span>
      </p>
      <nav aria-label="Links" className="flex flex-wrap gap-x-6 gap-y-2 text-ice/70">
        <Link href="/writeups/" className="link py-2">Write-ups</Link>
        <Link href="/team/" className="link py-2">Team</Link>
        {site.links.map(({ label, href }) => (
          <a key={href} href={href} className="link py-2">{label}</a>
        ))}
        {site.email && <a href={`mailto:${site.email}`} className="link py-2">Email</a>}
        {/* the privacy policy is deliberately not linked from the home page */}
        {home ? <ReplayIntro /> : <Link href="/privacy/" className="link py-2">Privacy</Link>}
      </nav>
    </footer>
  );
}
