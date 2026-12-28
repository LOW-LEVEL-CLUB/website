import { BONES, CHORDS, HEADS, LAYERS, STRIDE, buildBits, buildOutline } from "./rig";
import { GATHER, GATHER_SPAN, ROAR } from "./intro";

export const BURST_TIME = 1.3; // seconds until the last bit of a burst head is gone
const PART = 78; // how far around the pointer bits are pushed aside, in logo pixels

const HEAD = `#version 300 es
precision highp float;
uniform vec4 uBones[${BONES * 2}];
uniform vec4 uView; // world -> clip: scale xy, offset zw
uniform float uTime;
vec2 bone(float b, vec2 p) {
  int i = int(b + .5) * 2;
  vec4 m = uBones[i];
  return m.xy * p.x + m.zw * p.y + uBones[i + 1].xy;
}
// With heads missing, the shoulders draw in around the middle neck. Mirrors slope() in pose.ts.
uniform float uSlim;
uniform vec4 uChord[${HEADS}]; // where each neck joins the body
uniform float uRoot[${HEADS}]; // how much of each neck's root is out, 0 = shoulder is smooth there
float squeeze(float y) { return uSlim * .62 * (1. - smoothstep(500., 720., y)); }
vec2 slim(vec2 p) {
  float d = p.x - 592., by = max(0., abs(d) - 38.) * squeeze(p.y);
  return p + vec2(-sign(d) * by, by * .85); // in and down, so they fall away from the neck
}
vec2 skin(vec2 p, float limb, vec4 b, vec4 w) {
  vec2 body = p;
  if (limb > -.5 && limb < ${HEADS}. - .5) {
    int i = int(limb + .5);
    vec2 a = uChord[i].xy, ab = uChord[i].zw - a;
    body = mix(a + ab * clamp(dot(p - a, ab) / dot(ab, ab), 0., 1.), p, uRoot[i]);
  }
  if (limb < -.5) return bone(b.x, slim(p)) * w.x + bone(b.y, slim(p)) * w.y;
  return bone(b.x, p) * w.x + bone(b.y, p) * w.y + bone(b.z, p) * w.z + bone(b.w, slim(body)) * w.w;
}
vec4 clip(vec2 p) { return vec4(p * uView.xy + uView.zw, 0., 1.); }
`;

const FILL_VS = `${HEAD}
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aInfo;
layout(location=2) in vec4 aBone;
layout(location=3) in vec4 aWeight;
void main() { gl_Position = clip(skin(aPos, aInfo.y, aBone, aWeight)); }`;

const MASK_FS = `#version 300 es
precision highp float;
uniform float uSolid;
uniform vec4 uHole; // where the pointer parts the bits, in device pixels: xy, radius, strength
out vec4 o;
void main() {
  float gap = 1. - smoothstep(.6, .95, distance(gl_FragCoord.xy, uHole.xy) / uHole.z);
  o = vec4(0., 0., 0., uSolid * (1. - gap * uHole.w));
}`;

const QUAD_VS = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

