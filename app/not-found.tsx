import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Page";
import { site } from "@/data/site";

export const metadata: Metadata = { title: `Page not found | ${site.name}` };

export default function NotFound() {
  return (
    <Page>
      <h1 className="text-[clamp(6rem,24vw,14rem)] leading-[0.8] font-bold">404</h1>
      <p aria-hidden className="mt-8 font-mono text-2xl text-field select-none sm:text-4xl">{(404).toString(2)}</p>
      <p className="mt-8 text-lg sm:text-xl">
        There is no page at this address. <Link href="/" className="link">Go to the home page</Link>
      </p>
    </Page>
  );
}
