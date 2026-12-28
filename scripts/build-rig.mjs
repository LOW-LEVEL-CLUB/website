// Turns assets/hydra-outline.json (potrace trace of the logo) into the rig the site animates.
// Coordinates are logo pixels: 1200 x 1200, y down. Run with `pnpm rig`.
import { readFileSync, writeFileSync } from "node:fs";

const SIZE = 1200;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Joints run from where the limb leaves the body to its last joint; `tip` ends the last bone.
// from/to are where the limb meets the body, in outline order.
// hinge = corner of the mouth, throat = where the lower jaw meets the neck.
const LIMBS = [
  { name: "L3", from: [440, 517], to: [465, 605], fade: 60,
    joints: [[452, 562], [400, 532], [350, 516], [300, 516], [258, 532], [225, 558]], tip: [160, 592],
    hinge: [219, 580], throat: [240, 605] },
  { name: "L2", from: [502, 485], to: [440, 517], fade: 60,
    joints: [[470, 501], [430, 449], [385, 417], [335, 395], [285, 391], [238, 399]], tip: [167, 420],
    hinge: [226, 421], throat: [237, 462] },
  { name: "L1", from: [556, 437], to: [502, 485], fade: 60,
    joints: [[529, 461], [518, 400], [510, 350], [488, 312], [448, 288], [402, 285]], tip: [312, 292],
    hinge: [370, 301], throat: [373, 343] },
  { name: "T", from: [628, 459], to: [556, 437], fade: 60,
    joints: [[592, 455], [596, 400], [622, 330], [635, 280], [625, 235], [592, 202]], tip: [488, 185],
    hinge: [537, 206], throat: [536, 247] },
  { name: "R1", from: [698, 449], to: [628, 459], fade: 60,
    joints: [[663, 454], [678, 400], [694, 350], [724, 305], [772, 279], [828, 282]], tip: [930, 293],
    hinge: [871, 302], throat: [860, 345] },
  { name: "R2", from: [735, 513], to: [698, 449], fade: 60,
    joints: [[716, 481], [746, 437], [792, 402], [842, 399], [885, 417], [918, 440]], tip: [998, 447],
    hinge: [938, 452], throat: [925, 498] },
  { name: "R3", from: [763, 577], to: [735, 513], fade: 60,
    joints: [[749, 545], [786, 517], [822, 512], [852, 522], [878, 541], [903, 563]], tip: [970, 592],
    hinge: [912, 580], throat: [887, 610] },
  // The whole tail, from the hip, round under the feet, to the curled tip. It is its own shape (see below).
  { name: "tail", fade: 90,
    joints: [[890, 830], [935, 878], [957, 925], [940, 968], [895, 986], [830, 984], [760, 978], [690, 976], [620, 980], [560, 981],
      [500, 978], [457, 964], [412, 938], [378, 900], [346, 864], [307, 840], [264, 836], [225, 853], [204, 889], [217, 925]],
    tip: [258, 937] },
  { name: "arm", from: [470, 700], to: [537, 702], fade: 45,
    joints: [[503, 705], [468, 750], [425, 775]], tip: [375, 805] },
];

// ---------- outline ----------
const geo = JSON.parse(readFileSync("assets/hydra-outline.json", "utf8"));
const rings = geo.features
  .flatMap((f) => (f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat()))
  .map((r) => r.slice(0, -1).map(([x, y]) => [x, SIZE - y]))
  .sort((a, b) => b.length - a.length);

