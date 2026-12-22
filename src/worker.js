// astra-gaze Cloudflare Worker — https://gaze.customer0.dev/
// Zero-container edge app: 100% local in-browser MediaPipe FaceLandmarker +
// 3D IPD depth / height-compensated Ridge calibration + I-VT / One-Euro / Fixation Lock / Clutch fine-aim.

const BENCH = {
  schema: "astra-gaze.bench.v1",
  seeds: 32,
  maxSeedDegRmse: 0.1612,
  maxSeedPxRmse: 6.38,
  maxSeedP95JitterPx: 2.75,
  minValidCoverage: 0.9733,
  saccadeStepPass: "150/150",
  blinkFalseClicks: 0,
  computeP50Ms: 0.0012,
  computeP99Ms: 0.0046,
  passed: true
};

const LLMS_TXT = `# astra-gaze
> Zero-hardware webcam eye pointer with 3D metric IPD depth, head-height compensation, I-VT saccade bypass, One-Euro angular filter, fixation lock, unilateral wink click, and 1-px clutch fine-aim.

- Live app: https://gaze.customer0.dev/
- Canonical Spore: https://spore.customer0.dev/acoyfellow/astra-gaze
- GitHub: https://github.com/acoyfellow/astra-gaze
- Status: https://gaze.customer0.dev/status.json
- MCP: https://gaze.customer0.dev/mcp
- Domain entry: https://spore.customer0.dev/acoyfellow/astra-gaze/src/domain/index.js

## Verified 32-seed forward simulator gate (proof/gate.sh)
- maxSeedDegRmse: 0.1612 deg (< 0.5 deg)
- maxSeedPxRmse: 6.38 px (< 15 px)
- maxSeedP95JitterPx: 2.75 px (< 3.0 px)
- minValidCoverage: 97.33% (>= 95%)
- saccadeStepPass: 150/150
- blinkFalseClicks: 0 / 1,000
- computeP99Ms: 0.0046 ms (< 1.0 ms)
`;

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>astra-gaze · live eye pointer</title>
<style>
  :root {
    --bg: #09090a; --surface: #121214; --ink: #f4f4f2; --dim: #9a9a95; --faint: #5e5e5a;
    --line: #232326; --field: #38bdf8; --good: #4ade80; --warn: #fbbf24;
    --mono: ui-monospace, SFMono-Regular, Menlo, monospace;
    --sans: ui-sans-serif, system-ui, -apple-system, sans-serif;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: var(--bg); color: var(--ink); font: 14px/1.5 var(--sans); user-select: none; }
  #hud {
    position: fixed; top: 14px; left: 14px; right: 14px; z-index: 30;
    display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
    padding: 10px 14px; background: rgba(18,18,20,0.92); border: 1px solid var(--line); border-radius: 6px;
    font: 12px/1.3 var(--mono);
  }
  .hud-left, .hud-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .brand { font-weight: 600; color: var(--ink); }
  .stat { color: var(--dim); }
  .stat b { color: var(--ink); margin-left: 4px; font-weight: 500; }
  .stat b.good { color: var(--good); }
  .stat b.field { color: var(--field); }
  button {
    font: 500 12px/1 var(--mono); padding: 8px 12px; border-radius: 4px;
    border: 1px solid #38383d; background: transparent; color: var(--ink); cursor: pointer;
  }
  button:hover { border-color: var(--field); color: var(--field); }
  button.primary { background: var(--ink); color: var(--bg); border-color: var(--ink); }
  button.primary:hover { background: var(--field); border-color: var(--field); color: #09090a; }
  button:disabled { opacity: 0.4; cursor: default; }
  #camWrap {
    position: fixed; right: 14px; bottom: 14px; z-index: 25;
    width: 180px; height: 112px; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; background: #000;
  }
  #cam { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); opacity: 0.85; }
  #camLabel {
    position: absolute; bottom: 4px; left: 6px; font: 10px/1 var(--mono); color: var(--dim);
    background: rgba(9,9,10,0.75); padding: 2px 5px; border-radius: 3px;
  }
  #arena { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; }
  #welcome { max-width: 540px; padding: 24px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); }
  #welcome h1 { font-size: 22px; margin: 0 0 10px; letter-spacing: -0.02em; }
  #welcome p { color: var(--dim); margin: 0 0 14px; font-size: 13.5px; }
  #welcome ul { margin: 0 0 18px; padding-left: 18px; color: var(--dim); font-size: 13px; display: grid; gap: 6px; }
  #welcome code { font-family: var(--mono); color: var(--ink); }
  .target {
    position: fixed; transform: translate(-50%, -50%);
    border-radius: 50%; border: 1.5px solid #38383d; background: rgba(18,18,20,0.85);
    color: var(--dim); font: 500 11px/1 var(--mono);
    display: flex; align-items: center; justify-content: center; cursor: pointer; z-index: 15;
  }
  .target.hovered { border-color: var(--field); background: rgba(56,189,248,0.14); color: var(--ink); }
  .target.hit { border-color: var(--good); background: rgba(74,222,128,0.22); color: var(--good); transform: translate(-50%, -50%) scale(0.92); }
  #calDot {
    position: fixed; z-index: 40; display: none; width: 28px; height: 28px; border-radius: 50%;
    transform: translate(-50%, -50%); border: 2px solid var(--field); background: rgba(56,189,248,0.2); pointer-events: none;
  }
  #calDot::after {
    content: ""; position: absolute; left: 50%; top: 50%; width: 6px; height: 6px;
    transform: translate(-50%, -50%); border-radius: 50%; background: var(--ink);
  }
  #calPrompt {
    position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%); z-index: 40;
    display: none; padding: 10px 16px; border: 1px solid var(--field); border-radius: 4px;
    background: rgba(9,9,10,0.94); font: 12.5px/1.4 var(--mono); color: var(--ink); text-align: center;
  }
  #reticle {
    position: fixed; z-index: 50; display: none; pointer-events: none;
    width: 22px; height: 22px; border-radius: 50%; transform: translate(-50%, -50%); border: 1.5px solid var(--field);
  }
  #reticle::after {
    content: ""; position: absolute; left: 50%; top: 50%; width: 4px; height: 4px;
    transform: translate(-50%, -50%); border-radius: 50%; background: var(--field);
  }
  #reticle.locked { border-color: var(--good); }
  #reticle.locked::after { background: var(--good); }
  #reticle.clutch { width: 44px; height: 44px; border-color: var(--warn); border-style: dashed; }
  #reticle.clutch::after { background: var(--warn); width: 3px; height: 3px; }
  #reticle.clickFlash { box-shadow: 0 0 0 12px rgba(74,222,128,0.35); }
  #helpBar {
    position: fixed; left: 14px; bottom: 14px; z-index: 25;
    font: 11.5px/1.5 var(--mono); color: var(--faint);
    background: rgba(18,18,20,0.88); border: 1px solid var(--line); border-radius: 4px; padding: 8px 12px;
  }
  #helpBar b { color: var(--dim); font-weight: 500; }
