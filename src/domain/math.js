// Pure 3D vector, matrix, rotation, and linear-algebra primitives. Zero host imports.

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

export function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
export function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
export function add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
export function scale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}
export function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
export function norm(a) {
  return Math.hypot(a[0], a[1], a[2]);
}
export function normalize(a) {
  const n = norm(a);
  return n > 1e-12 ? [a[0] / n, a[1] / n, a[2] / n] : [0, 0, -1];
}
export function angleDeg(u, v) {
  const un = normalize(u), vn = normalize(v);
  const c = cross(un, vn);
  return Math.atan2(norm(c), dot(un, vn)) * RAD;
}

// 3x3 row-major matrix * 3-vector
export function mat3Vec(R, v) {
  return [
    R[0] * v[0] + R[1] * v[1] + R[2] * v[2],
    R[3] * v[0] + R[4] * v[1] + R[5] * v[2],
    R[6] * v[0] + R[7] * v[1] + R[8] * v[2]
  ];
}
export function mat3Mul(A, B) {
  const C = new Array(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      C[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
    }
  }
  return C;
}
export function mat3T(R) {
  return [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
}

export function rotX(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
export function rotY(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}
export function rotZ(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
export function eulerZYX(yawDeg, pitchDeg, rollDeg) {
  return mat3Mul(mat3Mul(rotZ(rollDeg * DEG), rotY(yawDeg * DEG)), rotX(pitchDeg * DEG));
}

export function median(arr) {
  if (!arr.length) return 0;
  const s = Float64Array.from(arr).sort();
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
}
export function madSigma(arr) {
  if (arr.length < 2) return 0;
  const m = median(arr);
  const dev = arr.map((x) => Math.abs(x - m));
  return 1.4826 * median(dev);
}
export function percentile(arr, q) {
  if (!arr.length) return 0;
  const s = Float64Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * q)))];
}

// Deterministic Gaussian elimination with partial pivoting for small dense systems Ax = b
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col, best = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > best) { best = v; pivot = r; }
    }
    if (best < 1e-12) return null;
    if (pivot !== col) { const tmp = M[col]; M[col] = M[pivot]; M[pivot] = tmp; }
    const diag = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      if (f === 0) continue;
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

// Weighted Ridge regression with unpenalized intercept (column 0)
export function fitWeightedRidge(X, y, weights, lambda) {
  const m = X.length;
  const p = X[0].length;
  const XtWX = Array.from({ length: p }, () => new Array(p).fill(0));
  const XtWy = new Array(p).fill(0);
  for (let i = 0; i < m; i++) {
    const w = weights ? weights[i] : 1;
    const xi = X[i];
    const yi = y[i];
    for (let a = 0; a < p; a++) {
      XtWy[a] += w * xi[a] * yi;
      for (let b = a; b < p; b++) {
        XtWX[a][b] += w * xi[a] * xi[b];
      }
    }
  }
  for (let a = 0; a < p; a++) {
    for (let b = 0; b < a; b++) XtWX[a][b] = XtWX[b][a];
    if (a > 0) XtWX[a][a] += lambda;
  }
  return solveLinear(XtWX, XtWy) || new Array(p).fill(0);
}

// Deterministic xorshift32 PRNG for seeded simulation
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17; s >>>= 0;
    s ^= s << 5; s >>>= 0;
    return (s >>> 0) / 4294967296;
  };
}
export function randNormal(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}
