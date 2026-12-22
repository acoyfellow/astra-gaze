// Eye Optics Microscope & Subpixel Instrument (/scope)
// Native 1080p raw eye crops (128x64) + Timm-Barth subpixel iris + Purkinje #1 corneal glint + JSONL recorder

export const SCOPE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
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
    --bad: #f87171;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    background: var(--bg); color: var(--fg);
    font: 12px/1.5 ui-monospace, "SF Mono", Menlo, monospace;
    min-height: 100vh; overflow-x: hidden;
  }
  header {
    display: flex; align-items: baseline; justify-content: space-between;
    padding: 14px 20px; border-bottom: 1px solid var(--line); gap: 16px; flex-wrap: wrap;
  }
  .brand { font-weight: 700; letter-spacing: 0.04em; }
  .brand span { color: var(--mut); font-weight: 400; }
  .nav { display: flex; gap: 12px; align-items: center; }
  a { color: var(--mut); text-decoration: none; }
  a:hover { color: var(--fg); }
  button {
    background: #141413; color: var(--fg); border: 1px solid #2e2e2b;
    padding: 6px 12px; font: inherit; cursor: pointer;
  }
  button:hover { border-color: var(--fg); }
  button.primary { background: var(--fg); color: var(--bg); border-color: var(--fg); font-weight: 700; }
  button:disabled { opacity: 0.4; cursor: default; }

  main { max-width: 1120px; margin: 0 auto; padding: 20px; display: grid; gap: 20px; }

  .strip {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    border-top: 1px solid var(--line); border-bottom: 1px solid var(--line);
  }
  .cell { padding: 12px 14px; border-right: 1px solid var(--line); }
  .cell:last-child { border-right: none; }
  .k { color: var(--mut); font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; }
  .v { font-size: 16px; font-weight: 700; margin-top: 2px; }
  .v.cyan { color: var(--cyan); }
  .v.amber { color: var(--amber); }
  .v.mag { color: var(--mag); }
  .v.good { color: var(--good); }

  .eyes {
    display: grid; grid-template-columns: 1fr 1fr; gap: 20px;
  }
  @media (max-width: 780px) { .eyes { grid-template-columns: 1fr; } }
  .eye-box { border: 1px solid var(--line); padding: 12px; }
  .eye-head {
    display: flex; justify-content: space-between; align-items: baseline;
    margin-bottom: 10px; color: var(--mut); font-size: 11px;
  }
  .eye-head strong { color: var(--fg); }
  canvas.zoom {
    width: 100%; aspect-ratio: 2 / 1; display: block;
    background: #050505; image-rendering: pixelated; border: 1px solid var(--line);
  }
  .legend {
    display: flex; gap: 16px; flex-wrap: wrap; margin-top: 10px; font-size: 11px; color: var(--mut);
  }
  .dot { display: inline-block; width: 8px; height: 8px; margin-right: 5px; vertical-align: middle; }

  .rec-bar {
    display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;
    border: 1px solid var(--line); padding: 14px 16px;
  }
  .rec-info { color: var(--mut); }
  .rec-info strong { color: var(--fg); }

  #target {
    position: fixed; width: 22px; height: 22px; border-radius: 50%;
    border: 2px solid var(--good); background: rgba(74, 222, 128, 0.25);
    transform: translate(-50%, -50%); pointer-events: none; z-index: 99; display: none;
  }
  #target::after {
    content: ""; position: absolute; left: 50%; top: 50%; width: 4px; height: 4px;
    border-radius: 50%; background: #fff; transform: translate(-50%, -50%);
  }
  video, canvas.hidden { display: none; }
</style>
</head>
<body>
<header>
  <div class="brand">gaze / scope <span>— native 1080p subpixel eye optics instrument</span></div>
  <div class="nav">
    <a href="/">← gaze reader</a>
    <button id="btnStart" class="primary">start 1080p camera</button>
    <button id="btnTarget" disabled>calibration target: off</button>
    <button id="btnExport" disabled>export jsonl (0)</button>
  </div>
