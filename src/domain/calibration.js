// 9-point kappa + standardized weighted Ridge calibration. Pure ESM, zero host imports.
import { DEG, RAD, sub, normalize, mat3Vec, mat3T, median, madSigma, fitWeightedRidge } from "./math.js";
import { panelPxToWorldMm, projectEyeRay, fuseBinocular, panelPxToAnglesDeg } from "./projection.js";

// Standard 9-point target grid on {8, 50, 92}%^2
export function calibrationTargets(display) {
  const xs = [0.08, 0.5, 0.92];
  const ys = [0.08, 0.5, 0.92];
  const pts = [];
  for (const y of ys) {
    for (const x of xs) {
      pts.push({ px: x * display.widthPx, py: y * display.heightPx, nx: x, ny: y });
    }
  }
  return pts;
}

// Estimate per-eye kappa (yaw, pitch) in degrees from head-local optical axis vs true head-local target ray
function estimateEyeKappa(samples, eyeKey, display) {
  let ky = 0, kp = 0;
  for (let iter = 0; iter < 3; iter++) {
    const yaws = [], pitches = [];
  for (const s of samples) {
    const eye = s[eyeKey];
    if (!eye || eye.confidence < 0.2) continue;
    const targetW = panelPxToWorldMm(s.targetPx, s.targetPy, display);
    const Rt = mat3T(s.R);
    // True target ray in head frame from eye center
    const eyeWorld = [
      s.R[0] * eye.centerMm[0] + s.R[1] * eye.centerMm[1] + s.R[2] * eye.centerMm[2] + s.t[0],
      s.R[3] * eye.centerMm[0] + s.R[4] * eye.centerMm[1] + s.R[5] * eye.centerMm[2] + s.t[1],
      s.R[6] * eye.centerMm[0] + s.R[7] * eye.centerMm[1] + s.R[8] * eye.centerMm[2] + s.t[2]
    ];
    const trueDirHead = normalize(mat3Vec(Rt, sub(targetW, eyeWorld)));
    const obs = normalize(eye.axis);
    const cy = Math.cos(ky * DEG), sy = Math.sin(ky * DEG), cp = Math.cos(kp * DEG), sp = Math.sin(kp * DEG);
    // Apply current (ky, kp): rotY(ky) * rotX(kp) * obs
    const x1 = obs[0], y1 = cp * obs[1] - sp * obs[2], z1 = sp * obs[1] + cp * obs[2];
    const cur = [cy * x1 + sy * z1, y1, -sy * x1 + cy * z1];
    // Small-angle yaw (around Y, x vs -z) and pitch (around X, y vs -z)
    const trueYaw = Math.atan2(trueDirHead[0], -trueDirHead[2]) * RAD;
    const obsYaw = Math.atan2(cur[0], -cur[2]) * RAD;
    const truePitch = Math.atan2(trueDirHead[1], -trueDirHead[2]) * RAD;
    const obsPitch = Math.atan2(cur[1], -cur[2]) * RAD;
    // rotY(ky): x' = x cos + z sin -> since z < 0, x' ≈ x - ky * |z|, so ky = -(trueYaw - obsYaw)
    yaws.push(-(trueYaw - obsYaw));
    // rotX(kp): y' = y cos - z sin -> since z < 0, y' ≈ y + kp * |z|, so kp = (truePitch - obsPitch)
    pitches.push(truePitch - obsPitch);
  }
    if (yaws.length) ky += median(yaws);
    if (pitches.length) kp += median(pitches);
  }
  return { yawDeg: ky, pitchDeg: kp };
}

function buildFeatureRow(rawPx, rawPy, pose, display) {
  const nx = rawPx / display.widthPx - 0.5;
  const ny = rawPy / display.heightPx - 0.5;
  const yaw = (pose?.yawDeg ?? 0) / 15;
  const pitch = (pose?.pitchDeg ?? 0) / 10;
  const z = Math.max(250, pose?.t?.[2] ?? display.viewingDistMm);
  const tx = (pose?.t?.[0] ?? 0) / z;
  const ty = (pose?.t?.[1] ?? 0) / z;
  const dz = (z - display.viewingDistMm) / display.viewingDistMm;
  return [1, nx, ny, yaw, pitch, tx, ty, dz];
}