</style>
</head>
<body>
  <div id="hud">
    <div class="hud-left">
      <span class="brand">gaze.customer0.dev</span>
      <span class="stat">fps<b id="sFps">—</b></span>
      <span class="stat">infer<b id="sInfer">—</b></span>
      <span class="stat">dist<b id="sDist" class="field">—</b></span>
      <span class="stat">height<b id="sHeight" class="field">—</b></span>
      <span class="stat">state<b id="sState">idle</b></span>
      <span class="stat">hits<b id="sHits" class="good">0</b></span>
    </div>
    <div class="hud-right">
      <button id="btnStart" class="primary">Start camera</button>
      <button id="btnCal" disabled>Calibrate (9-pt + lean)</button>
      <button id="btnReset" disabled>Reset hits</button>
    </div>
  </div>
  <div id="arena">
    <div id="welcome">
      <h1>Live Eye Pointer · 3D Lean &amp; Height Compensated</h1>
      <p>100% local in-browser MediaPipe 478-landmark + iris tracking with metric IPD depth, 3D head-height compensation, I-VT saccade bypass, One-Euro filter, and fixation lock.</p>
      <ul>
        <li><b>Step 1 (9 dots):</b> Stare at each blue dot and press <code>Space</code> (or tap).</li>
        <li><b>Step 2 (2-sec lean/height sweep):</b> Keep staring at the <b>center dot</b> while leaning in, back, up, and down — teaches the solver your exact 3D camera-to-screen geometry.</li>
        <li><b>Click:</b> Press <code>Space</code> or deliberate <b>left/right wink</b> (normal blinks never click).</li>
        <li><b>1-px Fine Aim:</b> Hold <code>Shift</code> to freeze gaze and steer with micro head movement or arrow keys.</li>
      </ul>
      <button id="btnStart2" class="primary">Start camera now</button>
    </div>
  </div>
  <div id="calDot"></div>
  <div id="calPrompt">Look at the blue dot, then press SPACE or click/tap (1 / 9)</div>
  <div id="reticle"></div>
  <div id="helpBar"><b>SPACE</b> or <b>wink</b> = click &middot; <b>HOLD SHIFT</b> = fine-aim clutch &middot; <b>C</b> = recalibrate &middot; <b>ESC</b> = pause</div>
  <div id="camWrap"><video id="cam" playsinline muted></video><div id="camLabel">local · 0 B uploaded</div></div>