</header>

<main>
  <section class="strip">
    <div class="cell"><div class="k">Sensor</div><div class="v" id="mSensor">—</div></div>
    <div class="cell"><div class="k">Subpixel Iris σ (px)</div><div class="v cyan" id="mSubSigma">—</div></div>
    <div class="cell"><div class="k">MediaPipe Iris σ (px)</div><div class="v mag" id="mMpSigma">—</div></div>
    <div class="cell"><div class="k">Glint (Purkinje #1)</div><div class="v amber" id="mGlint">—</div></div>
    <div class="cell"><div class="k">Compute / frame</div><div class="v good" id="mMs">—</div></div>
  </section>

  <section class="eyes">
    <div class="eye-box">
      <div class="eye-head"><strong>LEFT EYE (128×64 native)</strong><span id="lReadout">—</span></div>
      <canvas id="cLeft" class="zoom" width="512" height="256"></canvas>
    </div>
    <div class="eye-box">
      <div class="eye-head"><strong>RIGHT EYE (128×64 native)</strong><span id="rReadout">—</span></div>
      <canvas id="cRight" class="zoom" width="512" height="256"></canvas>
    </div>
  </section>

  <div class="legend">
    <span><i class="dot" style="background:var(--cyan)"></i>Subpixel Timm-Barth iris (0.01 px)</span>
    <span><i class="dot" style="background:var(--amber)"></i>Purkinje #1 corneal glint</span>
    <span><i class="dot" style="background:var(--mag)"></i>MediaPipe landmark iris</span>
  </div>

  <section class="rec-bar">
    <div class="rec-info">
      <strong>Raw Eye-Crop Recorder:</strong> toggle <em>calibration target</em>, look straight at the green dot, and press <strong>Space</strong> (or click anywhere) to capture raw 128×64 left+right eye crops + subpixel iris/glint + head pose for MLX/Clef training.
    </div>
    <div><strong id="mSamples">0</strong> samples</div>
  </section>
</main>

<div id="target"></div>
<video id="vid" playsinline muted></video>
<canvas id="rawL" class="hidden" width="128" height="64"></canvas>
<canvas id="rawR" class="hidden" width="128" height="64"></canvas>

<script type="module">
const $ = (id) => document.getElementById(id);
const vid = $("vid");
const rawL = $("rawL"), ctxRawL = rawL.getContext("2d", { willReadFrequently: true });
const rawR = $("rawR"), ctxRawR = rawR.getContext("2d", { willReadFrequently: true });
const cLeft = $("cLeft"), ctxL = cLeft.getContext("2d");
const cRight = $("cRight"), ctxR = cRight.getContext("2d");
const targetEl = $("target");

const W = 128, H = 64;
let landmarker = null;
let running = false;
let targetOn = false;
let targetPos = { x: 0.5, y: 0.5 };
let samples = [];
let lastFrame = null;

// Rolling 30-frame jitter buffers
const subHist = [];
const mpHist = [];

// Timm-Barth gradient dot-product iris center + 2D parabolic subpixel refinement
function findSubpixelIrisAndGlint(imgData) {
  const d = imgData.data;
  const gray = new Float32Array(W * H);
  for (let i = 0, p = 0; i < W * H; i++, p += 4) {
    gray[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
  }

  // Sobel gradients
  const gx = new Float32Array(W * H);
  const gy = new Float32Array(W * H);
  const mag = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const dx = (gray[i + 1] - gray[i - 1]) * 0.5;
      const dy = (gray[i + W] - gray[i - W]) * 0.5;
      const m = Math.hypot(dx, dy);
      if (m > 6) {
        gx[i] = dx / m;
        gy[i] = dy / m;
        mag[i] = m;
      }
    }
  }

  // Evaluate Timm-Barth objective on central ROI (2px stride for coarse, then 1px + parabolic)
  const x0 = 24, x1 = W - 24, y0 = 12, y1 = H - 12;
  const score = new Float32Array(W * H);
  let bestS = -1, bx = W >> 1, by = H >> 1;

  for (let cy = y0; cy < y1; cy += 2) {
    for (let cx = x0; cx < x1; cx += 2) {
      // Weight darker pixels higher (pupil/iris center is dark)
      const wDark = Math.max(0.05, (255 - gray[cy * W + cx]) / 255);
      let s = 0;
      for (let py = y0; py < y1; py += 2) {
        for (let px = x0; px < x1; px += 2) {
          const pi = py * W + px;
          if (mag[pi] === 0) continue;
          const dx = px - cx, dy = py - cy;
          const dist = Math.hypot(dx, dy);
          if (dist < 4 || dist > 26) continue;
          const dot = (dx * gx[pi] + dy * gy[pi]) / dist;
          if (dot > 0) s += dot * dot;
        }
      }
      const val = s * wDark;
      score[cy * W + cx] = val;
      if (val > bestS) { bestS = val; bx = cx; by = cy; }
    }
  }

  // Fine 1px neighborhood + 2D parabolic subpixel peak
  const evalAt = (cx, cy) => {
    const wDark = Math.max(0.05, (255 - gray[cy * W + cx]) / 255);
    let s = 0;
    for (let py = y0; py < y1; py += 2) {
      for (let px = x0; px < x1; px += 2) {
        const pi = py * W + px;
        if (mag[pi] === 0) continue;
        const dx = px - cx, dy = py - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 4 || dist > 26) continue;
        const dot = (dx * gx[pi] + dy * gy[pi]) / dist;
        if (dot > 0) s += dot * dot;
      }
    }
    return s * wDark;
  };

  let fx = bx, fy = by, fBest = evalAt(bx, by);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const v = evalAt(bx + dx, by + dy);
      if (v > fBest) { fBest = v; fx = bx + dx; fy = by + dy; }
    }
  }
  const sL = evalAt(fx - 1, fy), sR = evalAt(fx + 1, fy);
  const sU = evalAt(fx, fy - 1), sD = evalAt(fx, fy + 1);
  const denomX = 2 * (sL - 2 * fBest + sR);
  const denomY = 2 * (sU - 2 * fBest + sD);
  const subX = fx + (Math.abs(denomX) > 1e-6 ? Math.max(-0.5, Math.min(0.5, (sL - sR) / denomX)) : 0);
  const subY = fy + (Math.abs(denomY) > 1e-6 ? Math.max(-0.5, Math.min(0.5, (sU - sD) / denomY)) : 0);

  // Purkinje #1 corneal glint: brightest specular peak within 16px of iris center
  let maxLum = 0, glX = subX, glY = subY;
  for (let y = Math.max(2, Math.floor(subY - 16)); y <= Math.min(H - 3, Math.ceil(subY + 16)); y++) {
    for (let x = Math.max(2, Math.floor(subX - 16)); x <= Math.min(W - 3, Math.ceil(subX + 16)); x++) {
      const lum = gray[y * W + x];
      if (lum > maxLum) { maxLum = lum; glX = x; glY = y; }
    }
  }
  // Subpixel intensity-weighted centroid in 5x5 around glint peak
  let sumW = 0, sumX = 0, sumY = 0;
  const thresh = maxLum * 0.85;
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
  // MediaPipe iris (magenta)
  ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(mpLocal.x * s, mpLocal.y * s, 6, 0, Math.PI * 2); ctx.stroke();
  // Subpixel Timm-Barth iris (cyan)
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5;
  const ix = res.iris.x * s, iy = res.iris.y * s;
  ctx.beginPath();
  ctx.moveTo(ix - 14, iy); ctx.lineTo(ix + 14, iy);
  ctx.moveTo(ix, iy - 14); ctx.lineTo(ix, iy + 14);
  ctx.stroke();
  // Corneal glint (amber)
  ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 1.5;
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
    x: 0.08 + Math.random() * 0.84,
    y: 0.12 + Math.random() * 0.78,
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
  $("mSamples").textContent = String(samples.length);
  $("btnExport").textContent = "export jsonl (" + samples.length + ")";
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
      const lRes = findSubpixelIrisAndGlint(ctxRawL.getImageData(0, 0, W, H));
      const rRes = findSubpixelIrisAndGlint(ctxRawR.getImageData(0, 0, W, H));

      drawEye(ctxL, rawL, lRes, lBox.mpLocal);
      drawEye(ctxR, rawR, rRes, rBox.mpLocal);

      const subAvg = { x: (lRes.iris.x + rRes.iris.x) * 0.5, y: (lRes.iris.y + rRes.iris.y) * 0.5 };
      const mpAvg = { x: (lBox.mpLocal.x + rBox.mpLocal.x) * 0.5, y: (lBox.mpLocal.y + rBox.mpLocal.y) * 0.5 };
      subHist.push(subAvg); if (subHist.length > 30) subHist.shift();
      mpHist.push(mpAvg); if (mpHist.length > 30) mpHist.shift();

      $("mSubSigma").textContent = std2d(subHist).toFixed(2) + " px";
      $("mMpSigma").textContent = std2d(mpHist).toFixed(2) + " px";
      $("mGlint").textContent = Math.round((lRes.glint.lum + rRes.glint.lum) * 0.5) + " lum";
      $("lReadout").textContent = "iris (" + lRes.iris.x.toFixed(2) + ", " + lRes.iris.y.toFixed(2) + ") · vec (" + (lRes.iris.x - lRes.glint.x).toFixed(2) + ", " + (lRes.iris.y - lRes.glint.y).toFixed(2) + ")";
      $("rReadout").textContent = "iris (" + rRes.iris.x.toFixed(2) + ", " + rRes.iris.y.toFixed(2) + ") · vec (" + (rRes.iris.x - rRes.glint.x).toFixed(2) + ", " + (rRes.iris.y - rRes.glint.y).toFixed(2) + ")";
      $("mMs").textContent = (performance.now() - t0).toFixed(1) + " ms";

      lastFrame = {
        left: { iris: lRes.iris, glint: lRes.glint, mp: lBox.mpLocal, box: [lBox.sx, lBox.sy, lBox.sw, lBox.sh] },
        right: { iris: rRes.iris, glint: rRes.glint, mp: rBox.mpLocal, box: [rBox.sx, rBox.sy, rBox.sw, rBox.sh] },
      };
    }
  }
  requestAnimationFrame(loop);
}