// Fit complete 3D-kappa + residual Ridge calibration model
export function fitCalibration(samples, display) {
  const kappaLeft = estimateEyeKappa(samples, "left", display);
  const kappaRight = estimateEyeKappa(samples, "right", display);

  // Project all samples with frozen kappa and gather residuals
  const rowsX = [], resX = [], resY = [], angResX = [], angResY = [];
  for (const s of samples) {
    const l = s.left ? projectEyeRay({ R: s.R, t: s.t, centerMm: s.left.centerMm, axis: s.left.axis, kappaYawDeg: kappaLeft.yawDeg, kappaPitchDeg: kappaLeft.pitchDeg, display }) : null;
    const r = s.right ? projectEyeRay({ R: s.R, t: s.t, centerMm: s.right.centerMm, axis: s.right.axis, kappaYawDeg: kappaRight.yawDeg, kappaPitchDeg: kappaRight.pitchDeg, display }) : null;
    const fused = fuseBinocular(l, r, s.left?.confidence ?? 0, s.right?.confidence ?? 0);
    if (!fused) continue;
    rowsX.push(buildFeatureRow(fused.px, fused.py, { yawDeg: s.yawDeg, pitchDeg: s.pitchDeg, t: s.t }, display));
    resX.push(s.targetPx - fused.px);
    resY.push(s.targetPy - fused.py);
    const [axT, ayT] = panelPxToAnglesDeg(s.targetPx, s.targetPy, display);
    const [axP, ayP] = panelPxToAnglesDeg(fused.px, fused.py, display);
    angResX.push(axT - axP);
    angResY.push(ayT - ayP);
  }

  // Pick lambda from {0.001, 0.01, 0.1, 1} using fast holdout check (or default 0.05 if few rows)
  const lambdas = [0.5, 2.0, 10.0, 50.0];
  let bestLambda = 0.05, bestErr = Infinity;
  if (rowsX.length >= 12) {
    const step = Math.max(1, Math.floor(rowsX.length / 9));
    for (const lam of lambdas) {
      let sq = 0, cnt = 0;
      for (let hold = 0; hold < rowsX.length; hold += step) {
        const trX = [], trRx = [], trRy = [];
        for (let i = 0; i < rowsX.length; i++) {
          if (i === hold) continue;
          trX.push(rowsX[i]); trRx.push(resX[i]); trRy.push(resY[i]);
        }
        const wx = fitWeightedRidge(trX, trRx, null, lam);
        const wy = fitWeightedRidge(trX, trRy, null, lam);
        let px = 0, py = 0;
        for (let k = 0; k < wx.length; k++) { px += wx[k] * rowsX[hold][k]; py += wy[k] * rowsX[hold][k]; }
        sq += (px - resX[hold]) ** 2 + (py - resY[hold]) ** 2;
        cnt++;
      }
      if (cnt > 0 && sq / cnt < bestErr) { bestErr = sq / cnt; bestLambda = lam; }
    }
  }

  const weightsX = rowsX.length >= 6 ? fitWeightedRidge(rowsX, resX, null, bestLambda) : new Array(8).fill(0);
  const weightsY = rowsX.length >= 6 ? fitWeightedRidge(rowsX, resY, null, bestLambda) : new Array(8).fill(0);
  const sigmaDeg = Math.max(0.04, madSigma(angResX), madSigma(angResY));

  return { kappaLeft, kappaRight, weightsX, weightsY, lambda: bestLambda, sigmaDeg };
}

export function predictGaze(sample, model, display) {
  const l = sample.left ? projectEyeRay({
    R: sample.R, t: sample.t, centerMm: sample.left.centerMm, axis: sample.left.axis,
    kappaYawDeg: model.kappaLeft.yawDeg, kappaPitchDeg: model.kappaLeft.pitchDeg, display
  }) : null;
  const r = sample.right ? projectEyeRay({
    R: sample.R, t: sample.t, centerMm: sample.right.centerMm, axis: sample.right.axis,
    kappaYawDeg: model.kappaRight.yawDeg, kappaPitchDeg: model.kappaRight.pitchDeg, display
  }) : null;
  const fused = fuseBinocular(l, r, sample.left?.confidence ?? 0, sample.right?.confidence ?? 0);
  if (!fused) return null;
  const feat = buildFeatureRow(fused.px, fused.py, { yawDeg: sample.yawDeg, pitchDeg: sample.pitchDeg, t: sample.t }, display);
  let dx = 0, dy = 0;
  for (let k = 0; k < feat.length; k++) {
    dx += (model.weightsX[k] || 0) * feat[k];
    dy += (model.weightsY[k] || 0) * feat[k];
  }
  return {
    px: fused.px + dx,
    py: fused.py + dy,
    rawPx: fused.px,
    rawPy: fused.py,
    originMm: fused.originMm,
    confidence: fused.confidence
  };
}