const BIT_VS = `${HEAD}
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aInfo; // size, limb, along, side
layout(location=2) in vec4 aBone;
layout(location=3) in vec4 aWeight;
layout(location=4) in vec4 aSeed;
uniform float uPx;      // device pixels per world unit
uniform float uSize;    // glyph scale for the current bit count
uniform float uIntro;   // seconds into the intro
uniform vec4 uBounds;   // visible world rect: x0 y0 x1 y1
uniform vec3 uPointer;  // xy, strength
uniform float uBurst[${HEADS}]; // per head, seconds since it burst, negative if whole
uniform vec2 uFine;     // index of the first fine bit, and what share of bits come before it
uniform float uLoose;   // 0: draw settled bits (clipped to the outline), 1: draw bits in flight
out vec4 vColor;
flat out float vGlyph;
const vec3 ICE = vec3(.875, .973, .996);
const vec3 GREEN = vec3(.106, .42, .16);
void main() {
  vec2 home = skin(aPos, aInfo.y, aBone, aWeight);
  vec2 span = uBounds.zw - uBounds.xy;
  vec2 rain = uBounds.xy + span * vec2(aSeed.x, fract(aSeed.y + uTime * .025 * (1. + aSeed.z)));

  // lower bits land first, so the beast builds up from its feet
  float start = ${GATHER.toFixed(2)} + ${(GATHER_SPAN - 0.42).toFixed(2)} * clamp(.75 * (1. - aPos.y / 1100.) + .4 * aSeed.w, 0., 1.);
  float q = clamp((uIntro - start) / .42, 0., 1.);
  float e = q * q * (3. - 2. * q);
  vec2 way = home - rain;
  vec2 p = mix(rain, home, e) + vec2(-way.y, way.x) * .28 * sin(3.14159 * e) * (aSeed.z - .3);

  // the roar rattles the bits
  float roar = smoothstep(${ROAR.toFixed(2)}, ${(ROAR + 0.08).toFixed(2)}, uIntro) * (1. - smoothstep(${(ROAR + 0.2).toFixed(2)}, ${(ROAR + 0.5).toFixed(2)}, uIntro));
  p += (vec2(fract(aSeed.x * 91.7 + uTime * 23.), fract(aSeed.y * 57.3 + uTime * 29.)) - .5) * 6. * roar;

  // the pointer parts them
  vec2 away = p - uPointer.xy;
  float d = length(away), f = max(0., 1. - d / ${PART.toFixed(1)});
  p += away / max(d, 1.) * f * f * 58. * (.35 + aSeed.w) * uPointer.z * e;

  // a burst runs from the snout down to the shoulder
  float gone = -1.;
  if (aInfo.y > -.5 && aInfo.y < ${HEADS}. - .5) {
    float since = uBurst[int(aInfo.y + .5)];
    if (since >= 0.) gone = since - (1. - aInfo.z) * .24;
  }
  if (gone > 0.) {
    float a = aSeed.x * 6.283, push = 1. - exp(-3.2 * gone);
    vec2 out_ = normalize(home - vec2(592., 600.));
    p += (vec2(cos(a), sin(a)) * (30. + 230. * aSeed.w) + out_ * 130. * aSeed.y) * push + vec2(0., 330. * gone * gone);
  }

  bool loose = q < 1. || roar > 0. || f * uPointer.z > .02 || gone > 0.;
  if (loose != (uLoose > .5)) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  gl_Position = clip(p);
  vec4 m = uBones[int(aBone.x + .5) * 2];
  vec2 n = uBones[int(aBone.y + .5) * 2].xy;
  float area = abs(m.x * m.w - m.y * m.z), limb = sqrt(area); // glyphs shrink and grow with their limb
  gl_PointSize = max(2.5, aInfo.x * uSize * uPx * limb * mix(1.5, 1., e));
  float early = step(aSeed.w, .07) * .8;
  vColor = vec4(mix(GREEN, ICE, smoothstep(.45, 1., q)), mix(early * smoothstep(0., .3, uIntro), 1., smoothstep(0., .25, q)));
  vColor.a *= mix(1., .8 + .2 * aSeed.z, e);
  // Where the body is squeezed or bent, its bits crowd together: keep only as many as the space has room for.
  float keep = 1.;
  if (aInfo.y < -.5) {
    if (abs(aPos.x - 592.) > 38.) keep -= squeeze(aPos.y);
  } else {
    float bent = (m.x * n.y - m.y * n.x) / max(length(m.xy) * length(n), .01); // turn from this bone to the next
    keep = clamp(1. - aInfo.w * bent * (aBone.y > aBone.x ? 1. : -1.), .3, 1.) * smoothstep(.12, .6, area);
  }
  // fine bits go first: the coarse ones are evenly spread on their own
  float rank = fract(aSeed.x * 17.);
  rank = float(gl_VertexID) < uFine.x ? rank * uFine.y : mix(uFine.y, 1., rank);
  vColor.a *= clamp((keep - rank) * 8. + 1., 0., 1.) * step(.02, keep);
  if (gone > 0.) {
    vColor.rgb = mix(ICE, vec3(.3, .75, .4), smoothstep(.15, .7, gone));
    vColor.a *= 1. - smoothstep(.4, 1., gone + aSeed.z * .25);
  }
  vGlyph = step(.5, fract(aSeed.z * 7.31 + floor(uTime * .35 + aSeed.x * 40.) * .618 * step(.7, aSeed.y)));
}`;

