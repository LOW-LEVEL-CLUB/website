import { ARM, BONES, CHEST, FIRST, HEADS, LIMBS, ROOT, TAIL, jawBone, type Pt } from "./rig";

const TAU = Math.PI * 2;
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const angle = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);

export const TAIL_BONES = LIMBS[TAIL].joints.length;

/** What the intro and the pointer ask of the body. All zeros = the logo, exactly. */
export type Drive = {
  idle: number; // 0..1 breathing and sway
  aim: number; // 0..1 how much heads follow the pointer
  lunge: number[]; // per head, 1 = striking, negative = shrinking back
  jaw: number[]; // per head, -1 = shut, 0 = as drawn, 1 = roaring
  grow: number[]; // per head, 0 = still inside the body, 1 = all the way out
  slim: number; // 1 = shoulders drawn in to a single neck
  rear: number; // 1 = chest thrown back
  fling: number[]; // per tail bone, 1 = flung out to full length behind, 0 = wrapped as drawn
  freq: number; // spring speed (rad/s)
  damp: number; // 1 = no overshoot
};
export const restDrive = (): Drive => ({
  idle: 1, aim: 1, lunge: Array(HEADS).fill(0), jaw: Array(HEADS).fill(0),
  grow: Array(HEADS).fill(1), slim: 0, rear: 0, fling: Array(TAIL_BONES).fill(0), freq: 11, damp: 0.75,
});

class Spring {
  v = 0;
  constructor(public x = 0) {}
  step(target: number, freq: number, damp: number, dt: number) {
    this.v += (freq * freq * (target - this.x) - 2 * damp * freq * this.v) * dt;
    this.x += this.v * dt;
  }
}

const limbInfo = LIMBS.map((l) => {
  const chain = [...l.joints, l.tip];
  const bend = l.joints.map((_, i) => (i ? wrap(angle(chain[i], chain[i + 1]) - angle(chain[i - 1], chain[i])) : 0));
  return {
    bend,
    dirs: l.joints.map((_, i) => angle(chain[i], chain[i + 1])),
    lengths: l.joints.map((_, i) => Math.hypot(chain[i + 1][0] - chain[i][0], chain[i + 1][1] - chain[i][1])),
    face: angle(l.joints[l.joints.length - 1], l.tip),
    // rotating the lower jaw this way opens the mouth
    open: l.hinge ? Math.sign(wrap(angle(l.hinge, l.throat!) - angle(l.hinge, l.tip))) : 0,
  };
});

// Tail poses are headings per bone, in degrees (0 = right, 90 = down, 180 = left), as offsets from the drawn tail.
// Working in headings lets a fold run along the tail, like a whip, instead of the whole tail swinging round.
const tailRest = (() => {
  const l = LIMBS[TAIL], chain = [...l.joints, l.tip], out: number[] = [];
  l.joints.forEach((_, k) => {
    const h = angle(chain[k], chain[k + 1]);
    out.push(k ? out[k - 1] + wrap(h - out[k - 1]) : h);
  });
  return out;
})();
const offsets = (deg: number[]) => deg.map((d, k) => (d * Math.PI) / 180 - tailRest[k]);
const FLUNG = offsets([30, 12, 0, -10, -19, -28, -37, -46, -54, -61, -66, -68, -66, -60, -50, -37, -22, -6, 8, 18]);
const LASH = offsets([...tailRest.slice(0, 9).map((r) => (r * 180) / Math.PI), 181, 184, 188, 191, 192, 191, 188, 184, 180, 177, 175]);

const REACH = [0.42, 0.42, 0.42, 0.4, 0.26, 0.05]; // the neck straightens, the head stays level
const AIM = [0.05, 0.08, 0.12, 0.17, 0.24, 0.34];

export class Pose {
  /** 2x3 matrices, column major: a b c d tx ty */
  readonly m = new Float32Array(BONES * 6);
  private joints = LIMBS.map((l) => l.joints.map(() => new Spring()));
  private jaws = LIMBS.map(() => new Spring());
  private reach = LIMBS.map(() => new Spring(1));
  private headings = LIMBS[TAIL].joints.map(() => new Spring());
  private rear = new Spring();
  readonly slim = new Spring();
  private lashAt = 9;
  private out = LIMBS.map(() => new Spring(1));
  private frames = new Float32Array(BONES * 6); // bones before any shortening, for their children to build on
  /** Per head, how far the root of the neck has come out of the body, 0..1. */
  readonly roots = new Float32Array(HEADS).fill(1);
  private snapAt = LIMBS.map((_, i) => 3 + i * 1.7);
  readonly heads: { x: number; y: number }[] = Array.from({ length: HEADS }, () => ({ x: 0, y: 0 }));

  constructor() {
    this.solve(0, 0);
  }