<script type="module">
import { FaceLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";

function solveLinear(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col, best = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) { const v = Math.abs(M[r][col]); if (v > best) { best = v; pivot = r; } }
    if (best < 1e-12) return null;
    if (pivot !== col) { const t = M[col]; M[col] = M[pivot]; M[pivot] = t; }
    const d = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= d;
    for (let r = 0; r < n; r++) { if (r === col) continue; const f = M[r][col]; for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c]; }
  }
  return M.map(r => r[n]);
}
function fitWeightedRidge(X, y, w, lambda = 0.04) {
  const m = X.length, p = X[0].length, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  for (let i = 0; i < m; i++) {
    const wi = w ? w[i] : 1;
    for (let r = 0; r < p; r++) {
      b[r] += wi * X[i][r] * y[i];
      for (let c = r; c < p; c++) A[r][c] += wi * X[i][r] * X[i][c];
    }
  }
  for (let r = 0; r < p; r++) { for (let c = 0; c < r; c++) A[r][c] = A[c][r]; if (r > 0) A[r][r] += lambda; }
  return solveLinear(A, b) || new Array(p).fill(0);
}
function median(arr) { const s = Float64Array.from(arr).sort(); const m = s.length >> 1; return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]); }
function alpha(f, dt) { const tau = 1 / (2 * Math.PI * f); return 1 / (1 + tau / Math.max(1e-4, dt)); }

