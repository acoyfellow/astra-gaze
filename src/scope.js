// Eye Optics Microscope & Subpixel Instrument (/scope)
// Native 1080p raw eye crops (128x64) + tightly-guided Timm-Barth subpixel iris + cornea-bounded Purkinje #1 glint + mobile-first thumb bar

export const SCOPE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>gaze / scope — native 1080p eye optics instrument</title>
<style>
  :root {
    --bg: #0a0a0a;
    --fg: #e8e8e6;
    --mut: #7c7c78;
    --line: #222220;
    --cyan: #38bdf8;
    --amber: #f59e0b;
    --mag: #e879f9;
    --good: #4ade80;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  html, body {
    background: var(--bg); color: var(--fg);
    font: 12px/1.4 ui-monospace, "SF Mono", Menlo, monospace;
    min-height: 100dvh; overflow-x: hidden;
    padding-top: env(safe-area-inset-top);
    padding-bottom: calc(84px + env(safe-area-inset-bottom));
  }
  header {
    display: flex; align-items: baseline; justify-content: space-between;
    padding: 10px 14px; border-bottom: 1px solid var(--line); gap: 10px;
  }
  .brand { font-weight: 700; letter-spacing: 0.04em; font-size: 12px; }
  .brand span { color: var(--mut); font-weight: 400; }
  a { color: var(--mut); text-decoration: none; font-size: 11px; }
  a:hover { color: var(--fg); }

  main { max-width: 1100px; margin: 0 auto; padding: 12px 14px; display: grid; gap: 12px; }

  .strip {
    display: grid; grid-template-columns: repeat(5, minmax(0, 1fr));
    border-top: 1px solid var(--line); border-bottom: 1px solid var(--line);
  }
  @media (max-width: 640px) {
    .strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .strip .cell:last-child { grid-column: span 2; border-right: none; }
  }
  .cell { padding: 8px 10px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .cell:last-child { border-right: none; }
  .k { color: var(--mut); font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; }
  .v { font-size: 14px; font-weight: 700; margin-top: 2px; white-space: nowrap; }
  .v.cyan { color: var(--cyan); }
  .v.amber { color: var(--amber); }
  .v.mag { color: var(--mag); }
  .v.good { color: var(--good); }

  .eyes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .eye-box { border: 1px solid var(--line); padding: 8px; min-width: 0; }
  .eye-head {
    display: flex; justify-content: space-between; align-items: baseline; gap: 6px;
    margin-bottom: 6px; color: var(--mut); font-size: 10px; flex-wrap: wrap;
  }
  .eye-head strong { color: var(--fg); }
  canvas.zoom {
    width: 100%; aspect-ratio: 2 / 1; display: block;
    background: #050505; image-rendering: pixelated; border: 1px solid var(--line);
  }
  .legend {
    display: flex; gap: 12px; flex-wrap: wrap; font-size: 10px; color: var(--mut);
  }
  .dot { display: inline-block; width: 7px; height: 7px; margin-right: 4px; vertical-align: middle; }

  .dock {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
    background: rgba(10, 10, 10, 0.94); border-top: 1px solid var(--line);
    backdrop-filter: blur(10px);
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
    display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px;
  }
  .dock button {
    background: #141413; color: var(--fg); border: 1px solid #2e2e2b;
    padding: 11px 6px; font: 700 11px/1.1 ui-monospace, "SF Mono", Menlo, monospace;
    cursor: pointer; text-align: center; min-height: 44px;
  }
  .dock button.primary { background: var(--fg); color: var(--bg); border-color: var(--fg); }
  .dock button.active { border-color: var(--good); color: var(--good); }
  .dock button:disabled { opacity: 0.35; cursor: default; }

  #target {
    position: fixed; width: 26px; height: 26px; border-radius: 50%;
    border: 2px solid var(--good); background: rgba(74, 222, 128, 0.28);
    transform: translate(-50%, -50%); pointer-events: none; z-index: 99; display: none;
  }
  #personalDot {
    position: fixed; width: 18px; height: 18px; border-radius: 50%;
    border: 2px solid var(--cyan); background: rgba(56, 189, 248, 0.25);
    transform: translate(-50%, -50%); pointer-events: none; z-index: 98; display: none;
    transition: left 40ms linear, top 40ms linear;
  }
  #target::after {
    content: ""; position: absolute; left: 50%; top: 50%; width: 5px; height: 5px;
    border-radius: 50%; background: #fff; transform: translate(-50%, -50%);
  }
  video, canvas.hidden { display: none; }