// In the logo the tail is fused to both feet. Cut it into two overlapping shapes, tail behind and body in front,
// finishing the bits of each that the other used to hide. At rest their union is exactly the logo.
const nearest = (ring, p) => ring.reduce((best, q, i) => (dist(q, p) < dist(ring[best], p) ? i : best), 0);
/** The stretch of a ring from one point to another, going whichever way passes `via`. */
function path(ring, from, to, via) {
  const n = ring.length, i = nearest(ring, from), j = nearest(ring, to), v = nearest(ring, via);
  const dir = (v - i + n) % n <= (j - i + n) % n ? 1 : -1;
  const out = [];
  for (let k = i; ; k = (k + dir + n) % n) {
    out.push(ring[k]);
    if (k === j) return out;
  }
}
/** Joins stretches end to end, with points along each gap so the joins can bend. */
function join(...parts) {
  return parts.flatMap((part, i) => {
    const a = part.at(-1), b = parts[(i + 1) % parts.length][0], steps = Math.ceil(dist(a, b) / 10);
    return [...part, ...Array.from({ length: Math.max(0, steps - 1) }, (_, k) => {
      const t = (k + 1) / steps;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    })];
  });
}
const [outer, legGap, tailGap] = rings;
const HIP_OUT = [957, 822], HIP_IN = [822, 838];
const FRONT = { top: [548, 967], toe: [485, 995], heel: [598, 1000], shin: [615, 965] };
const BACK = { shin: [815, 962], toe: [778, 1005], heel: [886, 1015], calf: [868, 963] };
const hipIn = tailGap[nearest(tailGap, HIP_IN)], hipOut = outer[nearest(outer, HIP_OUT)];
const INSIDE = [[905, 770], [845, 775]]; // tucks the root of the tail behind the body, so no seam can open
const tailRing = join(
  path(outer, FRONT.top, FRONT.toe, [258, 937]),
  path(outer, FRONT.heel, BACK.toe, [690, 994]),
  path(outer, BACK.heel, HIP_OUT, [998, 930]),
  INSIDE,
  path(tailGap, HIP_IN, BACK.calf, [916, 925]),
  path(legGap, BACK.shin, FRONT.shin, [715, 955]),
);
const bodyRing = join(
  path(outer, HIP_OUT, FRONT.top, [592, 160]),
  path(outer, FRONT.toe, FRONT.heel, [530, 1018]),
  path(legGap, FRONT.shin, BACK.shin, [675, 823]),
  path(outer, BACK.toe, BACK.heel, [822, 1048]),
  path(tailGap, BACK.calf, HIP_IN, [812, 850]),
);

const TAIL = LIMBS.findIndex((l) => l.name === "tail");
const n = bodyRing.length;
const span = (i, j) => {
  const out = [];
  for (let k = i; ; k = (k + 1) % n) {
    out.push(bodyRing[k]);
    if (k === j) return out;
  }
};
LIMBS.forEach((l, i) => {
  if (i === TAIL) {
    l.chord = [hipIn, hipOut];
    return;
  }
  l.a = nearest(bodyRing, l.from);
  l.b = nearest(bodyRing, l.to);
  l.poly = span(l.a, l.b);
  l.chord = [bodyRing[l.a], bodyRing[l.b]];
  if (l.hinge) {
    const h = nearest(bodyRing, l.hinge), t = nearest(bodyRing, l.throat);
    l.jawPoly = (h - t + n) % n < (t - h + n) % n ? span(t, h) : span(h, t);
    l.hinge = bodyRing[h];
    l.jawChord = [bodyRing[h], bodyRing[t]];
  }
});
// which side of the hip line a point is on: beyond it the tail is rigidly part of the body
const [hx, hy] = [hipOut[0] - hipIn[0], hipOut[1] - hipIn[1]];
const pastHip = (p) => dist(p, hipIn) < 200 && hx * (p[1] - hipIn[1]) - hy * (p[0] - hipIn[0]) <= 0;

// ---------- raster helpers ----------
function fillPolys(polys, value, into) {
  for (let y = 0; y < SIZE; y++) {
    const xs = [];
    for (const p of polys)
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [x1, y1] = p[j], [x2, y2] = p[i], c = y + 0.5;
        if (y1 <= c !== y2 <= c) xs.push(x1 + ((c - y1) / (y2 - y1)) * (x2 - x1));
      }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x + 0.5 < xs[i + 1] && x < SIZE; x++) into[y * SIZE + x] = value;
  }
  return into;
}
const mask = fillPolys(rings, 1, new Uint8Array(SIZE * SIZE));
const limbMap = new Uint8Array(SIZE * SIZE).fill(255);
const jawMap = new Uint8Array(SIZE * SIZE);
LIMBS.forEach((l, i) => {
  if (l.poly) fillPolys([l.poly], i, limbMap);
  if (l.jawPoly) fillPolys([l.jawPoly], 1, jawMap);
});

