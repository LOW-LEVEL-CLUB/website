export type Member = {
  handle: string;
  ctftime: number; // the number in ctftime.org/user/…
  name?: string; // shown only if filled in
  plays?: string; // for example "pwn, rev"; shown only if filled in
};

/** Everyone listed on the team's public CTFtime page, in alphabetical order. */
export const team: Member[] = [
  { handle: "AmazeAmazeAmaze", ctftime: 94825 },
  { handle: "arv1", ctftime: 270616 },
  { handle: "d4ksh", ctftime: 274932 },
  { handle: "Fangven0m", ctftime: 270599 },
  { handle: "ked769", ctftime: 276760 },
  { handle: "Lutelan", ctftime: 256531 },
  { handle: "p00kiesaurus", ctftime: 270615 },
];
