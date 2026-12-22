#!/usr/bin/env node
// Astra-contract falsifiable benchmark (32 seeds, independent forward simulator).
import { performance } from "node:perf_hooks";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  defaultDisplay,
  calibrationTargets,
  fitCalibration,
  predictGaze,
  panelPxToWorldMm,
  angleDeg,
  sub,
  median,
  percentile,
  GazeController,
  DriftCompensator,
  IntentDetector,
  simulateSample,
  createSeededSubject
} from "../src/domain/index.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const display = defaultDisplay();
const SEEDS = 32;
const DT = 1 / 60;

const perSeed = [];
let maxSeedDegRmse = 0;
let maxSeedPxRmse = 0;
let maxSeedP95JitterPx = 0;
let minValidCoverage = 1;

for (let seed = 1; seed <= SEEDS; seed++) {
  const subj = createSeededSubject(seed);
  const { rng, trueKappaLeft, trueKappaRight } = subj;

  // 1. 9-point calibration with slight head-pose diversity (15 frames per target)
  const calTargets = calibrationTargets(display);
  const calSamples = [];
  for (const tgt of calTargets) {
    const poseBase = {
      yawDeg: (rng() * 12 - 6),
      pitchDeg: (rng() * 8 - 4),
      rollDeg: (rng() * 4 - 2),
      t: [(rng() * 30 - 15), (rng() * 20 - 10), 600 + (rng() * 40 - 20)]
    };
    for (let f = 0; f < 15; f++) {
      const s = simulateSample({
        rng, display, targetPx: tgt.px, targetPy: tgt.py,
        trueKappaLeft, trueKappaRight, poseTrue: poseBase
      });
      if (s) calSamples.push(s);
    }
  }
  const model = fitCalibration(calSamples, display);
  const ctrl = new GazeController(display, { sigmaDeg: model.sigmaDeg });

  // 2. 60 held-out 600 ms fixations (36 frames @ 60 Hz) under dynamic pose:
  //    yaw +-15 deg, pitch +-10 deg, roll +-8 deg, XY +-40 mm, depth +-60 mm
  let sqPx = 0, sqDeg = 0, scored = 0, valid = 0, total = 0;
  const jitterRads = [];
  let tSec = 0;

  for (let fx = 0; fx < 60; fx++) {
    const tx = (0.08 + rng() * 0.84) * display.widthPx;
    const ty = (0.08 + rng() * 0.84) * display.heightPx;
    const poseTrue = {
      yawDeg: rng() * 30 - 15,
      pitchDeg: rng() * 20 - 10,
      rollDeg: rng() * 16 - 8,
      t: [rng() * 80 - 40, rng() * 80 - 40, 600 + (rng() * 120 - 60)]
    };
    const fixPtsX = [], fixPtsY = [];
    for (let f = 0; f < 36; f++) {
      tSec += DT;
      const s = simulateSample({
        rng, display, targetPx: tx, targetPy: ty,
        trueKappaLeft, trueKappaRight, poseTrue
      });
      const pred = s ? predictGaze(s, model, display) : null;
      const out = ctrl.update(pred ? [pred.px, pred.py] : null, tSec);
      if (f >= 6) { // after 100 ms settling
        total++;
        if (s && pred) valid++;
        if (out) {
          const ePx = Math.hypot(out.px - tx, out.py - ty);
          const eyeOrigin = s ? s._trueEyeMidMm : [0, 0, 600];
          const trueRay = sub(panelPxToWorldMm(tx, ty, display), eyeOrigin);
          const predRay = sub(panelPxToWorldMm(out.px, out.py, display), eyeOrigin);
          const eDeg = angleDeg(trueRay, predRay);
          sqPx += ePx * ePx;
          sqDeg += eDeg * eDeg;
          scored++;
          if (f >= 14) { // after lock settling
            fixPtsX.push(out.px);
            fixPtsY.push(out.py);
          }
        }
      }
    }
    if (fixPtsX.length >= 4) {
      const mx = median(fixPtsX), my = median(fixPtsY);
      for (let i = 0; i < fixPtsX.length; i++) {
        jitterRads.push(Math.hypot(fixPtsX[i] - mx, fixPtsY[i] - my));
      }
    }
  }

  const pxRmse = Math.sqrt(sqPx / scored);
  const degRmse = Math.sqrt(sqDeg / scored);
  const p95JitterPx = percentile(jitterRads, 0.95);
  const coverage = valid / total;
  if (degRmse > maxSeedDegRmse) maxSeedDegRmse = degRmse;
  if (pxRmse > maxSeedPxRmse) maxSeedPxRmse = pxRmse;
  if (p95JitterPx > maxSeedP95JitterPx) maxSeedP95JitterPx = p95JitterPx;
  if (coverage < minValidCoverage) minValidCoverage = coverage;
  perSeed.push({ seed, degRmse: +degRmse.toFixed(4), pxRmse: +pxRmse.toFixed(2), p95JitterPx: +p95JitterPx.toFixed(2), coverage: +coverage.toFixed(4) });
}