</style>
</head>
<body>
<header>
  <div class="brand">gaze / scope <span>— 1080p eye optics</span></div>
  <a href="/">← reader</a>
</header>

<main>
  <section class="strip">
    <div class="cell"><div class="k">Sensor</div><div class="v" id="mSensor">—</div></div>
    <div class="cell"><div class="k">Subpixel Iris σ</div><div class="v cyan" id="mSubSigma">—</div></div>
    <div class="cell"><div class="k">MediaPipe Iris σ</div><div class="v mag" id="mMpSigma">—</div></div>
    <div class="cell"><div class="k">Corneal Glint</div><div class="v amber" id="mGlint">—</div></div>
    <div class="cell"><div class="k">Compute</div><div class="v good" id="mMs">—</div></div>
  </section>

  <section class="eyes">
    <div class="eye-box">
      <div class="eye-head"><strong>LEFT (128×64)</strong><span id="lReadout">—</span></div>
      <canvas id="cLeft" class="zoom" width="512" height="256"></canvas>
    </div>
    <div class="eye-box">
      <div class="eye-head"><strong>RIGHT (128×64)</strong><span id="rReadout">—</span></div>
      <canvas id="cRight" class="zoom" width="512" height="256"></canvas>
    </div>
  </section>

  <div class="legend">
    <span><i class="dot" style="background:var(--cyan)"></i>Subpixel iris</span>
    <span><i class="dot" style="background:var(--amber)"></i>Corneal glint (r≤9px)</span>
    <span><i class="dot" style="background:var(--mag)"></i>MediaPipe iris</span>
    <span id="sendStatus" style="color:var(--good);margin-left:auto"></span>
  </div>
</main>

<div class="dock">
  <button id="btnStart" class="primary">Start Cam</button>
  <button id="btnTarget" disabled>Target: Off</button>
  <button id="btnSnap" disabled>Snap (0)</button>
  <button id="btnSend" disabled>Send</button>
  <button id="btnExport" disabled>Export</button>
</div>

<div id="target"></div>
<div id="personalDot"></div>
<video id="vid" playsinline muted></video>
<canvas id="rawL" class="hidden" width="128" height="64"></canvas>
<canvas id="rawR" class="hidden" width="128" height="64"></canvas>
<canvas id="tinyL" class="hidden" width="32" height="16"></canvas>
<canvas id="tinyR" class="hidden" width="32" height="16"></canvas>
<canvas id="irisL" class="hidden" width="24" height="14"></canvas>
<canvas id="irisR" class="hidden" width="24" height="14"></canvas>

<script type="module">
const $ = (id) => document.getElementById(id);
const vid = $("vid");
const rawL = $("rawL"), ctxRawL = rawL.getContext("2d", { willReadFrequently: true });
const rawR = $("rawR"), ctxRawR = rawR.getContext("2d", { willReadFrequently: true });
const cLeft = $("cLeft"), ctxL = cLeft.getContext("2d");
const cRight = $("cRight"), ctxR = cRight.getContext("2d");
const targetEl = $("target");
const personalDot = $("personalDot");
const tinyL = $("tinyL"), ctxTinyL = tinyL.getContext("2d", { willReadFrequently: true });
const tinyR = $("tinyR"), ctxTinyR = tinyR.getContext("2d", { willReadFrequently: true });
let personalModel = null;
let smoothPred = null;

