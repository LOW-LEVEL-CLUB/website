import type { Metadata, Viewport } from "next";
import { Josefin_Sans } from "next/font/google";
import { site } from "@/data/site";
import "./globals.css";

const josefin = Josefin_Sans({ subsets: ["latin"], variable: "--font-josefin" });

export const metadata: Metadata = { metadataBase: new URL(site.url) };
export const viewport: Viewport = { themeColor: "#000000" };

// Runs before the first paint, so the page's text never flashes up ahead of the opening.
const intro = `try{if(!sessionStorage.getItem("llc-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("intro")}catch{}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={josefin.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: intro }} />
        {children}
      </body>
    </html>
  );
}
