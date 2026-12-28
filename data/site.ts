export const site = {
  name: "Low Level Club",
  tagline: "CTF team at BITS Pilani, Pilani Campus",
  url: "https://lowlevelclub.online",
  email: "", // once filled in, it appears in the footer and the privacy policy
  // Add Discord, Instagram or GitHub here and they appear in the footer.
  links: [{ label: "CTFtime", href: "https://ctftime.org/team/446592" }],
};

/** One per head, clockwise from the lowest on the left. The order matches the heads in hydra-rig.json. */
export const categories = [
  { name: "web", about: "Breaking sites through the input they trust." },
  { name: "pwn", about: "Turning a memory bug into control of the program." },
  { name: "rev", about: "Working out what a program does without its source." },
  { name: "crypto", about: "Finding the mistake in how a cipher was used." },
  { name: "forensics", about: "Recovering what someone tried to delete or hide." },
  { name: "osint", about: "Tracing answers through what is already public." },
  { name: "misc", about: "Everything that fits nowhere else." },
];
