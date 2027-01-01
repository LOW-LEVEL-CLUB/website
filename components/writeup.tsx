import type { ReactNode } from "react";

type Children = { children: ReactNode };
type Picture = { src: string; alt: string; width: number; height: number };

// The pieces a write-up is made of. Text stays in a readable column; diagrams take the whole page width.

export const P = ({ children }: Children) => <p className="mt-5 max-w-2xl text-lg leading-relaxed">{children}</p>;

export const H2 = ({ children }: Children) => (
  <h2 className="mt-14 max-w-2xl text-2xl leading-snug font-semibold">{children}</h2>
);

export const UL = ({ children }: Children) => (
  <ul className="mt-5 max-w-2xl list-disc space-y-2 pl-5 text-lg leading-relaxed marker:text-field">{children}</ul>
);

export const LI = ({ children }: Children) => <li>{children}</li>;

export const C = ({ children }: Children) => (
  <code className="bg-ice/10 px-1 py-0.5 font-mono text-[0.8em] wrap-anywhere">{children}</code>
);

export const A = ({ href, children }: Children & { href: string }) => <a href={href} className="link">{children}</a>;

export const Code = ({ children }: { children: string }) => (
  <pre tabIndex={0} className="mt-6 max-w-3xl overflow-x-auto border border-ice/15 p-4 font-mono text-sm leading-relaxed">
    <code>{children}</code>
  </pre>
);

/** The challenge's own description, quoted as it was. */
export const Q = ({ children }: { children: string }) => (
  <blockquote className="max-w-2xl text-lg leading-relaxed wrap-anywhere whitespace-pre-wrap text-ice/70">{children}</blockquote>
);

/** Width and height are the file's own, so the page does not jump while it loads. */
export const Img = ({ src, alt, width, height, narrow }: Picture & { narrow?: boolean }) => (
  <figure className={`mt-8 ${narrow ? "max-w-xs" : "max-w-3xl"}`}>
    {/* eslint-disable-next-line @next/next/no-img-element -- exported as static files, nothing optimises it */}
    <img src={src} alt={alt} width={width} height={height} loading="lazy" className="h-auto w-full" />
    <figcaption className="mt-2 text-ice/70">{alt}</figcaption>
  </figure>
);

/** Opens at full size when clicked. */
export const Diagram = ({ src, alt, width, height }: Picture) => (
  <figure className="mt-10">
    <a href={src} className="block cursor-zoom-in border border-ice/15">
      {/* eslint-disable-next-line @next/next/no-img-element -- exported as static files, nothing optimises it */}
      <img src={src} alt={alt} width={width} height={height} loading="lazy" className="h-auto w-full" />
    </a>
    <figcaption className="mt-2 text-ice/70">{alt}</figcaption>
  </figure>
);