// exact distance to the nearest empty pixel (Felzenszwalb & Huttenlocher)
function edt(m) {
  const INF = 1e9, g = Float64Array.from(m, (v) => (v ? INF : 0));
  const pass = (off, stride) => {
    const f = new Float64Array(SIZE), v = new Int32Array(SIZE), z = new Float64Array(SIZE + 1);
    for (let q = 0; q < SIZE; q++) f[q] = g[off + q * stride];
    let k = 0;
    z[0] = -INF; z[1] = INF;
    for (let q = 1; q < SIZE; q++) {
      let s;
      do s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (s <= z[k] && --k >= 0);
      v[++k] = q; z[k] = s; z[k + 1] = INF;
    }
    for (let q = 0, i = 0; q < SIZE; q++) {
      while (z[i + 1] < q) i++;
      g[off + q * stride] = (q - v[i]) ** 2 + f[v[i]];
    }
  };
  for (let x = 0; x < SIZE; x++) pass(x, SIZE);
  for (let y = 0; y < SIZE; y++) pass(y * SIZE, 1);
  return g.map(Math.sqrt);
}
const at = (map, x, y) => map[Math.min(SIZE - 1, Math.max(0, y | 0)) * SIZE + Math.min(SIZE - 1, Math.max(0, x | 0))];

// ---------- packing: x*16, y*16 (u16), limb, limb weight, jaw weight, glyph size*16 (u8) ----------
const segDist = (p, [a, b]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
};
function pack(points) {
  const buf = Buffer.alloc(points.length * 8);
  points.forEach(({ p, limb, jaw, size }, i) => {
    const l = LIMBS[limb];
    buf.writeUInt16LE(Math.round(p[0] * 16), i * 8);
    buf.writeUInt16LE(Math.round(p[1] * 16), i * 8 + 2);
    buf[i * 8 + 4] = limb;
    buf[i * 8 + 5] = l ? limb === TAIL && pastHip(p) ? 0 : Math.round(255 * smooth(0, l.fade, segDist(p, l.chord))) : 0;
    buf[i * 8 + 6] = l && jaw ? Math.round(255 * smooth(0, 14, segDist(p, l.jawChord))) : 0;
    buf[i * 8 + 7] = Math.min(255, Math.round((size ?? 0) * 16));
  });
  return buf.toString("base64");
}

function simplify(ring, eps) {
  const keep = new Uint8Array(ring.length);
  const far = ring.reduce((b, p, i) => (dist(p, ring[0]) > dist(ring[b], ring[0]) ? i : b), 0);
  const rec = (i, j) => {
    let best = -1, bd = eps;
    for (let k = i + 1; k < j; k++) {
      const d = segDist(ring[k], [ring[i], ring[j % ring.length]]);
      if (d > bd) { bd = d; best = k; }
    }
    // long straight runs still need points, or they cannot bend
    if (best < 0 && dist(ring[i], ring[j % ring.length]) > 14 && j - i > 1) best = (i + j) >> 1;
    if (best >= 0) { keep[best] = 1; rec(i, best); rec(best, j); }
  };
  keep[0] = keep[far] = 1;
  rec(0, far); rec(far, ring.length);
  return ring.map((p, i) => ({ p, i })).filter(({ i }) => keep[i]);
}
const shapes = [
  { ring: tailRing, limbAt: () => TAIL },
  { ring: bodyRing, limbAt: (i) => LIMBS.findIndex((l, k) => k !== TAIL && (i - l.a + n) % n <= (l.b - l.a + n) % n) },
];
const outlines = shapes.map(({ ring, limbAt }) =>
  simplify(ring, 0.35).map(({ p, i }) => {
    const limb = limbAt(i);
    return { p, limb: limb < 0 ? 255 : limb, jaw: !!LIMBS[limb]?.jawPoly?.includes(p) };
  }));