  step(t: number, dt: number, d: Drive, pointer: { x: number; y: number } | null) {
    for (let i = 0; i < HEADS; i++) {
      const info = limbInfo[i], n = LIMBS[i].joints.length;
      let aim = 0;
      if (pointer && d.aim > 0) {
        const h = this.heads[i];
        const want = wrap(Math.atan2(pointer.y - h.y, pointer.x - h.x) - info.face);
        const near = clamp(1.2 - Math.hypot(pointer.x - h.x, pointer.y - h.y) / 520, 0.16, 1);
        // a head will not twist its own neck around to look behind itself
        const able = clamp((2.6 - Math.abs(want)) / 1.1, 0, 1);
        aim = clamp(want, -0.95, 0.95) * near * able * d.aim * d.grow[i] * (1 - clamp(d.lunge[i], 0, 1));
      }
      for (let k = 0; k < n; k++) {
        const u = k / (n - 1);
        const sway =
          0.056 * (0.5 + u) * Math.sin(t * (0.9 + 0.09 * i) + i * 2.1 - k * 0.75) +
          0.028 * Math.sin(t * (1.7 + 0.13 * i) + i * 4.3 - k * 1.1);
        const straighten = -REACH[k] * d.lunge[i] * info.bend[k];
        this.joints[i][k].step(
          d.idle * sway + aim * AIM[k] + straighten,
          d.freq, d.damp, dt,
        );
      }
      let jaw = d.jaw[i];
      if (d.idle > 0.5 && t > this.snapAt[i]) {
        // a quick bite now and then
        const q = t - this.snapAt[i];
        if (q < 0.16) jaw = Math.min(jaw, -1);
        else if (q < 0.34) jaw = Math.max(jaw, 0.5);
        else this.snapAt[i] = t + 5 + ((i * 37 + Math.floor(t * 13)) % 70) / 10;
      }
      this.jaws[i].step(jaw * (jaw < 0 ? 0.5 : 0.46), d.freq * 1.8, 0.7, dt);
      this.reach[i].step(1 + 0.13 * d.lunge[i], d.freq, d.damp, dt);
      this.out[i].step(d.grow[i], Math.min(d.freq, 13), 0.8, dt);
    }

    if (t > this.lashAt + 3) this.lashAt = t + 8 + ((t * 7) % 6);
    let before = 0;
    this.headings.forEach((h, k) => {
      const u = k / (TAIL_BONES - 1);
      const wave = (0.015 + 0.34 * u ** 2.2) * Math.sin(t * 1.2 - k * 0.4);
      // now and then it unrolls to full length along the ground, then curls back
      const q = t - this.lashAt - k * 0.025;
      const lash = q > 0 && q < 1.1 ? d.idle : 0;
      const sway = 0.1 * (0.3 + u) * Math.sin(t * 5 - k * 0.45);
      h.step(d.idle * wave * (1 - lash) + lash * LASH[k] + d.fling[k] * (FLUNG[k] + sway), lash || d.idle < 1 ? d.freq * 0.75 : 7, d.damp, dt);
      this.joints[TAIL][k].x = h.x - before;
      before = h.x;
    });
    this.slim.step(d.slim, d.freq * 0.7, 1, dt);
    this.rear.step(d.rear, d.freq * 0.8, d.damp, dt);
    LIMBS[ARM].joints.forEach((_, k) =>
      this.joints[ARM][k].step(d.idle * 0.035 * Math.sin(t * 1.05 + 1 - k * 0.8) - 0.3 * d.rear * (k ? 1 : 0.6), d.freq, d.damp, dt),
    );
    this.solve(t, d.idle);
  }

