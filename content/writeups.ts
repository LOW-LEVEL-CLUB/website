import { arnav } from "./idkthectf-arnav";
import { p00kiesaurus } from "./idkthectf-p00kiesaurus";

export type Writeup = {
  slug: string;
  title: string;
  category: string;
  author: { name: string; url: string };
  original?: string; // where it was first published, if somewhere else
  pdf?: string;
  excerpt: string;
  description: string; // for search engines and link previews
  body: React.ReactNode;
};

export const writeups: Writeup[] = [...arnav, ...p00kiesaurus];