const RAIN_VS = `${HEAD}
layout(location=0) in vec4 aSeed; // x y size speed
uniform float uPx, uShock, uIntro;
uniform vec4 uBounds;
out vec4 vColor;
flat out float vGlyph;
void main() {
  vec2 span = uBounds.zw - uBounds.xy;
  float y = fract(aSeed.y + uTime * .012 * (.4 + aSeed.w));
  vec2 p = uBounds.xy + span * vec2(aSeed.x, y * 1.06 - .03);
  vec2 from = p - vec2(590., 470.);
  float d = length(from), ring = uShock * 2300.;
  float hit = exp(-pow((d - ring) / 150., 2.)) * exp(-uShock * 2.4) * step(.0001, uShock);
  p += from / max(d, 1.) * hit * 170.;
  gl_Position = clip(p);
  gl_PointSize = max(3., aSeed.z * uPx);
  float fade = smoothstep(0., .5, uIntro) * smoothstep(0., .08, y) * smoothstep(1., .85, y);
  vColor = vec4(mix(vec3(.106, .27, .122), vec3(.35, .8, .45), hit), fade * (.35 + .6 * aSeed.w));
  vGlyph = step(.5, fract(aSeed.w * 13.7 + floor(uTime * .2 + aSeed.x * 9.) * .618));
}`;

const GLYPH_FS = `#version 300 es
precision mediump float;
uniform sampler2D uAtlas;
in vec4 vColor;
flat in float vGlyph;
out vec4 o;
void main() {
  // small glyphs blur towards grey, so lift them back up
  float a = min(1., texture(uAtlas, vec2((gl_PointCoord.x + vGlyph) * .5, gl_PointCoord.y), -.6).r * 1.35) * vColor.a;
  o = vec4(vColor.rgb * a, a);
}`;

export type Frame = {
  time: number;
  intro: number;
  bones: Float32Array;
  slim: number;
  roots: Float32Array;
  bursts: Float32Array;
  pointer: { x: number; y: number; k: number };
};
export type View = { width: number; height: number; dpr: number; scale: number; x: number; y: number };

export class Renderer {
  private gl: WebGL2RenderingContext;
  private programs: Record<"fill" | "quad" | "bits" | "rain", { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }>;
  private vaos: Record<"fill" | "bits" | "rain", WebGLVertexArrayObject>;
  private packed = new Float32Array(BONES * 8);
  private readonly coarseSize: number;
  /** Draw fewer, larger bits. */
  coarse = false;
  rain = 420;

  constructor(canvas: HTMLCanvasElement, font: string) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, stencil: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;

