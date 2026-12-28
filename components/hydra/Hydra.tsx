"use client";

import { useEffect, useRef, useState } from "react";
import { INTRO_END, introCamera, introDrive } from "./intro";
import { Pose, restDrive } from "./pose";
import { Reactions } from "./react";
import { Renderer, type View } from "./renderer";
import { HEADS, LIMBS } from "./rig";

const DT = 1 / 120;
const MAX_DPR = [2, 1.25, 1]; // per detail level
const MAX_PIXELS = 8.3e6; // one 4K screen; more than that costs a lot and shows little
const REVEAL = INTRO_END - 0.4; // the page's text appears as the hydra lands

/** Logo pixels the hydra occupies at rest. `.hydra-box` in globals.css is this shape. */
const BOX = { x: 157, y: 148, w: 842, h: 900 };
const place = ([x, y]: readonly [number, number]) => ({
  left: `${((x - BOX.x) / BOX.w) * 100}%`,
  top: `${((y - BOX.y) / BOX.h) * 100}%`,
});

/** Where each head's label sits, in logo pixels, clear of the head when it strikes. */
const LABELS: { at: [number, number]; side: "left" | "above" | "right" }[] = [
  { at: [140, 590], side: "left" },
  { at: [147, 414], side: "left" },
  { at: [372, 226], side: "above" },
  { at: [540, 136], side: "above" },
  { at: [884, 232], side: "above" },
  { at: [1018, 440], side: "right" },
  { at: [992, 584], side: "right" },
];
const SIDE = {
  left: "-translate-x-full -translate-y-1/2",
  above: "-translate-x-1/2 -translate-y-full",
  right: "-translate-y-1/2",
};

type Props = {
  heads: { name: string; about: string }[];
  active: number;
  onActive: (head: number) => void;
};