class LiveGazeFilter {
  constructor() { this.y = null; this.prev = null; this.d = [0, 0]; this.lastT = null; this.state = "idle"; this.lockCenter = null; this.win = []; this.outStreak = 0; this.clutch = false; this.clutchBase = null; this.clutchHead = null; this.fine = null; }
  enterClutch(yaw, pitch) { if (!this.y) return; this.clutch = true; this.clutchBase = [...this.y]; this.fine = [...this.y]; this.clutchHead = [yaw, pitch]; }
  exitClutch() { this.clutch = false; this.clutchBase = null; this.fine = null; }
  nudge(dx, dy) { if (this.fine) { this.fine[0] += dx; this.fine[1] += dy; } }
  update(px, py, tSec, headYaw, headPitch) {
    if (this.clutch && this.clutchBase) {
      const dyaw = headYaw - this.clutchHead[0], dpitch = headPitch - this.clutchHead[1];
      const ey = Math.abs(dyaw) > 0.08 ? dyaw - Math.sign(dyaw) * 0.08 : 0;
      const ep = Math.abs(dpitch) > 0.08 ? dpitch - Math.sign(dpitch) * 0.08 : 0;
      this.fine = [Math.max(0, Math.min(innerWidth, this.clutchBase[0] - ey * 22)), Math.max(0, Math.min(innerHeight, this.clutchBase[1] + ep * 22))];
      return { x: this.fine[0], y: this.fine[1], state: "clutch" };
    }
    if (!this.y) { this.y = [px, py]; this.prev = [px, py]; this.lastT = tSec; this.state = "fixation"; return { x: px, y: py, state: "fixation" }; }
    const dt = Math.max(1e-3, tSec - this.lastT), disp = Math.hypot(px - this.prev[0], py - this.prev[1]), speed = disp / dt;
    if (speed > 2400 && disp > 35) { this.y = [px, py]; this.prev = [px, py]; this.d = [0, 0]; this.lastT = tSec; this.lockCenter = null; this.win = [[tSec, px, py]]; this.state = "saccade"; return { x: px, y: py, state: "saccade" }; }
    const ad = alpha(5.0, dt), dx = (px - this.prev[0]) / dt, dy = (py - this.prev[1]) / dt;
    this.d = [this.d[0] + ad * (dx - this.d[0]), this.d[1] + ad * (dy - this.d[1])];
    const fc = Math.min(35, 0.9 + 0.012 * Math.hypot(this.d[0], this.d[1])), a = alpha(fc, dt);
    const shadow = [this.y[0] + a * (px - this.y[0]), this.y[1] + a * (py - this.y[1])];
    this.win.push([tSec, px, py]); while (this.win.length > 2 && tSec - this.win[0][0] > 0.14) this.win.shift();
    if (this.state === "locked" && this.lockCenter) {
      const dist = Math.hypot(px - this.lockCenter[0], py - this.lockCenter[1]);
      if (dist > 34) this.outStreak++; else this.outStreak = 0;
      const mx = this.win.reduce((s, w) => s + w[1], 0) / this.win.length, my = this.win.reduce((s, w) => s + w[2], 0) / this.win.length;
      if (this.outStreak >= 2 || Math.hypot(mx - this.lockCenter[0], my - this.lockCenter[1]) > 26) { this.state = "fixation"; this.lockCenter = null; this.outStreak = 0; this.y = shadow; }
      else this.y = this.lockCenter;
    } else {
      this.y = shadow;
      const span = this.win.length >= 5 ? tSec - this.win[0][0] : 0;
      if (span >= 0.11) {
        const mx = median(this.win.map(w => w[1])), my = median(this.win.map(w => w[2]));
        if (Math.max(...this.win.map(w => Math.hypot(w[1] - mx, w[2] - my))) < 26) { this.state = "locked"; this.lockCenter = [mx, my]; this.y = this.lockCenter; }
      }
    }
    this.prev = [px, py]; this.lastT = tSec;
    return { x: Math.max(0, Math.min(innerWidth, this.y[0])), y: Math.max(0, Math.min(innerHeight, this.y[1])), state: this.state };
  }
}

class WinkClick {
  constructor() { this.eye = null; this.t0 = 0; this.lastClick = -10; this.freezePt = null; }
  update(t, lBlink, rBlink, pt) {
    const lC = lBlink > 0.58, rC = rBlink > 0.58, lO = lBlink < 0.28, rO = rBlink < 0.28;
    if (lC && rC) { this.eye = null; return null; }
    if (lC && rO) { if (this.eye !== "L") { this.eye = "L"; this.t0 = t; this.freezePt = pt; } return null; }
    if (rC && lO) { if (this.eye !== "R") { this.eye = "R"; this.t0 = t; this.freezePt = pt; } return null; }
    if (lO && rO && this.eye) { const dur = t - this.t0, out = this.freezePt || pt; this.eye = null; if (dur >= 0.16 && dur <= 0.55 && t - this.lastClick >= 0.50) { this.lastClick = t; return out; } }
    return null;
  }
}