$("btnStart").onclick = async () => {
  $("btnStart").disabled = true;
  $("btnStart").textContent = "loading 1080p + mp...";
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 }, facingMode: "user" },
    audio: false,
  });
  vid.srcObject = stream;
  await vid.play();
  const st = stream.getVideoTracks()[0].getSettings();
  $("mSensor").textContent = (st.width || vid.videoWidth) + "×" + (st.height || vid.videoHeight) + " @ " + Math.round(st.frameRate || 30) + "fps";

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
  $("btnStart").textContent = "live";
  $("btnTarget").disabled = false;
  requestAnimationFrame(loop);
};

$("btnTarget").onclick = () => {
  targetOn = !targetOn;
  $("btnTarget").textContent = "calibration target: " + (targetOn ? "on" : "off");
  targetEl.style.display = targetOn ? "block" : "none";
  if (targetOn) moveTarget();
};

window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && targetOn && running) {
    e.preventDefault();
    captureSample(targetPos.x * window.innerWidth, targetPos.y * window.innerHeight);
  }
});

window.addEventListener("click", (e) => {
  if (!running || e.target.closest("button, a")) return;
  if (targetOn) {
    captureSample(targetPos.x * window.innerWidth, targetPos.y * window.innerHeight);
  } else {
    captureSample(e.clientX, e.clientY);
  }
});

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