export function Hydra({ heads, active, onActive }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const engine = useRef<{ choose: (i: number) => void; burst: (i: number) => void } | null>(null);
  const press = useRef({ touch: false, chosen: -1 }); // how the last press began, and which head was chosen then
  const [still, setStill] = useState(false);

  useEffect(() => engine.current?.choose(active), [active]);

  useEffect(() => {
    const el = canvas.current!;
    const root = document.documentElement;
    const reveal = () => {
      root.classList.remove("intro");
      try {
        sessionStorage.setItem("llc-intro", "1");
      } catch {} // storage can be blocked; the intro just plays again
    };
    const giveUp = () => {
      reveal();
      setStill(true);
    };

    let gfx: Renderer;
    try {
      gfx = new Renderer(el, getComputedStyle(el).fontFamily);
    } catch (e) {
      console.warn("Hydra: showing the still logo.", e);
      giveUp();
      return;
    }

    root.classList.add("live"); // the script is running, so globals.css need not reveal the text by itself
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const small = matchMedia("(max-width: 767px)");
    const mood = new Reactions();
    const mouse = { x: 0, y: 0, k: 0, inside: false };
    let view: View = { width: 1, height: 1, dpr: 1, scale: 1, x: 0, y: 0 };
    let pose = new Pose();
    let drive = restDrive();
    let time = 0;
    let intro = root.classList.contains("intro") ? 0 : INTRO_END + 2; // set before first paint, in layout.tsx
    let raf = 0, last = 0, debt = 0, spent = 0, onScreen = true;

    const advance = (dt: number) => {
      for (debt += dt; debt >= DT; debt -= DT) {
        time += DT;
        intro += DT;
        if (intro < INTRO_END + 1.5) introDrive(intro, drive);
        if (intro >= INTRO_END) mood.step(DT, drive, pose, intro >= INTRO_END + 1.5);
        // bits stay put on a head that is showing itself off
        const parting = mouse.inside && mood.active < 0 ? 1 : 0;
        mouse.k += (parting - mouse.k) * Math.min(1, DT * 7);
        pose.step(time, DT, drive, mouse.inside ? mouse : null);
      }
    };

    const camera = (): View => {
      const { width, height, scale, x, y } = view;
      const cam = introCamera(intro, width / 2 / scale, height / 2 / scale);
      const zoom = scale * cam.zoom;
      return {
        ...view, scale: zoom,
        x: width / 2 - ((width / 2 - x) / scale + cam.pan) * zoom,
        y: height / 2 - ((height / 2 - y) / scale) * zoom,
      };
    };
    const draw = () => {
      gfx.draw(camera(), {
        time, intro, bones: pose.m, slim: pose.slim.x, roots: pose.roots, bursts: mood.bursts, pointer: mouse,
      });
      if (intro < REVEAL) return;
      for (let i = 0; i < HEADS; i++) {
        const [x, y] = LIMBS[i].hinge!, h = pose.heads[i];
        // while a head is gone, its label waits where the head will be
        const k = mood.bursts[i] >= 0 || pose.roots[i] < 1 ? 0 : view.scale;
        labels.current[i]?.style.setProperty("translate", `${((h.x - x) * k).toFixed(1)}px ${((h.y - y) * k).toFixed(1)}px`);
      }
    };

    // Drop detail if the device cannot keep up: resolution first, since pixels cost more than bits.
    // If a step does not help, the screen is simply capped (low power mode), so undo it and stop.
    let level = 0, before = 0, sum = 0, frames = 0, watching = true;
    const watch = (ms: number) => {
      if (!watching) return;
      sum += ms;
      if (++frames < 60) return;
      const avg = sum / frames;
      sum = frames = 0;
      if (before && avg > before * 0.85) {
        level--;
        watching = false;
        resize();
      } else if (avg > 22 && level < MAX_DPR.length - 1) {
        before = avg;
        level++;
        resize();
      } else before = 0;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const ms = last ? now - last : 16;
      last = now;
      watch(ms);
      // a machine too slow to play the opening in 8 seconds goes straight to the logo
      if (intro < INTRO_END && (spent += Math.min(ms, 250)) > 8000) intro = INTRO_END;
      advance(Math.min(ms / 1000, 0.05));
      draw();
      if (intro >= REVEAL && root.classList.contains("intro")) reveal();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (calm.matches) {
        pose = new Pose();
        mood.reset();
        mouse.k = 0;
        intro = 99;
        reveal();
        draw();
      } else if (onScreen && !document.hidden) raf = requestAnimationFrame(tick);
    };

    function resize() {
      const { clientWidth: width, clientHeight: height } = el;
      if (!width || !height) return;
      const dpr = Math.min(devicePixelRatio || 1, MAX_DPR[level], Math.sqrt(MAX_PIXELS / (width * height)));
      el.width = Math.round(width * dpr);
      el.height = Math.round(height * dpr);
      const c = el.getBoundingClientRect(), b = box.current!.getBoundingClientRect(), scale = b.width / BOX.w;
      view = { width, height, dpr, scale, x: b.left - c.left - BOX.x * scale, y: b.top - c.top - BOX.y * scale };
      gfx.coarse = small.matches || level === 2;
      gfx.rain = Math.round(Math.min(1200, Math.max(120, (width * height) / 3200)));
      draw();
    }

    const replay = () => {
      if (calm.matches) return;
      pose = new Pose();
      drive = restDrive();
      mood.reset();
      time = intro = debt = spent = 0;
      introDrive(0, drive);
      pose.snap(0, drive);
      root.classList.add("intro");
    };
    if (!intro) {
      introDrive(0, drive);
      pose.snap(0, drive);
    }
    engine.current = {
      choose: (i) => { mood.active = calm.matches ? -1 : i; },
      burst: (i) => { if (!calm.matches && intro >= INTRO_END) mood.burst(i); },
    };

    const skip = () => { if (intro < INTRO_END) intro = INTRO_END; };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.x = (e.clientX - r.left - view.x) / view.scale;
      mouse.y = (e.clientY - r.top - view.y) / view.scale;
      mouse.inside = e.clientY < r.bottom;
    };
    const leave = () => { mouse.inside = false; };
    const lift = (e: PointerEvent) => { if (e.pointerType !== "mouse") leave(); };

    const off = new AbortController();
    const on = { signal: off.signal, passive: true };
    addEventListener("pointermove", move, on);
    addEventListener("pointerup", lift, on);
    addEventListener("pointercancel", leave, on);
    root.addEventListener("pointerleave", leave, on);
    for (const e of ["pointerdown", "keydown", "wheel", "touchmove"]) addEventListener(e, skip, on);
    addEventListener("hydra:replay", () => { replay(); run(); }, on);
    document.addEventListener("visibilitychange", run, on);
    calm.addEventListener("change", run, on);
    el.addEventListener("webglcontextlost", () => { cancelAnimationFrame(raf); giveUp(); }, on);

    const size = new ResizeObserver(resize);
    size.observe(el);
    const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; run(); });
    seen.observe(el);
    resize();
    run();

    if (process.env.NODE_ENV !== "production")
      Object.assign(window, {
        // for checking single frames: __hydra.seek(1.4) freezes the intro there
        __hydra: {
          seek(t: number) { cancelAnimationFrame(raf); replay(); advance(t); draw(); if (t >= REVEAL) reveal(); return { intro, deviation: pose.deviation() }; },
          more(t: number) { cancelAnimationFrame(raf); advance(t); draw(); return { intro, deviation: pose.deviation() }; },
          point(x: number, y: number, inside = true) { Object.assign(mouse, { x, y, inside }); },
          mood, gfx, run,
        },
      });

    return () => {
      cancelAnimationFrame(raf);
      engine.current = null;
      off.abort();
      size.disconnect();
      seen.disconnect();
      // when the visitor moves to another page, free the graphics memory and let go of the opening
      setTimeout(() => {
        if (el.isConnected) return;
        gfx.dispose();
        root.classList.remove("intro");
      });
    };
  }, []);

  return (
    <>
      {!still && <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full font-mono" />}
      <div ref={box} className="hydra-box">
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG, nothing to optimise */}
        {still && <img src="/logo.svg" alt="" className="hydra-still" />}
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="hydra-still" />
        </noscript>
        <ul className="after-intro">
          {heads.map(({ name, about }, i) => {
            const { at, side } = LABELS[i];
            const chosen = active === i;
            return (
              <li key={name}>
                <button
                  type="button"
                  style={place(LIMBS[i].hinge!)}
                  className="head-button"
                  onPointerEnter={(e) => e.pointerType === "mouse" && onActive(i)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && onActive(-1)}
                  onPointerDown={(e) => { press.current = { touch: e.pointerType === "touch", chosen: active }; }}
                  onFocus={() => onActive(i)}
                  onBlur={() => onActive(-1)}
                  onClick={(e) => {
                    onActive(i);
                    // on a touch screen the first tap only chooses the head; e.detail is 0 for the keyboard
                    const { touch, chosen: before } = press.current;
                    if (!e.detail || !touch || before === i) engine.current?.burst(i);
                  }}
                >
                  <span className="sr-only">{`${name}: ${about}`}</span>
                </button>
                <span
                  aria-hidden
                  style={place(at)}
                  className={`pointer-events-none absolute ${SIDE[side]}`}
                >
                  <span
                    ref={(n) => { labels.current[i] = n; }}
                    className={`head-label ${chosen ? "text-ice" : "text-ice/60"}`}
                  >
                    {name}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