const irisL = $("irisL"), ctxIrisL = irisL.getContext("2d", { willReadFrequently: true });
const irisR = $("irisR"), ctxIrisR = irisR.getContext("2d", { willReadFrequently: true });

async function loadPersonalModel() {
  try {
    const dev = window.innerWidth > window.innerHeight ? "desktop" : "mobile";
    const res = await fetch("/api/scope/model?device=" + dev, { cache: "no-store" });
    if (!res.ok) return;
    const m = await res.json();
    if (m && m.schema === "gaze.personal.eye-crop-rbf.v1" && Array.isArray(m.sv)) {
      m._sv = m.sv.map((row) => Float32Array.from(row));
      personalModel = m;
      const err = m.loocv?.rbfMedPx ?? m.loocv?.rbfMeanPx ?? "?";
      $("sendStatus").textContent = dev + " live (" + m.samples + "n · " + err + "px med)";
    } else if (m && Array.isArray(m.wx) && Array.isArray(m.wy) && Array.isArray(m.mu)) {
      personalModel = m;
      $("sendStatus").textContent = "Model live (" + m.samples + "n · " + (m.loocv?.cropRidgeMeanPx ?? "?") + "px)";
    }
  } catch {}
}
loadPersonalModel();

function extractPatchGray(srcCanvas, dstCtx, sx, sy, sw, sh, dw, dh) {
  dstCtx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, dw, dh);
  const d = dstCtx.getImageData(0, 0, dw, dh).data;
  const n = dw * dh;
  const out = new Float32Array(n);
  let mean = 0;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const v = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255;
    out[i] = v; mean += v;
  }
  mean /= n;
  let sd = 0;
  for (let i = 0; i < n; i++) sd += (out[i] - mean) ** 2;
  sd = Math.sqrt(sd / n) + 1e-6;
  for (let i = 0; i < n; i++) out[i] = (out[i] - mean) / sd;
  return out;
}