    const link = (vs: string, fs: string) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      const cache = new Map<string, WebGLUniformLocation | null>();
      return {
        p,
        u: (n: string) => {
          if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n));
          return cache.get(n)!;
        },
      };
    };
    this.programs = {
      fill: link(FILL_VS, MASK_FS), quad: link(QUAD_VS, MASK_FS), bits: link(BIT_VS, GLYPH_FS), rain: link(RAIN_VS, GLYPH_FS),
    };

    const attr = (loc: number, size: number, stride: number, offset: number) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
    };
    const upload = (d: Float32Array) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    };
    const seeds = (n: number, f: (v: number, i: number) => number) => Float32Array.from({ length: n * 4 }, (_, i) => f(Math.random(), i % 4));
    const skinned = () => { attr(0, 2, STRIDE, 0); attr(1, 4, STRIDE, 2); attr(2, 4, STRIDE, 6); attr(3, 4, STRIDE, 10); };

    const bits = buildBits();
    // how much larger coarse bits must be to cover the same area
    let all = 0, few = 0, at = 0;
    for (const l of LAYERS)
      for (let i = 0; i < l.bits; i++, at++) {
        const area = bits[at * STRIDE + 2] ** 2;
        all += area;
        if (i < l.coarse) few += area;
      }
    this.coarseSize = Math.sqrt(all / few);

    const vao = (fn: () => void) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      fn();
      return v;
    };
    this.vaos = {
      fill: vao(() => { upload(buildOutline()); skinned(); }),
      bits: vao(() => { upload(bits); skinned(); upload(seeds(at, (v) => v)); attr(4, 4, 4, 0); }),
      rain: vao(() => { upload(seeds(1200, (v, i) => (i === 2 ? 9 + 13 * v * v : v))); attr(0, 4, 4, 0); }),
    };
    gl.bindVertexArray(null);

    const atlas = document.createElement("canvas");
    atlas.width = 128; atlas.height = 64;
    const c = atlas.getContext("2d")!;
    c.fillRect(0, 0, 128, 64);
    c.fillStyle = "#fff";
    c.font = `700 76px ${font}`;
    c.textAlign = "center";
    for (const [i, g] of ["0", "1"].entries()) {
      const b = c.measureText(g);
      c.fillText(g, 32 + 64 * i, 32 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, atlas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  draw(v: View, f: Frame) {
    const { gl, programs: P, vaos } = this;
    const k = v.scale * v.dpr;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    for (let b = 0; b < BONES; b++) {
      this.packed.set(f.bones.subarray(b * 6, b * 6 + 4), b * 8);
      this.packed.set(f.bones.subarray(b * 6 + 4, b * 6 + 6), b * 8 + 4);
    }
    const bounds = [-v.x / v.scale, -v.y / v.scale, (v.width - v.x) / v.scale, (v.height - v.y) / v.scale] as const;
    const bind = (p: (typeof P)["fill"]) => {
      gl.useProgram(p.p);
      gl.uniform4fv(p.u("uBones"), this.packed);
      gl.uniform4f(p.u("uView"), (2 * v.scale) / v.width, (-2 * v.scale) / v.height, (2 * v.x) / v.width - 1, 1 - (2 * v.y) / v.height);
      gl.uniform1f(p.u("uTime"), f.time % 3600);
      gl.uniform1f(p.u("uIntro"), f.intro);
      gl.uniform1f(p.u("uPx"), k);
      gl.uniform1f(p.u("uSlim"), f.slim);
      gl.uniform1fv(p.u("uRoot"), f.roots);
      gl.uniform4fv(p.u("uChord"), CHORDS);
      gl.uniform4f(p.u("uBounds"), ...bounds);
    };

    gl.enable(gl.BLEND);
    bind(P.rain);
    gl.uniform1f(P.rain.u("uShock"), Math.max(0, f.intro - ROAR));
    gl.bindVertexArray(vaos.rain);
    gl.drawArrays(gl.POINTS, 0, this.rain);

    const solid = Math.min(1, Math.max(0, (f.intro - GATHER - 0.35) / 0.5));
    let outline = 0, first = 0;
    for (const layer of LAYERS) {
      // Black out the moving outline: unseen on a black page, but it hides the rain and the tail behind the body.
      // Counting windings in the stencil copes with necks that cross.
      gl.clear(gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.STENCIL_TEST);
      gl.colorMask(false, false, false, false);
      gl.stencilFunc(gl.ALWAYS, 0, 255);
      gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP);
      gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
      bind(P.fill);
      gl.bindVertexArray(vaos.fill);
      gl.drawArrays(gl.TRIANGLE_FAN, outline, layer.outline);
      gl.colorMask(true, true, true, true);
      gl.stencilFunc(gl.NOTEQUAL, 0, 255);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      gl.useProgram(P.quad.p);
      gl.uniform1f(P.quad.u("uSolid"), solid);
      gl.uniform4f(P.quad.u("uHole"), (f.pointer.x * v.scale + v.x) * v.dpr, (v.height - f.pointer.y * v.scale - v.y) * v.dpr, PART * k, f.pointer.k);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      bind(P.bits);
      gl.uniform1f(P.bits.u("uSize"), this.coarse ? this.coarseSize : 1);
      gl.uniform3f(P.bits.u("uPointer"), f.pointer.x, f.pointer.y, f.pointer.k);
      gl.bindVertexArray(vaos.bits);
      gl.uniform1fv(P.bits.u("uBurst"), f.bursts);
      const count = this.coarse ? layer.coarse : layer.bits;
      gl.uniform2f(P.bits.u("uFine"), first + layer.coarse, this.coarse ? 1 : layer.coarse / layer.bits);
      gl.uniform1f(P.bits.u("uLoose"), 0);
      gl.drawArrays(gl.POINTS, first, count);
      gl.disable(gl.STENCIL_TEST);
      gl.uniform1f(P.bits.u("uLoose"), 1);
      gl.drawArrays(gl.POINTS, first, count);
      outline += layer.outline;
      first += layer.bits;
    }
  }

  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