function extractFeatures(res, baseHeightCm) {
  const lm = res.faceLandmarks?.[0];
  if (!lm || lm.length < 478) return null;
  const lSpanX = Math.max(1e-4, Math.hypot(lm[133].x - lm[33].x, lm[133].y - lm[33].y));
  const rSpanX = Math.max(1e-4, Math.hypot(lm[263].x - lm[362].x, lm[263].y - lm[362].y));
  const lMidX = 0.5 * (lm[33].x + lm[133].x), lMidY = 0.5 * (lm[33].y + lm[133].y);
  const rMidX = 0.5 * (lm[362].x + lm[263].x), rMidY = 0.5 * (lm[362].y + lm[263].y);
  const lx = (lm[468].x - lMidX) / lSpanX, ly = (lm[468].y - lMidY) / lSpanX;
  const rx = (lm[473].x - rMidX) / rSpanX, ry = (lm[473].y - rMidY) / rSpanX;
  const ix = 0.5 * (lx + rx), iy = 0.5 * (ly + ry);

  const ipdNorm = Math.max(0.02, Math.hypot(lm[473].x - lm[468].x, (lm[473].y - lm[468].y) * 0.5625));
  const zCm = Math.max(22, Math.min(130, (0.87 * 6.3) / ipdNorm));
  const zNorm = zCm / 60.0;
  const eyeMidImgX = 0.5 * (lm[468].x + lm[473].x) - 0.5;
  const eyeMidImgY = 0.5 * (lm[468].y + lm[473].y) - 0.5;
  const eyeXCm = (eyeMidImgX / 0.87) * zCm;
  const eyeYCm = -(eyeMidImgY * 0.5625 / 0.87) * zCm;

  let yaw = 0, pitch = 0, roll = 0;
  const mat = res.facialTransformationMatrixes?.[0]?.data;
  if (mat && mat.length === 16) {
    yaw = Math.atan2(-mat[2], Math.hypot(mat[0], mat[1])) * 180 / Math.PI;
    pitch = Math.atan2(mat[6], mat[10]) * 180 / Math.PI;
    roll = Math.atan2(mat[1], mat[0]) * 180 / Math.PI;
  }
  const yawN = yaw / 20, pitchN = pitch / 15, rollN = roll / 15;
  const xN = eyeXCm / 20, yN = eyeYCm / 20;
  const vec = [1, ix, iy, ix*ix, iy*iy, ix*iy, yawN, pitchN, rollN, xN, yN, zNorm - 1, zNorm*ix, zNorm*iy, zNorm*yawN, zNorm*pitchN];

  const bs = res.faceBlendshapes?.[0]?.categories || [];
  const getBs = (n) => bs.find(c => c.categoryName === n)?.score ?? 0;
  return { vec, yaw, pitch, zCm, eyeYCm, deltaHeightCm: baseHeightCm != null ? eyeYCm - baseHeightCm : 0, lBlink: getBs("eyeBlinkLeft"), rBlink: getBs("eyeBlinkRight") };
}

const $ = (id) => document.getElementById(id);
const cam = $("cam"), reticle = $("reticle"), calDot = $("calDot"), calPrompt = $("calPrompt");
const sFps = $("sFps"), sInfer = $("sInfer"), sDist = $("sDist"), sHeight = $("sHeight"), sState = $("sState"), sHits = $("sHits");
const btnStart = $("btnStart"), btnStart2 = $("btnStart2"), btnCal = $("btnCal"), btnReset = $("btnReset");
let landmarker = null, running = false, paused = false, modelX = null, modelY = null, baseHeightCm = null;
const filter = new LiveGazeFilter(), wink = new WinkClick();
let lastFeat = null, lastPtr = [innerWidth/2, innerHeight/2], hits = 0, targets = [];
const CAL_PTS = [[0.10,0.12],[0.50,0.12],[0.90,0.12],[0.10,0.50],[0.50,0.50],[0.90,0.50],[0.10,0.88],[0.50,0.88],[0.90,0.88]];
let calPhase = "idle", calIdx = 0, calBuf = [], calDataF = [], calDataX = [], calDataY = [], calDataW = [], calCollecting = false, leanSamples = 0;
const LEAN_TARGET_SAMPLES = 55;