function predictPersonal(frame) {
  if (!personalModel) return null;
  let px = 0, py = 0;
  const vw = personalModel.vw || window.innerWidth;
  const vh = personalModel.vh || window.innerHeight;
  if (personalModel.schema === "gaze.personal.eye-crop-rbf.v1") {
    const lx = frame.left.mp.x, ly = frame.left.mp.y, rx = frame.right.mp.x, ry = frame.right.mp.y;
    const bx1 = frame.left.box[0], by1 = frame.left.box[1], bw1 = frame.left.box[2];
    const bx2 = frame.right.box[0], by2 = frame.right.box[1], bw2 = frame.right.box[2];
    const mx = 0.5 * (lx + rx), my = 0.5 * (ly + ry);
    const hx = 0.5 * (bx1 + bx2), hy = 0.5 * (by1 + by2);
    const hs = 0.5 * (bw1 + bw2);
    const roll = (by2 - by1) / (bx2 - bx1 + 1e-6);
    const geo = [lx, ly, rx, ry, mx, my, hx, hy, hs, roll, mx * mx, my * my, mx * my, mx * hs, my * hs, mx * hx, my * hy];
    const pl = extractPatchGray(rawL, ctxIrisL, 24, 10, 80, 44, 24, 14);
    const pr = extractPatchGray(rawR, ctxIrisR, 24, 10, 80, 44, 24, 14);
    const { mug, sdg, mup, sdp, pw, gamma, _sv, ax, ay } = personalModel;
    const x = new Float32Array(17 + 672);
    for (let i = 0; i < 17; i++) x[i] = (geo[i] - mug[i]) / sdg[i];
    for (let i = 0; i < 336; i++) x[17 + i] = pw * (pl[i] - mup[i]) / sdp[i];
    for (let i = 0; i < 336; i++) x[17 + 336 + i] = pw * (pr[i] - mup[336 + i]) / sdp[336 + i];
    for (let j = 0; j < _sv.length; j++) {
      const sv = _sv[j];
      let d2 = 0;
      for (let k = 0; k < x.length; k++) { const diff = x[k] - sv[k]; d2 += diff * diff; }
      let kv;
      if (personalModel.kernel === "matern32") {
        const s = 1.7320508 * gamma * Math.sqrt(d2);
        kv = (1 + s) * Math.exp(-s);
      } else {
        kv = Math.exp(-gamma * d2);
      }
      px += kv * ax[j];
      py += kv * ay[j];
    }
  } else {
    const gl = extractPatchGray(rawL, ctxTinyL, 0, 0, 128, 64, 32, 16);
    const gr = extractPatchGray(rawR, ctxTinyR, 0, 0, 128, 64, 32, 16);
    const geo = [
      frame.left.mp.x, frame.left.mp.y,
      frame.right.mp.x, frame.right.mp.y,
      frame.left.box[0], frame.left.box[1], frame.left.box[2],
      frame.right.box[0], frame.right.box[1], frame.right.box[2],
    ];
    const { mu, sd, wx, wy } = personalModel;
    px = wx[wx.length - 1]; py = wy[wy.length - 1];
    for (let i = 0; i < 512; i++) {
      const kL = i * 2, kR = i * 2 + 1;
      const vL = (gl[i] - mu[kL]) / sd[kL];
      const vR = (gr[i] - mu[kR]) / sd[kR];
      px += vL * wx[kL] + vR * wx[kR];
      py += vL * wy[kL] + vR * wy[kR];
    }
    for (let j = 0; j < 10; j++) {
      const k = 1024 + j;
      const v = (geo[j] * 1.5 - mu[k]) / sd[k];
      px += v * wx[k];
      py += v * wy[k];
    }
  }
  const sx = Math.max(0, Math.min(window.innerWidth, px * (window.innerWidth / vw)));
  const sy = Math.max(0, Math.min(window.innerHeight, py * (window.innerHeight / vh)));
  if (!smoothPred) smoothPred = { x: sx, y: sy };
  else { smoothPred.x += 0.35 * (sx - smoothPred.x); smoothPred.y += 0.35 * (sy - smoothPred.y); }
  return smoothPred;
}

const W = 128, H = 64;
let landmarker = null;
let running = false;
let targetOn = false;
let targetPos = { x: 0.5, y: 0.5 };
let samples = [];
let lastFrame = null;
const subHist = [];
const mpHist = [];

