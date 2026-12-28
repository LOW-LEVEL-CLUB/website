import data from "./hydra-rig.json";

export type Pt = [number, number];
export type Limb = { name: string; joints: Pt[]; tip: Pt; hinge?: Pt; throat?: Pt; chord?: [Pt, Pt] };

export const LIMBS = data.limbs as Limb[];
export const HEADS = LIMBS.filter((l) => l.hinge).length; // heads come first in LIMBS
/** Where each neck joins the body, as x1 y1 x2 y2. */
export const CHORDS = LIMBS.slice(0, HEADS).flatMap((l) => l.chord!.flat());
export const TAIL = LIMBS.findIndex((l) => l.name === "tail");
export const ARM = LIMBS.findIndex((l) => l.name === "arm");
/** Back to front: the tail, then the body whose legs hide it. */
export const LAYERS = data.layers;

// Bone layout: 0 = planted (feet), 1 = chest, then each limb's joints, plus one jaw bone per head.
export const ROOT = 0;
export const CHEST = 1;
let next = 2;
export const FIRST = LIMBS.map((l) => {
  const at = next;
  next += l.joints.length + (l.hinge ? 1 : 0);
  return at;
});
export const jawBone = (i: number) => FIRST[i] + LIMBS[i].joints.length;
export const BONES = next;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The chest breathes and sways; everything below the hips stays planted. */
export const chestWeight = (y: number) => 1 - smooth(712, 812, y);

function unpack(b64: string) {
  const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const view = new DataView(raw.buffer);
  return Array.from({ length: raw.length / 8 }, (_, i) => ({
    x: view.getUint16(i * 8, true) / 16,
    y: view.getUint16(i * 8 + 2, true) / 16,
    limb: raw[i * 8 + 4],
    w: raw[i * 8 + 5] / 255,
    jaw: raw[i * 8 + 6] / 255,
    size: raw[i * 8 + 7] / 16,
  }));
}

/**
 * Per vertex: rest position, size, limb, position along limb (0 body, 1 tip), distance to the side of the
 * limb's centre line (in bone lengths), then 4 bones + 4 weights.
 * Position along a limb blends linearly between the two nearest bones, so necks bend instead of folding.
 */
export const STRIDE = 14;
function skin(b64: string) {
  const pts = unpack(b64);
  const out = new Float32Array(pts.length * STRIDE);
  pts.forEach((p, i) => {
    const o = i * STRIDE;
    out.set([p.x, p.y, p.size, p.limb === 255 ? -1 : p.limb, 0, 0], o);
    const c = chestWeight(p.y);
    if (p.limb === 255) {
      out.set([CHEST, ROOT, ROOT, ROOT, c, 1 - c, 0, 0], o + 6);
      return;
    }
    const l = LIMBS[p.limb];
    const chain = [...l.joints, l.tip];
    let best = Infinity, bone = 0, t = 0, side = 0;
    for (let k = 0; k + 1 < chain.length; k++) {
      const [ax, ay] = chain[k], dx = chain[k + 1][0] - ax, dy = chain[k + 1][1] - ay;
      const u = Math.min(1, Math.max(0, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(p.x - ax - u * dx, p.y - ay - u * dy);
      if (d < best) { best = d; bone = k; t = u; side = (dx * (p.y - ay) - dy * (p.x - ax)) / (dx * dx + dy * dy); }
    }
    const last = l.joints.length - 1;
    const other = t < 0.5 ? Math.max(0, bone - 1) : Math.min(last, bone + 1);
    const mix = bone === last && t >= 0.5 ? 0 : Math.abs(t - 0.5); // 0 mid-bone, 0.5 at a joint
    const body = p.limb === TAIL ? ROOT : CHEST;
    const jaw = l.hinge ? p.jaw : 0;
    const own = p.w * (1 - jaw);
    out[o + 4] = (bone + t) / (last + 1);
    out[o + 5] = side;
    out.set([FIRST[p.limb] + bone, FIRST[p.limb] + other, l.hinge ? jawBone(p.limb) : ROOT, body], o + 6);
    out.set([own * (1 - mix), own * mix, p.w * jaw, 1 - p.w], o + 10);
  });
  return out;
}

export const buildOutline = () => skin(data.outline);
export const buildBits = () => skin(data.bits);
