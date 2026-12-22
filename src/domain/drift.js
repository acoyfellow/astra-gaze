// Trusted-click-only online angular drift compensator. Pure ESM.
import { panelPxToAnglesDeg, anglesDegToPanelPx } from "./projection.js";

export class DriftCompensator {
  constructor(display) {
    this.display = display;
    this.biasDeg = [0, 0];
    this.pending = []; // [{ errX, errY, targetX, targetY }]
    this.frozen = false;
  }

  apply(px, py) {
    if (this.biasDeg[0] === 0 && this.biasDeg[1] === 0) return [px, py];
    const [ax, ay] = panelPxToAnglesDeg(px, py, this.display);
    return anglesDegToPanelPx(ax + this.biasDeg[0], ay + this.biasDeg[1], this.display);
  }

  // Only call with a TRUSTED physical mouse click or independently confirmed small target!
  recordTrustedAnchor(predPx, targetPx, source = "physical_click") {
    if (this.frozen || source !== "physical_click") return false;
    const [pax, pay] = panelPxToAnglesDeg(predPx[0], predPx[1], this.display);
    const [tax, tay] = panelPxToAnglesDeg(targetPx[0], targetPx[1], this.display);
    const ex = tax - (pax + this.biasDeg[0]);
    const ey = tay - (pay + this.biasDeg[1]);
    const mag = Math.hypot(ex, ey);
    if (mag > 1.0) return false; // reject outliers > 1 deg

    // Require 3 consistent residuals at distinct targets
    const distinct = this.pending.every((p) => Math.hypot(p.targetX - targetPx[0], p.targetY - targetPx[1]) > 40);
    if (!distinct) return false;
    this.pending.push({ ex, ey, targetX: targetPx[0], targetY: targetPx[1] });
    if (this.pending.length < 3) return false;

    const mx = this.pending.reduce((a, p) => a + p.ex, 0) / this.pending.length;
    const my = this.pending.reduce((a, p) => a + p.ey, 0) / this.pending.length;
    const stepMag = Math.hypot(mx, my);
    const clip = stepMag > 0.4 ? 0.4 / stepMag : 1;
    let nx = this.biasDeg[0] + 0.05 * mx * clip;
    let ny = this.biasDeg[1] + 0.05 * my * clip;
    const norm = Math.hypot(nx, ny);
    if (norm > 0.6) { nx *= 0.6 / norm; ny *= 0.6 / norm; }
    this.biasDeg = [nx, ny];
    this.pending = [];
    return true;
  }
}