// Guided Timm-Barth subpixel iris (bounded ±10px around MP seed) + cornea-bounded Purkinje #1 glint (r <= 9px)
function findSubpixelIrisAndGlint(imgData, seed) {
  const d = imgData.data;
  const gray = new Float32Array(W * H);
  for (let i = 0, p = 0; i < W * H; i++, p += 4) {
    gray[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
  }

  const sx0 = Math.max(2, Math.floor(seed.x - 24)), sx1 = Math.min(W - 3, Math.ceil(seed.x + 24));
  const sy0 = Math.max(2, Math.floor(seed.y - 20)), sy1 = Math.min(H - 3, Math.ceil(seed.y + 20));
  const gx = new Float32Array(W * H);
  const gy = new Float32Array(W * H);
  const mag = new Float32Array(W * H);
  for (let y = sy0; y <= sy1; y++) {
    for (let x = sx0; x <= sx1; x++) {
      const i = y * W + x;
      const dx = (gray[i + 1] - gray[i - 1]) * 0.5;
      const dy = (gray[i + W] - gray[i - W]) * 0.5;
      const m = Math.hypot(dx, dy);
      if (m > 5) { gx[i] = dx / m; gy[i] = dy / m; mag[i] = m; }
    }
  }

  const evalAt = (cx, cy) => {
    const wDark = Math.pow(Math.max(0.05, (255 - gray[cy * W + cx]) / 255), 1.5);
    let s = 0;
    for (let py = sy0; py <= sy1; py += 2) {
      for (let px = sx0; px <= sx1; px += 2) {
        const pi = py * W + px;
        if (mag[pi] === 0) continue;
        const dx = px - cx, dy = py - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 4 || dist > 22) continue;
        const dot = (dx * gx[pi] + dy * gy[pi]) / dist;
        if (dot > 0) s += dot * dot;
      }
    }
    return s * wDark;
  };

  // Search tightly within ±10px of MediaPipe iris seed (1px step — no eyelid hops!)
  const cx0 = Math.max(8, Math.round(seed.x) - 10), cx1 = Math.min(W - 9, Math.round(seed.x) + 10);
  const cy0 = Math.max(8, Math.round(seed.y) - 10), cy1 = Math.min(H - 9, Math.round(seed.y) + 10);
  let fx = Math.round(seed.x), fy = Math.round(seed.y), fBest = -1;
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const v = evalAt(cx, cy);
      if (v > fBest) { fBest = v; fx = cx; fy = cy; }
    }
  }
  const sL = evalAt(fx - 1, fy), sR = evalAt(fx + 1, fy);
  const sU = evalAt(fx, fy - 1), sD = evalAt(fx, fy + 1);
  const denomX = 2 * (sL - 2 * fBest + sR);
  const denomY = 2 * (sU - 2 * fBest + sD);
  const subX = fx + (Math.abs(denomX) > 1e-6 ? Math.max(-0.5, Math.min(0.5, (sL - sR) / denomX)) : 0);
  const subY = fy + (Math.abs(denomY) > 1e-6 ? Math.max(-0.5, Math.min(0.5, (sU - sD) / denomY)) : 0);

  // Purkinje #1 corneal glint: strictly inside cornea (radius <= 9px from iris center!)
  let maxLum = 0, glX = subX, glY = subY;
  const rMax = 9;
  for (let y = Math.max(2, Math.floor(subY - rMax)); y <= Math.min(H - 3, Math.ceil(subY + rMax)); y++) {
    for (let x = Math.max(2, Math.floor(subX - rMax)); x <= Math.min(W - 3, Math.ceil(subX + rMax)); x++) {
      if ((x - subX) ** 2 + (y - subY) ** 2 > rMax * rMax) continue;
      const lum = gray[y * W + x];
      if (lum > maxLum) { maxLum = lum; glX = x; glY = y; }
    }
  }
  let sumW = 0, sumX = 0, sumY = 0;
  const thresh = maxLum * 0.88;
  for (let y = Math.max(0, glY - 2); y <= Math.min(H - 1, glY + 2); y++) {
    for (let x = Math.max(0, glX - 2); x <= Math.min(W - 1, glX + 2); x++) {
      const w = Math.max(0, gray[y * W + x] - thresh);
      sumW += w; sumX += x * w; sumY += y * w;
    }
  }
  const glint = sumW > 0 ? { x: sumX / sumW, y: sumY / sumW, lum: maxLum } : { x: glX, y: glY, lum: maxLum };
  return { iris: { x: subX, y: subY }, glint };
}

function drawEye(ctx, rawCanvas, res, mpLocal) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 512, 256);
  ctx.drawImage(rawCanvas, 0, 0, 512, 256);
  const s = 4;
  ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mpLocal.x * s, mpLocal.y * s, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2;
  const ix = res.iris.x * s, iy = res.iris.y * s;
  ctx.beginPath();
  ctx.moveTo(ix - 16, iy); ctx.lineTo(ix + 16, iy);
  ctx.moveTo(ix, iy - 16); ctx.lineTo(ix, iy + 16);
  ctx.stroke();
  ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2;
  const gx = res.glint.x * s, gy = res.glint.y * s;
  ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.stroke();
}

function std2d(arr) {
  if (arr.length < 4) return 0;
  let mx = 0, my = 0;
  for (const p of arr) { mx += p.x; my += p.y; }
  mx /= arr.length; my /= arr.length;
  let v = 0;
  for (const p of arr) v += (p.x - mx) ** 2 + (p.y - my) ** 2;
  return Math.sqrt(v / arr.length);
}