// ---------- bits ----------
let seed = 7;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const CELL = 12, cols = Math.ceil(SIZE / CELL);
/** Coarse bits first, fine ones after, so drawing only the first `coarse` still covers the whole shape. */
function bitsFor(ring, limbOf, share) {
  const depth = edt(fillPolys([ring], 1, new Uint8Array(SIZE * SIZE)));
  const bits = [], grid = Array.from({ length: cols * cols }, () => []);
  const clear = (x, y, r) => {
    const cx = (x / CELL) | 0, cy = (y / CELL) | 0, k = Math.ceil(r / CELL);
    for (let j = Math.max(0, cy - k); j <= Math.min(cols - 1, cy + k); j++)
      for (let i = Math.max(0, cx - k); i <= Math.min(cols - 1, cx + k); i++)
        for (const b of grid[j * cols + i]) if (Math.hypot(b.p[0] - x, b.p[1] - y) < r) return false;
    return true;
  };
  const add = (x, y, size) => {
    const limb = limbOf(x, y);
    const b = { p: [x, y], limb, jaw: limb !== TAIL && !!at(jawMap, x, y), size };
    bits.push(b);
    grid[((y / CELL) | 0) * cols + ((x / CELL) | 0)].push(b);
  };
  const scatter = (k, tries) => {
    let carry = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], len = dist(a, b);
      if (!len) continue;
      for (carry += len; carry >= 1; carry -= 1)
        for (const s of [1, -1]) {
          const x = a[0] - (s * (b[1] - a[1]) / len) * 2.4, y = a[1] + (s * (b[0] - a[0]) / len) * 2.4;
          const d = at(depth, x, y);
          if (d >= 1 && d < 4 && clear(x, y, 4.6 * k)) add(x, y, 7.4);
        }
    }
    for (let i = 0; i < tries * share; i++) {
      const x = rand() * SIZE, y = rand() * SIZE, d = at(depth, x, y);
      if (d < 4) continue;
      const r = 4.3 + 3 * smooth(8, 80, d);
      if (clear(x, y, r * k)) add(x, y, r * 1.6);
    }
  };
  scatter(1.55, 400000);
  const coarse = bits.length;
  scatter(1, 900000);
  return { bits, coarse };
}
const layers = [
  bitsFor(tailRing, () => TAIL, 1),
  bitsFor(bodyRing, (x, y) => at(limbMap, x, y), 1),
];
const bits = layers.flatMap((l) => l.bits);

// ---------- check: does the simplified outline still match the logo? ----------
const again = new Uint8Array(SIZE * SIZE);
for (const o of outlines) fillPolys([o.map((v) => v.p)], 1, again);
let inter = 0, union = 0;
for (let i = 0; i < mask.length; i++) { inter += mask[i] & again[i]; union += mask[i] | again[i]; }

const round = (p) => p.map((v) => Math.round(v * 10) / 10);
const rig = {
  size: SIZE,
  limbs: LIMBS.map(({ name, joints, tip, hinge, throat, chord }) => ({
    name, joints, tip, ...(hinge && { hinge: round(hinge), throat, chord: chord.map(round) }),
  })),
  // back to front
  layers: layers.map((l, i) => ({ outline: outlines[i].length, bits: l.bits.length, coarse: l.coarse })),
  outline: pack(outlines.flat()),
  bits: pack(bits),
};
writeFileSync("components/hydra/hydra-rig.json", JSON.stringify(rig));

const f1 = (v) => v.toFixed(1);
const d = (ring) => "M" + ring.map(({ p }) => `${f1(p[0])} ${f1(p[1])}`).join("L") + "Z";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="140 130 876 936"><path fill="#dff8fe" fill-rule="evenodd" d="${rings.map((r) => d(simplify(r, 0.35))).join("")}"/></svg>\n`;
writeFileSync("public/logo.svg", svg);
// the favicon carries its own black, or it would vanish on a light tab bar
writeFileSync("app/icon.svg", svg.replace("140 130 876 936", "60 80 1036 1036").replace("<path", '<rect x="60" y="80" width="1036" height="1036" rx="200"/><path'));

console.log({ layers: rig.layers, outlineIoU: (inter / union).toFixed(5) });
