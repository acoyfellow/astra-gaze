// I-VT saccade classifier + One-Euro angular filter + fixation lock + 8x clutch fine-aim. Pure ESM.
import { median, percentile } from "./math.js";
import { panelPxToAnglesDeg, anglesDegToPanelPx } from "./projection.js";

function alpha(cutoffHz, dtSec) {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / Math.max(1e-4, dtSec));
}

export class GazeController {
  constructor(display, opts = {}) {
    this.display = display;
    this.sigmaDeg = opts.sigmaDeg ?? 0.12;
    this.minCutoff = opts.minCutoff ?? 0.7;
    this.beta = opts.beta ?? 0.35;
    this.dCutoff = opts.dCutoff ?? 5.0;
    this.maxCutoff = opts.maxCutoff ?? 45.0;
    this.saccadeEnterDegPerSec = opts.saccadeEnterDegPerSec ?? 80;
    this.saccadeExitDegPerSec = opts.saccadeExitDegPerSec ?? 35;

    this.state = "init"; // init | fixation | saccade | locked
    this.lastT = null;
    this.prevRaw = null;
    this.y = null;
    this.d = [0, 0];
    this.belowExitStreak = 0;
    this.outsideLockStreak = 0;
    this.lockCenter = null;
    this.window = []; // recent [{ t, ax, ay }]
    this.gapSince = null;
    this.validAfterGap = 0;

    // Clutch 8x loupe fine-aim state
    this.clutchActive = false;
    this.clutchBasePx = null;
    this.clutchHeadStart = null;
    this.finePx = null;
  }

  setSigma(sigmaDeg) {
    this.sigmaDeg = Math.max(0.04, sigmaDeg);
  }

  enterClutch(headYawDeg, headPitchDeg) {
    if (!this.y) return;
    const [px, py] = anglesDegToPanelPx(this.y[0], this.y[1], this.display);
    this.clutchActive = true;
    this.clutchBasePx = [px, py];
    this.finePx = [px, py];
    this.clutchHeadStart = [headYawDeg || 0, headPitchDeg || 0];
  }

  exitClutch() {
    this.clutchActive = false;
    this.clutchBasePx = null;
    this.clutchHeadStart = null;
    this.finePx = null;
  }

  nudgeFine(dxPx, dyPx) {
    if (!this.clutchActive || !this.finePx) return;
    this.finePx = [
      Math.max(0, Math.min(this.display.widthPx, this.finePx[0] + dxPx)),
      Math.max(0, Math.min(this.display.heightPx, this.finePx[1] + dyPx))
    ];
  }

