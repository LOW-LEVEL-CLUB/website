import type { Drive, Pose } from "./pose";
import { BURST_TIME } from "./renderer";
import { HEADS } from "./rig";

/** How the hydra behaves once the intro is over: which head is chosen, and which are bursting. */
export class Reactions {
  active = -1;
  /** Seconds since each head burst, negative if whole. */
  readonly bursts = new Float32Array(HEADS).fill(-1);
  private grown = new Float32Array(HEADS).fill(9); // seconds since each head began to grow back

  burst(i: number) {
    if (this.bursts[i] < 0 && this.grown[i] > 0.6) this.bursts[i] = 0;
  }

  reset() {
    this.active = -1;
    this.bursts.fill(-1);
    this.grown.fill(9);
  }

  /** `settled` once the intro has let go of the body entirely. */
  step(dt: number, d: Drive, pose: Pose, settled: boolean) {
    let hurt = -1; // a head that has just been lost
    for (let i = 0; i < HEADS; i++) {
      this.grown[i] += dt;
      if (this.bursts[i] < 0) continue;
      this.bursts[i] += dt;
      if (this.bursts[i] < 0.55) hurt = i;
      if (this.bursts[i] > BURST_TIME) {
        this.bursts[i] = -1;
        this.grown[i] = 0;
        pose.cut(i);
      }
    }
    if (settled) {
      d.aim = 1;
      d.freq = 11;
      d.damp = 0.62;
    } // until then the intro keeps its stiff springs, so skipping it lands at once
    if (this.active >= 0 || hurt >= 0) d.aim = Math.min(d.aim, 0.08); // give the chosen head room
    for (let i = 0; i < HEADS; i++) {
      const whole = this.bursts[i] < 0;
      const newborn = this.grown[i] < 1;
      d.grow[i] = 1;
      d.lunge[i] = 0;
      d.jaw[i] = 0;
      if (hurt >= 0 && hurt !== i) {
        d.lunge[i] = -0.7; // the others recoil and scream
        d.jaw[i] = 1;
      } else if (whole && newborn) {
        d.jaw[i] = this.grown[i] < 0.3 ? -0.6 : 1.3;
        d.lunge[i] = this.grown[i] < 0.3 ? 0 : 0.8;
      } else if (this.active === i) {
        d.lunge[i] = 1.25;
        d.jaw[i] = 1;
      } else if (this.active >= 0) d.lunge[i] = -0.45;
    }
  }
}
