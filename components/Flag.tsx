"use client";

import { useState } from "react";

/** A flag or answer, covered until it is clicked. */
export function Flag({ children }: { children: string }) {
  const [shown, setShown] = useState(false);
  const box = "mt-6 block w-full max-w-2xl border border-ice/15 p-4 text-left font-mono text-sm leading-relaxed";

  if (shown) return <pre className={`${box} whitespace-pre-wrap wrap-anywhere`}><code>{children}</code></pre>;
  return (
    <button type="button" onClick={() => setShown(true)} className={`${box} cursor-pointer text-ice/70 transition-colors hover:text-ice`}>
      Show the flag
    </button>
  );
}