  update(samplePx, tSec, headPose = null) {
    // Clutch fine-aim mode: freeze gaze, map relative head yaw/pitch at 20 px/deg with 0.05 deg deadzone
    if (this.clutchActive && this.clutchBasePx && this.clutchHeadStart) {
      if (headPose) {
        const dyaw = (headPose.yawDeg || 0) - this.clutchHeadStart[0];
        const dpitch = (headPose.pitchDeg || 0) - this.clutchHeadStart[1];
        const effYaw = Math.abs(dyaw) > 0.05 ? dyaw - Math.sign(dyaw) * 0.05 : 0;
        const effPitch = Math.abs(dpitch) > 0.05 ? dpitch - Math.sign(dpitch) * 0.05 : 0;
        this.finePx = [
          Math.max(0, Math.min(this.display.widthPx, this.clutchBasePx[0] + effYaw * 20)),
          Math.max(0, Math.min(this.display.heightPx, this.clutchBasePx[1] - effPitch * 20))
        ];
      }
      return { px: this.finePx[0], py: this.finePx[1], state: "clutch", locked: true, speedDegPerSec: 0 };
    }

    // Missing sample -> hold last output
    if (!samplePx) {
      if (this.gapSince === null) this.gapSince = tSec;
      this.validAfterGap = 0;
      if (!this.y) return null;
      const [px, py] = anglesDegToPanelPx(this.y[0], this.y[1], this.display);
      return { px, py, state: "hold", locked: this.state === "locked", speedDegPerSec: 0 };
    }

    const [ax, ay] = panelPxToAnglesDeg(samplePx[0], samplePx[1], this.display);
    const dt = this.lastT === null ? 1 / 60 : Math.max(1e-4, tSec - this.lastT);

    // Gap recovery (>80 ms gap: reseed after 2 valid samples)
    if (this.gapSince !== null) {
      const gapDur = tSec - this.gapSince;
      this.validAfterGap++;
      if (gapDur > 0.08 && this.validAfterGap >= 2) {
        this.y = [ax, ay];
        this.prevRaw = [ax, ay];
        this.d = [0, 0];
        this.state = "fixation";
        this.lockCenter = null;
        this.window = [{ t: tSec, ax, ay }];
        this.gapSince = null;
        this.lastT = tSec;
        return { px: samplePx[0], py: samplePx[1], state: this.state, locked: false, speedDegPerSec: 0 };
      }
      if (gapDur <= 0.08) this.gapSince = null;
    }

    if (this.y === null || this.prevRaw === null) {
      this.y = [ax, ay];
      this.prevRaw = [ax, ay];
      this.d = [0, 0];
      this.state = "fixation";
      this.lastT = tSec;
      this.window = [{ t: tSec, ax, ay }];
      return { px: samplePx[0], py: samplePx[1], state: this.state, locked: false, speedDegPerSec: 0 };
    }

    const dispDeg = Math.hypot(ax - this.prevRaw[0], ay - this.prevRaw[1]);
    const speedDeg = dispDeg / dt;
    const saccadeDispThresh = Math.max(0.35, 4 * this.sigmaDeg);

    // Immediate saccade bypass (1-sample response!)
    if (speedDeg >= this.saccadeEnterDegPerSec && dispDeg >= saccadeDispThresh) {
      this.state = "saccade";
      this.belowExitStreak = 0;
      this.lockCenter = null;
      this.outsideLockStreak = 0;
      this.y = [ax, ay];
      this.d = [(ax - this.prevRaw[0]) / dt, (ay - this.prevRaw[1]) / dt];
      this.prevRaw = [ax, ay];
      this.lastT = tSec;
      this.window = [{ t: tSec, ax, ay }];
      return { px: samplePx[0], py: samplePx[1], state: "saccade", locked: false, speedDegPerSec: speedDeg };
    }

    if (this.state === "saccade") {
      if (speedDeg <= this.saccadeExitDegPerSec) {
        this.belowExitStreak++;
        if (this.belowExitStreak >= 2) this.state = "fixation";
      } else {
        this.belowExitStreak = 0;
      }
      if (this.state === "saccade") {
        this.y = [ax, ay];
        this.prevRaw = [ax, ay];
        this.lastT = tSec;
        return { px: samplePx[0], py: samplePx[1], state: "saccade", locked: false, speedDegPerSec: speedDeg };
      }
    }

    // One-Euro filter on angular coordinates
    const ad = alpha(this.dCutoff, dt);
    const dx = (ax - this.prevRaw[0]) / dt;
    const dy = (ay - this.prevRaw[1]) / dt;
    this.d = [
      this.d[0] + ad * (dx - this.d[0]),
      this.d[1] + ad * (dy - this.d[1])
    ];
    const dNorm = Math.hypot(this.d[0], this.d[1]);
    const fc = Math.min(this.maxCutoff, this.minCutoff + this.beta * dNorm);
    const a = alpha(fc, dt);
    const shadow = [
      this.y[0] + a * (ax - this.y[0]),
      this.y[1] + a * (ay - this.y[1])
    ];

    this.window.push({ t: tSec, ax, ay });
    while (this.window.length > 2 && tSec - this.window[0].t > 0.10) this.window.shift();

    // Fixation lock (disabled if sigma > 0.25 deg)
    if (this.sigmaDeg <= 0.25) {
      if (this.state === "locked" && this.lockCenter) {
        const distFromLock = Math.hypot(ax - this.lockCenter[0], ay - this.lockCenter[1]);
        const unlockRad = Math.max(0.25, 3 * this.sigmaDeg);
        if (distFromLock > unlockRad) this.outsideLockStreak++;
        else this.outsideLockStreak = 0;

        // Also check coherent movement > 0.1 deg over ~80 ms
        const oldest = this.window[0];
        const wx = this.window.reduce((acc, w) => acc + w.ax, 0) / this.window.length;
        const wy = this.window.reduce((acc, w) => acc + w.ay, 0) / this.window.length;
        const coherentMove = Math.hypot(wx - this.lockCenter[0], wy - this.lockCenter[1]);
        if (this.outsideLockStreak >= 2 || (tSec - oldest.t >= 0.075 && coherentMove > 0.22)) {
          this.state = "fixation";
          this.lockCenter = null;
          this.outsideLockStreak = 0;
          this.y = shadow;
        } else {
          this.y = this.lockCenter;
        }
      } else {
        this.y = shadow;
        const span = this.window.length >= 4 ? tSec - this.window[0].t : 0;
        if (span >= 0.085) {
          const mx = median(this.window.map((w) => w.ax));
          const my = median(this.window.map((w) => w.ay));
          const rads = this.window.map((w) => Math.hypot(w.ax - mx, w.ay - my));
          const p90 = percentile(rads, 0.9);
          const netSpeed = Math.hypot(ax - this.window[0].ax, ay - this.window[0].ay) / span;
          if (p90 <= Math.max(0.22, 2.5 * this.sigmaDeg) && netSpeed < 4.5) {
            this.state = "locked";
            this.lockCenter = [mx, my];
            this.y = this.lockCenter;
          }
        }
      }
    } else {
      this.state = "fixation";
      this.lockCenter = null;
      this.y = shadow;
    }

    this.prevRaw = [ax, ay];
    this.lastT = tSec;
    const [px, py] = anglesDegToPanelPx(this.y[0], this.y[1], this.display);
    return { px, py, state: this.state, locked: this.state === "locked", speedDegPerSec: speedDeg };
  }
}
