"use client";

import Link from "next/link";
import { useState } from "react";
import { categories, site } from "@/data/site";
import { Hydra } from "./hydra/Hydra";

export function Hero() {
  const [active, setActive] = useState(-1);
  return (
    <header className="hero">
      <Hydra heads={categories} active={active} onActive={setActive} />
      <h1 className="wordmark after-intro">
        <span>Low Level</span> <span>Club</span>
      </h1>
      <div className="hero-foot after-intro">
        <p key={active} className="swap text-balance">
          {active < 0 ? site.tagline : categories[active].about}
        </p>
        <p className="hero-links">
          <a href="#results" className="link py-2">See our results</a>
          <Link href="/team/" className="link py-2">Meet the team</Link>
        </p>
      </div>
    </header>
  );
}