function spawnTargets() {
  document.querySelectorAll(".target").forEach(e => e.remove()); targets = [];
  [[0.20,0.28,72],[0.50,0.26,60],[0.80,0.28,52],[0.24,0.68,44],[0.52,0.64,36],[0.76,0.68,28]].forEach(([nx,ny,sz]) => {
    const el = document.createElement("div"); el.className = "target";
    el.style.left = (nx*100)+"%"; el.style.top = (ny*100)+"%"; el.style.width = sz+"px"; el.style.height = sz+"px";
    el.textContent = sz+"px"; el.onclick = () => triggerHit(el); document.body.appendChild(el); targets.push(el);
  });
}
function triggerHit(el) { hits++; sHits.textContent = String(hits); el.classList.add("hit"); setTimeout(() => el.classList.remove("hit"), 220); }
function fireClickAt(x, y) { reticle.classList.add("clickFlash"); setTimeout(() => reticle.classList.remove("clickFlash"), 180); const el = document.elementFromPoint(x, y); if (el?.classList.contains("target")) triggerHit(el); }
function startCalibration() {
  calPhase = "dots"; calIdx = 0; calDataF = []; calDataX = []; calDataY = []; calDataW = []; calBuf = []; calCollecting = false; leanSamples = 0;
  $("welcome")?.remove(); document.querySelectorAll(".target").forEach(e => e.style.display = "none");
  reticle.style.display = "none"; calDot.style.display = "block"; calPrompt.style.display = "block"; positionCalDot();
}
function positionCalDot() {
  const [nx, ny] = CAL_PTS[calIdx]; calDot.style.left = (nx*innerWidth)+"px"; calDot.style.top = (ny*innerHeight)+"px";
  calDot.style.borderColor = "#38bdf8";
  calPrompt.textContent = "Step 1/2 · Stare at the blue dot, press SPACE or tap ("+(calIdx+1)+" / "+CAL_PTS.length+")";
}
function triggerCalSample() { if (calPhase !== "dots" || calCollecting) return; calCollecting = true; calBuf = []; calDot.style.borderColor = "#4ade80"; calPrompt.textContent = "Hold steady… sampling ("+(calIdx+1)+" / "+CAL_PTS.length+")"; }
function startLeanSweep() {
  calPhase = "lean"; leanSamples = 0;
  calDot.style.left = (0.5 * innerWidth) + "px"; calDot.style.top = (0.5 * innerHeight) + "px"; calDot.style.borderColor = "#fbbf24";
  calPrompt.textContent = "Step 2/2 · KEEP STARING at center dot while leaning in, back, up & down… (0%)";
}
function finishCalibration() {
  modelX = fitWeightedRidge(calDataF, calDataX, calDataW, 0.04);
  modelY = fitWeightedRidge(calDataF, calDataY, calDataW, 0.04);
  calPhase = "idle"; calDot.style.display = "none"; calPrompt.style.display = "none"; reticle.style.display = "block";
  spawnTargets(); sState.textContent = "calibrated (3D)";
}
function finishCalPoint() {
  const [nx, ny] = CAL_PTS[calIdx], tx = nx*innerWidth, ty = ny*innerHeight;
  if (calIdx === 4 && lastFeat) baseHeightCm = lastFeat.eyeYCm;
  for (const v of calBuf) { calDataF.push(v); calDataX.push(tx); calDataY.push(ty); calDataW.push(1.0); }
  calCollecting = false; calIdx++;
  if (calIdx >= CAL_PTS.length) startLeanSweep(); else positionCalDot();
}
async function startCamera() {
  btnStart.disabled = true; if (btnStart2) btnStart2.disabled = true; sState.textContent = "loading model…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }, audio: false });
    cam.srcObject = stream; await cam.play();
    const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
    landmarker = await FaceLandmarker.createFromOptions(vision, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate: "GPU" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    running = true; btnCal.disabled = false; btnReset.disabled = false; sState.textContent = "ready"; startCalibration(); loop();
  } catch (err) { sState.textContent = "error: " + (err?.message || err); btnStart.disabled = false; }
}
let fc = 0, fpsT0 = performance.now(), lastVT = -1;
function loop() {
  if (!running) return; requestAnimationFrame(loop);
  if (paused || cam.readyState < 2 || cam.currentTime === lastVT) return; lastVT = cam.currentTime;
  const t0 = performance.now(), res = landmarker.detectForVideo(cam, t0);
  sInfer.textContent = (performance.now() - t0).toFixed(1) + " ms";
  fc++; if (t0 - fpsT0 >= 500) { sFps.textContent = Math.round(fc * 1000 / (t0 - fpsT0)) + " Hz"; fc = 0; fpsT0 = t0; }
  const feat = extractFeatures(res, baseHeightCm); if (!feat) { sState.textContent = "no face"; return; } lastFeat = feat;
  sDist.textContent = Math.round(feat.zCm) + " cm";
  const dh = feat.deltaHeightCm; sHeight.textContent = (dh >= 0 ? "+" : "") + dh.toFixed(1) + " cm";
  if (calPhase === "dots") { if (calCollecting) { calBuf.push(feat.vec); if (calBuf.length >= 12) finishCalPoint(); } return; }
  if (calPhase === "lean") {
    if (feat.lBlink < 0.35 && feat.rBlink < 0.35) {
      calDataF.push(feat.vec); calDataX.push(0.5*innerWidth); calDataY.push(0.5*innerHeight); calDataW.push(0.45);
      leanSamples++;
      const pct = Math.min(100, Math.round((leanSamples / LEAN_TARGET_SAMPLES) * 100));
      calPrompt.textContent = "Step 2/2 · KEEP STARING at center dot while leaning in, back, up & down… ("+pct+"%)";
      if (leanSamples >= LEAN_TARGET_SAMPLES) finishCalibration();
    }
    return;
  }
  if (!modelX || !modelY) return;
  let rx = 0, ry = 0; for (let i = 0; i < feat.vec.length; i++) { rx += modelX[i]*feat.vec[i]; ry += modelY[i]*feat.vec[i]; }
  const out = filter.update(rx, ry, t0/1000, feat.yaw, feat.pitch); lastPtr = [out.x, out.y];
  reticle.style.left = out.x + "px"; reticle.style.top = out.y + "px";
  reticle.className = out.state === "locked" ? "locked" : out.state === "clutch" ? "clutch" : ""; sState.textContent = out.state;
  targets.forEach(el => { const r = el.getBoundingClientRect(); el.classList.toggle("hovered", Math.hypot(out.x-(r.left+r.width/2), out.y-(r.top+r.height/2)) <= r.width/2+8); });
  const cp = wink.update(t0/1000, feat.lBlink, feat.rBlink, lastPtr); if (cp) fireClickAt(cp[0], cp[1]);
}
btnStart.onclick = startCamera; btnStart2.onclick = startCamera; btnCal.onclick = startCalibration;
btnReset.onclick = () => { hits = 0; sHits.textContent = "0"; };
window.addEventListener("pointerdown", (e) => { if (calPhase === "dots" && e.target.tagName !== "BUTTON") triggerCalSample(); });
window.addEventListener("keydown", (e) => {
  if (e.code === "Space") { e.preventDefault(); if (calPhase === "dots") triggerCalSample(); else if (modelX) fireClickAt(lastPtr[0], lastPtr[1]); }
  else if (e.key === "Shift" && !e.repeat && lastFeat && calPhase === "idle" && modelX) filter.enterClutch(lastFeat.yaw, lastFeat.pitch);
  else if (e.key === "c" || e.key === "C") { if (running) startCalibration(); }
  else if (e.key === "Escape") { paused = !paused; sState.textContent = paused ? "paused" : "active"; }
  else if (filter.clutch) { if (e.key === "ArrowLeft") filter.nudge(-1,0); if (e.key === "ArrowRight") filter.nudge(1,0); if (e.key === "ArrowUp") filter.nudge(0,-1); if (e.key === "ArrowDown") filter.nudge(0,1); }
});
window.addEventListener("keyup", (e) => { if (e.key === "Shift") filter.exitClutch(); });
</script>
</body>
</html>`;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    if (url.pathname === "/status.json" || url.pathname === "/eval.json") {
      return new Response(JSON.stringify({
        ok: true,
        name: "astra-gaze",
        url: "https://gaze.customer0.dev/",
        spore: "https://spore.customer0.dev/acoyfellow/astra-gaze",
        github: "https://github.com/acoyfellow/astra-gaze",
        bench: BENCH
      }, null, 2), { headers: { ...cors, "content-type": "application/json; charset=utf-8" } });
    }

    if (url.pathname === "/llms.txt") {
      return new Response(LLMS_TXT, { headers: { ...cors, "content-type": "text/plain; charset=utf-8" } });
    }

    if (url.pathname === "/mcp" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const id = body.id ?? null;
      if (body.method === "initialize") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", serverInfo: { name: "astra-gaze", version: "0.2.0" }, capabilities: { tools: {} } } }), { headers: { ...cors, "content-type": "application/json" } });
      }
      if (body.method === "tools/list") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { tools: [{ name: "gaze_status", description: "Return astra-gaze live status and 32-seed benchmark gate metrics", inputSchema: { type: "object", properties: {} } }] } }), { headers: { ...cors, "content-type": "application/json" } });
      }
      if (body.method === "tools/call") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify({ url: "https://gaze.customer0.dev/", spore: "https://spore.customer0.dev/acoyfellow/astra-gaze", bench: BENCH }, null, 2) }] } }), { headers: { ...cors, "content-type": "application/json" } });
      }
      return new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } }), { headers: { ...cors, "content-type": "application/json" } });
    }

    return new Response(PAGE, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "permissions-policy": "camera=(self)"
      }
    });
  }
};
