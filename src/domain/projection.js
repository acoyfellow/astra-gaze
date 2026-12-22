// 3D eyeball-to-screen ray projection + kappa rotation + binocular fusion. Pure ESM.
import { DEG, RAD, dot, sub, add, scale, cross, normalize, mat3Vec, mat3Mul, rotX, rotY } from "./math.js";

// Default reference display: 1920x1080, 531x299 mm, centered below camera (top-center camera)
export function defaultDisplay(overrides = {}) {
  const widthPx = overrides.widthPx ?? 1920;
  const heightPx = overrides.heightPx ?? 1080;
  const widthMm = overrides.widthMm ?? 531;
  const heightMm = overrides.heightMm ?? 299;
  const viewingDistMm = overrides.viewingDistMm ?? 600;
  // Screen plane at z = 0, top-left origin s = [-widthMm/2, +heightMm/2, 0]
  // u = +X (right), v = -Y (down), normal n = u x v = (0, 0, -1) pointing toward user at z > 0?
  // Right-handed camera frame: +X right, +Y up, +Z toward user (user sits at z = +600 mm, looks toward -Z).
  return {
    widthPx,
    heightPx,
    widthMm,
    heightMm,
    viewingDistMm,
    originMm: overrides.originMm ?? [-widthMm / 2, heightMm / 2, 0],
    u: overrides.u ?? [1, 0, 0],
    v: overrides.v ?? [0, -1, 0],
    nominalEyeMm: overrides.nominalEyeMm ?? [0, 0, viewingDistMm]
  };
}

export function panelPxToWorldMm(px, py, display) {
  const mx = (px / display.widthPx) * display.widthMm;
  const my = (py / display.heightPx) * display.heightMm;
  return add(add(display.originMm, scale(display.u, mx)), scale(display.v, my));
}

export function worldMmToPanelPx(pt, display) {
  const q = sub(pt, display.originMm);
  const px = (dot(q, display.u) / display.widthMm) * display.widthPx;
  const py = (dot(q, display.v) / display.heightMm) * display.heightPx;
  return [px, py];
}

// Convert panel pixel to angular coordinates (deg) relative to nominal viewing origin
export function panelPxToAnglesDeg(px, py, display) {
  const pt = panelPxToWorldMm(px, py, display);
  const r = sub(pt, display.nominalEyeMm);
  const depth = Math.max(100, -r[2]);
  return [Math.atan2(r[0], depth) * RAD, Math.atan2(r[1], depth) * RAD];
}

export function anglesDegToPanelPx(axDeg, ayDeg, display) {
  const depth = display.nominalEyeMm[2];
  const pt = [
    display.nominalEyeMm[0] + Math.tan(axDeg * DEG) * depth,
    display.nominalEyeMm[1] + Math.tan(ayDeg * DEG) * depth,
    0
  ];
  return worldMmToPanelPx(pt, display);
}

// Project one eye ray (head-local optical axis `axis`, head-local center `centerMm`, head pose `(R, t)`, per-eye kappa)
export function projectEyeRay({ R, t, centerMm, axis, kappaYawDeg = 0, kappaPitchDeg = 0, display }) {
  const o = add(mat3Vec(R, centerMm), t);
  const kRot = mat3Mul(rotY(kappaYawDeg * DEG), rotX(kappaPitchDeg * DEG));
  const d = normalize(mat3Vec(R, mat3Vec(kRot, axis)));
  const n = cross(display.u, display.v);
  const denom = dot(n, d);
  if (Math.abs(denom) < 1e-5) return null;
  const tau = dot(n, sub(display.originMm, o)) / denom;
  if (tau <= 10) return null; // behind eye
  const hit = add(o, scale(d, tau));
  const [px, py] = worldMmToPanelPx(hit, display);
  return { px, py, worldMm: hit, originMm: o, dir: d, tau };
}

// Binocular inverse-variance fusion
export function fuseBinocular(left, right, leftConf = 1, rightConf = 1) {
  const lv = left && leftConf > 0.15;
  const rv = right && rightConf > 0.15;
  if (!lv && !rv) return null;
  if (lv && !rv) return { px: left.px, py: left.py, originMm: left.originMm, confidence: leftConf };
  if (rv && !lv) return { px: right.px, py: right.py, originMm: right.originMm, confidence: rightConf };
  const wl = leftConf * leftConf;
  const wr = rightConf * rightConf;
  const wSum = wl + wr;
  return {
    px: (left.px * wl + right.px * wr) / wSum,
    py: (left.py * wl + right.py * wr) / wSum,
    originMm: [
      (left.originMm[0] * wl + right.originMm[0] * wr) / wSum,
      (left.originMm[1] * wl + right.originMm[1] * wr) / wSum,
      (left.originMm[2] * wl + right.originMm[2] * wr) / wSum
    ],
    confidence: Math.min(1, 0.5 * (leftConf + rightConf))
  };
}
