import type { Drive } from "./pose";
import { HEADS } from "./rig";

export const INTRO_END = 3.6;
export const GATHER = 0.4; // bits start flying in
export const GATHER_SPAN = 0.85; // last one lands by GATHER + GATHER_SPAN
export const ROAR = 2.7;

// It starts with one head. The rest burst out in pairs, from the middle outwards: 1, 3, 5, 7.
// Indices into LIMBS: L3 L2 L1 T R1 R2 R3
const FIRST_HEAD = 3;
const PAIRS = [[2, 4], [1, 5], [0, 6]];
const BURST = 1.5;
const EVERY = 0.27;
const bornAt = Array.from({ length: HEADS }, (_, i) => BURST + PAIRS.findIndex((p) => p.includes(i)) * EVERY);

const WHIP = 1.5; // the tail starts to come back
const FOLD = 0.019; // seconds for the fold to pass each bone

const ramp = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Overwrites `d` with what the body should be doing `t` seconds into the intro. */
export function introDrive(t: number, d: Drive) {
  d.aim = ramp(3.5, 4.2, t);
  d.idle = ramp(3.4, 4.8, t);
  const settling = t > ROAR + 0.36;
  const roaring = t > ROAR && !settling;
  d.freq = settling ? 24 : 17;
  d.damp = settling ? 1 : 0.5;
  d.slim = t < BURST ? 1 : t < BURST + EVERY ? 0.6 : t < BURST + 2 * EVERY ? 0.25 : 0;
  d.rear = t < BURST + 2 * EVERY ? 1 : 0;
  for (let i = 0; i < HEADS; i++) {
    const q = i === FIRST_HEAD ? Infinity : t - bornAt[i];
    d.grow[i] = q < 0 ? 0 : 1;
    d.lunge[i] = roaring ? 0.9 : 0;
    d.jaw[i] = roaring ? 1.25 : q < 0.16 ? -0.6 : q < 0.36 ? 1.1 : q < 0.44 ? -1 : 0;
  }
  if (t < ROAR) {
    // the first head rears up, and screams as each new pair tears out
    const q = (t - BURST) % EVERY;
    d.lunge[FIRST_HEAD] = t < BURST + 3 * EVERY ? 1.1 : 0;
    d.jaw[FIRST_HEAD] = t < BURST - 0.15 ? -1 : t < BURST + 3 * EVERY && q < 0.17 ? 1.2 : -0.4;
  }
  d.fling.forEach((_, k) => (d.fling[k] = t < WHIP + k * FOLD ? 1 : 0));
}

/**
 * Camera for the opening. With its tail flung out the creature reaches 260 logo pixels left of the middle, 1100 right
 * and 660 up, so narrow screens start further back and further right, then move in on the logo.
 * `halfWidth` and `halfHeight` are how many logo pixels are visible either side of the middle.
 */
export function introCamera(t: number, halfWidth: number, halfHeight: number) {
  const far = Math.min(1, halfWidth / 700, halfHeight / 660);
  const pan = Math.max(0, 1130 - halfWidth / far);
  // centre up as soon as the tail has swept back, before the outer heads need the room
  return { zoom: far + (1 - far) * ramp(BURST, ROAR, t), pan: pan * (1 - ramp(BURST + 0.1, BURST + 0.6, t)) };
}
