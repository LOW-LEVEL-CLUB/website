import Link from "next/link";
import { site } from "@/data/site";
import { Footer } from "./Footer";

/** Every page except the home page: a small header, the content, the footer. */
export function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-2 px-6 pt-6">
        <Link href="/" className="flex items-center gap-3 py-2 text-lg font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimise */}
          <img src="/logo.svg" alt="" width={34} height={36} />
          {site.name}
        </Link>
        <nav aria-label="Pages" className="flex gap-x-6 text-ice/70">
          <Link href="/#results" className="link py-2">Results</Link>
          <Link href="/writeups/" className="link py-2">Write-ups</Link>
          <Link href="/team/" className="link py-2">Team</Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl grow px-6 py-16 sm:py-24">{children}</main>
      <Footer />
    </div>
  );
}