function cropEye(lms, idxA, idxB, irisIdx, dstCtx) {
  const vw = vid.videoWidth, vh = vid.videoHeight;
  const ax = lms[idxA].x * vw, ay = lms[idxA].y * vh;
  const bx = lms[idxB].x * vw, by = lms[idxB].y * vh;
  const cx = (ax + bx) * 0.5, cy = (ay + by) * 0.5;
  const eyeW = Math.max(40, Math.hypot(bx - ax, by - ay) * 1.9);
  const eyeH = eyeW * 0.5;
  const sx = Math.max(0, Math.min(vw - eyeW, cx - eyeW * 0.5));
  const sy = Math.max(0, Math.min(vh - eyeH, cy - eyeH * 0.5));
  dstCtx.drawImage(vid, sx, sy, eyeW, eyeH, 0, 0, W, H);
  const mpLocal = {
    x: ((lms[irisIdx].x * vw) - sx) * (W / eyeW),
    y: ((lms[irisIdx].y * vh) - sy) * (H / eyeH),
  };
  return { sx, sy, sw: eyeW, sh: eyeH, mpLocal };
}

function moveTarget() {
  targetPos = {
    x: 0.1 + Math.random() * 0.8,
    y: 0.14 + Math.random() * 0.68,
  };
  targetEl.style.left = (targetPos.x * 100) + "vw";
  targetEl.style.top = (targetPos.y * 100) + "vh";
}

function captureSample(screenX, screenY) {
  if (!lastFrame) return;
  samples.push({
    t: Date.now(),
    sx: Math.round(screenX),
    sy: Math.round(screenY),
    vw: window.innerWidth,
    vh: window.innerHeight,
    sensor: [vid.videoWidth, vid.videoHeight],
    left: lastFrame.left,
    right: lastFrame.right,
    leftCropPng: rawL.toDataURL("image/png"),
    rightCropPng: rawR.toDataURL("image/png"),
  });
  $("btnSnap").textContent = "Snap (" + samples.length + ")";
  $("btnSend").disabled = false;
  $("btnExport").disabled = false;
  if (targetOn) moveTarget();
}

function loop() {
  if (!running) return;
  const t0 = performance.now();
  if (vid.readyState >= 2 && landmarker) {
    const out = landmarker.detectForVideo(vid, t0);
    const lms = out?.faceLandmarks?.[0];
    if (lms && lms.length >= 478) {
      const lBox = cropEye(lms, 33, 133, 468, ctxRawL);
      const rBox = cropEye(lms, 362, 263, 473, ctxRawR);
      const lRes = findSubpixelIrisAndGlint(ctxRawL.getImageData(0, 0, W, H), lBox.mpLocal);
      const rRes = findSubpixelIrisAndGlint(ctxRawR.getImageData(0, 0, W, H), rBox.mpLocal);

      drawEye(ctxL, rawL, lRes, lBox.mpLocal);
      drawEye(ctxR, rawR, rRes, rBox.mpLocal);

      const subAvg = { x: (lRes.iris.x + rRes.iris.x) * 0.5, y: (lRes.iris.y + rRes.iris.y) * 0.5 };
      const mpAvg = { x: (lBox.mpLocal.x + rBox.mpLocal.x) * 0.5, y: (lBox.mpLocal.y + rBox.mpLocal.y) * 0.5 };
      subHist.push(subAvg); if (subHist.length > 30) subHist.shift();
      mpHist.push(mpAvg); if (mpHist.length > 30) mpHist.shift();

      $("mSubSigma").textContent = std2d(subHist).toFixed(2) + " px";
      $("mMpSigma").textContent = std2d(mpHist).toFixed(2) + " px";
      $("mGlint").textContent = Math.round((lRes.glint.lum + rRes.glint.lum) * 0.5) + " lum";
      $("lReadout").textContent = "(" + (lRes.iris.x - lRes.glint.x).toFixed(1) + "," + (lRes.iris.y - lRes.glint.y).toFixed(1) + ")";
      $("rReadout").textContent = "(" + (rRes.iris.x - rRes.glint.x).toFixed(1) + "," + (rRes.iris.y - rRes.glint.y).toFixed(1) + ")";
      $("mMs").textContent = (performance.now() - t0).toFixed(1) + " ms";

      lastFrame = {
        left: { iris: lRes.iris, glint: lRes.glint, mp: lBox.mpLocal, box: [lBox.sx, lBox.sy, lBox.sw, lBox.sh] },
        right: { iris: rRes.iris, glint: rRes.glint, mp: rBox.mpLocal, box: [rBox.sx, rBox.sy, rBox.sw, rBox.sh] },
      };
      if (personalModel) {
        const pred = predictPersonal(lastFrame);
        if (pred) {
          personalDot.style.display = "block";
          personalDot.style.left = pred.x.toFixed(1) + "px";
          personalDot.style.top = pred.y.toFixed(1) + "px";
        }
      }
    }
  }
  requestAnimationFrame(loop);
}