  private solve(t: number, idle: number) {
    const { m } = this;
    m.set([1, 0, 0, 1, 0, 0], ROOT * 6);
    const lean = idle * 0.007 * Math.sin(t * 0.55) + 0.13 * this.rear.x, breathe = 1 + idle * 0.008 * Math.sin(t * 1.3);
    const c = Math.cos(lean), s = Math.sin(lean), px = 700, py = 790;
    m.set([c, s, -s * breathe, c * breathe, px - c * px + s * breathe * py, py - s * px - c * breathe * py], CHEST * 6);

    this.frames.set(m);
    LIMBS.forEach((l, i) => {
      const { bend, dirs, lengths } = limbInfo[i], F = FIRST[i], n = l.joints.length;
      // A new head slides out of the shoulder like a snake from a hole: whatever length is still inside is
      // folded flat at the base, and the neck only bends where it is out.
      const out = i < HEADS ? clamp(this.out[i].x, 0, 1) : 1;
      let inside = (1 - out) * lengths.reduce((a, b) => a + b, 0);
      const shown = lengths.map((len) => {
        const f = clamp(1 - inside / len, 0, 1);
        inside = Math.max(0, inside - len);
        return f;
      });
      const width = clamp(out / 0.22, 0, 1);
      if (i < HEADS) this.roots[i] = shown[0];

      let at: Pt = l.joints[0];
      for (let k = 0; k < n; k++) {
        const parent = k ? F + k - 1 : i === TAIL ? ROOT : CHEST;
        const fold = k ? bend[k] * (1 - shown[k - 1]) : 0;
        this.turn(F + k, parent, l.joints[k], at, this.joints[i][k].x - fold, k ? 1 : this.reach[i].x);
        const next = k + 1 < n ? l.joints[k + 1] : l.tip;
        at = [l.joints[k][0] + (next[0] - l.joints[k][0]) * shown[k], l.joints[k][1] + (next[1] - l.joints[k][1]) * shown[k]];
      }
      // necks keep hold of shoulders that have drawn in
      if (i < HEADS && this.slim.x > 0.001) {
        const [dx, dy] = this.slope(l.joints[0]);
        for (let k = 0; k < n; k++) {
          this.frames[(F + k) * 6 + 4] += dx;
          this.frames[(F + k) * 6 + 5] += dy;
        }
      }
      for (let k = 0; k < n; k++) this.flatten(F + k, F + k, l.joints[k], dirs[k], shown[k] * width, width);

      if (l.hinge) {
        const jaw = jawBone(i), last = F + n - 1;
        this.turn(jaw, last, l.hinge, l.hinge, limbInfo[i].open * this.jaws[i].x, 1);
        // the jaw is folded away with the head it hangs from
        this.flatten(jaw, jaw, l.joints[n - 1], dirs[n - 1], shown[n - 1] * width, width);
        const o = last * 6, [x, y] = l.hinge;
        this.heads[i].x = m[o] * x + m[o + 2] * y + m[o + 4];
        this.heads[i].y = m[o + 1] * x + m[o + 3] * y + m[o + 5];
      }
    });
  }

  /** How far the shoulders have moved in and down at a point. Mirrors slim() in the shader. */
  private slope([x, y]: Pt): Pt {
    const u = clamp((y - 500) / 220, 0, 1), d = x - 592;
    const by = Math.max(0, Math.abs(d) - 38) * this.slim.x * 0.62 * (1 - u * u * (3 - 2 * u));
    return [-Math.sign(d) * by, by * 0.85];
  }

  /** frame = parent, then rotate (and scale) about a joint, drawn at `rest` and now sitting at `at` */
  private turn(bone: number, parent: number, rest: Pt, at: Pt, a: number, scale: number) {
    const f = this.frames, p = parent * 6, o = bone * 6;
    const c = Math.cos(a) * scale, s = Math.sin(a) * scale;
    const tx = at[0] - c * rest[0] + s * rest[1], ty = at[1] - s * rest[0] - c * rest[1];
    const A = f[p], B = f[p + 1], C = f[p + 2], D = f[p + 3];
    f[o] = A * c + C * s; f[o + 1] = B * c + D * s;
    f[o + 2] = C * c - A * s; f[o + 3] = D * c - B * s;
    f[o + 4] = A * tx + C * ty + f[p + 4]; f[o + 5] = B * tx + D * ty + f[p + 5];
  }

  /** bone = frame, after squashing the artwork around a joint: `along` a direction, and `across` it */
  private flatten(bone: number, frame: number, [x, y]: Pt, dir: number, along: number, across: number) {
    const { m, frames: f } = this, p = frame * 6, o = bone * 6;
    if (along === 1 && across === 1) {
      for (let k = 0; k < 6; k++) m[o + k] = f[p + k];
      return;
    }
    const c = Math.cos(dir), s = Math.sin(dir);
    const xx = along * c * c + across * s * s, xy = (along - across) * c * s, yy = along * s * s + across * c * c;
    const tx = x - xx * x - xy * y, ty = y - xy * x - yy * y;
    const A = f[p], B = f[p + 1], C = f[p + 2], D = f[p + 3];
    m[o] = A * xx + C * xy; m[o + 1] = B * xx + D * xy;
    m[o + 2] = A * xy + C * yy; m[o + 3] = B * xy + D * yy;
    m[o + 4] = A * tx + C * ty + f[p + 4]; m[o + 5] = B * tx + D * ty + f[p + 5];
  }

  /** Take a head back inside the body, ready to grow again. */
  cut(i: number) {
    this.out[i].x = this.out[i].v = 0;
  }

  /** Jump straight to a drive's pose, with no settling. */
  snap(t: number, d: Drive) {
    for (let i = 0; i < 240; i++) this.step(t, 1 / 120, { ...d, damp: 1, freq: 20 }, null);
  }

  /** How far the pose is from the drawn logo, in radians (largest joint). */
  deviation() {
    return Math.max(...this.joints.flat().map((j) => Math.abs(j.x)), ...this.jaws.map((j) => Math.abs(j.x)), Math.abs(this.slim.x), Math.abs(this.rear.x), ...this.out.map((o) => Math.max(0, 1 - o.x)));
  }
}