// 3. Saccade step response test (2, 5, 10 deg steps at 120 Hz: first sample reaches >= 90%)
let stepPasses = 0, stepTotal = 0;
for (const stepDeg of [2, 5, 10]) {
  for (let trial = 0; trial < 50; trial++) {
    stepTotal++;
    const ctrl = new GazeController(display, { sigmaDeg: 0.10 });
    const dt120 = 1 / 120;
    let t = 0;
    // Settle at center
    for (let i = 0; i < 20; i++) { t += dt120; ctrl.update([960, 540], t); }
    const ang = (trial / 50) * Math.PI * 2;
    const stepPx = Math.tan(stepDeg * Math.PI / 180) * 600 * (display.widthPx / display.widthMm);
    const tx = 960 + Math.cos(ang) * stepPx;
    const ty = 540 + Math.sin(ang) * stepPx;
    t += dt120;
    const first = ctrl.update([tx, ty], t);
    const reached = Math.hypot(first.px - 960, first.py - 540) / Math.hypot(tx - 960, ty - 540);
    if (reached >= 0.90) stepPasses++;
  }
}

// 4. Blink / face-loss false-click test (1,000 ordinary bilateral blinks + drops -> 0 clicks)
let falseClicks = 0;
const intent = new IntentDetector();
let ti = 0;
for (let i = 0; i < 1000; i++) {
  // Open -> bilateral blink (150-350 ms) -> open
  for (let f = 0; f < 5; f++) { ti += DT; if (intent.update({ tSec: ti, leftBlink: 0.05, rightBlink: 0.05, faceValid: true, pointerPx: [960, 540] }).clicked) falseClicks++; }
  const blinkFrames = 9 + (i % 12);
  for (let f = 0; f < blinkFrames; f++) { ti += DT; if (intent.update({ tSec: ti, leftBlink: 0.92, rightBlink: 0.90, faceValid: true, pointerPx: [960, 540] }).clicked) falseClicks++; }
  for (let f = 0; f < 5; f++) { ti += DT; if (intent.update({ tSec: ti, leftBlink: 0.05, rightBlink: 0.05, faceValid: i % 7 !== 0, pointerPx: [960, 540] }).clicked) falseClicks++; }
}

// 5. Hot-loop compute latency (20,000 frames: predictGaze + drift + GazeController.update)
const subj0 = createSeededSubject(1);
const calS = calibrationTargets(display).flatMap((tgt) =>
  Array.from({ length: 12 }, () => simulateSample({
    rng: subj0.rng, display, targetPx: tgt.px, targetPy: tgt.py,
    trueKappaLeft: subj0.trueKappaLeft, trueKappaRight: subj0.trueKappaRight,
    poseTrue: { yawDeg: 0, pitchDeg: 0, rollDeg: 0, t: [0, 0, 600] }, missingRate: 0
  }))
);
const model0 = fitCalibration(calS, display);
const ctrl0 = new GazeController(display, { sigmaDeg: model0.sigmaDeg });
const drift0 = new DriftCompensator(display);
const sample0 = calS[0];
const timesMs = [];
for (let i = 0; i < 2000; i++) {
  const p = predictGaze(sample0, model0, display);
  const d = drift0.apply(p.px, p.py);
  ctrl0.update(d, i * DT);
}
for (let i = 0; i < 20000; i++) {
  const t0 = performance.now();
  const p = predictGaze(sample0, model0, display);
  const d = drift0.apply(p.px, p.py);
  ctrl0.update(d, (i + 2000) * DT);
  timesMs.push(performance.now() - t0);
}
const p50ComputeMs = +percentile(timesMs, 0.5).toFixed(4);
const p99ComputeMs = +percentile(timesMs, 0.99).toFixed(4);

const summary = {
  schema: "astra-gaze.bench.v1",
  at: new Date().toISOString(),
  node: process.version,
  seeds: SEEDS,
  maxSeedDegRmse: +maxSeedDegRmse.toFixed(4),
  maxSeedPxRmse: +maxSeedPxRmse.toFixed(2),
  maxSeedP95JitterPx: +maxSeedP95JitterPx.toFixed(2),
  minValidCoverage: +minValidCoverage.toFixed(4),
  saccadeStepPass: `${stepPasses}/${stepTotal}`,
  blinkFalseClicks: falseClicks,
  computeP50Ms: p50ComputeMs,
  computeP99Ms: p99ComputeMs,
  passed:
    maxSeedDegRmse < 0.5 &&
    maxSeedPxRmse < 15.0 &&
    maxSeedP95JitterPx < 3.0 &&
    minValidCoverage >= 0.95 &&
    stepPasses === stepTotal &&
    falseClicks === 0 &&
    p99ComputeMs < 1.0
};

fs.writeFileSync(path.join(ROOT, "proof/last-bench.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary, null, 2));
if (!summary.passed) process.exit(1);