$("btnStart").onclick = async () => {
  $("btnStart").disabled = true;
  $("btnStart").textContent = "Loading...";
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 }, facingMode: "user" },
    audio: false,
  });
  vid.srcObject = stream;
  await vid.play();
  const st = stream.getVideoTracks()[0].getSettings();
  $("mSensor").textContent = (st.width || vid.videoWidth) + "×" + (st.height || vid.videoHeight) + " @" + Math.round(st.frameRate || 30);

  const mp = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs");
  const fileset = await mp.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  landmarker = await mp.FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numFaces: 1,
  });

  running = true;
  $("btnStart").textContent = "Live";
  $("btnStart").className = "active";
  $("btnTarget").disabled = false;
  $("btnSnap").disabled = false;
  requestAnimationFrame(loop);
};

$("btnTarget").onclick = () => {
  targetOn = !targetOn;
  $("btnTarget").textContent = "Target: " + (targetOn ? "On" : "Off");
  $("btnTarget").className = targetOn ? "active" : "";
  targetEl.style.display = targetOn ? "block" : "none";
  if (targetOn) moveTarget();
};

$("btnSnap").onclick = () => {
  if (!running) return;
  if (targetOn) {
    captureSample(targetPos.x * window.innerWidth, targetPos.y * window.innerHeight);
  } else {
    captureSample(window.innerWidth * 0.5, window.innerHeight * 0.5);
  }
};

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && targetOn && running) {
    e.preventDefault();
    captureSample(targetPos.x * window.innerWidth, targetPos.y * window.innerHeight);
  }
});


$("btnSend").onclick = async () => {
  if (!samples.length) return;
  const btn = $("btnSend");
  const st = $("sendStatus");
  btn.disabled = true;
  btn.textContent = "Sending…";
  st.textContent = "";
  try {
    const body = samples.map((s) => JSON.stringify(s)).join("\\n") + "\\n";
    const res = await fetch("/api/scope/upload", {
      method: "POST",
      headers: { "content-type": "application/x-ndjson" },
      body,
    });
    const out = await res.json();
    if (!res.ok || !out.ok) throw new Error(out.error || ("HTTP " + res.status));
    btn.textContent = "Sent " + out.count + " ✓";
    btn.className = "active";
    st.textContent = "Uploaded " + out.count + " samples (" + Math.round(out.bytes / 1024) + " KB) → trainer ready";
  } catch (err) {
    btn.textContent = "Retry";
    st.textContent = "Upload failed: " + (err?.message || err);
  } finally {
    btn.disabled = false;
  }
};

$("btnExport").onclick = () => {
  const blob = new Blob([samples.map((s) => JSON.stringify(s)).join("\\n") + "\\n"], { type: "application/x-ndjson" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "eye-scope-dataset.jsonl";
  a.click();
};
</script>
</body>
</html>
`;
