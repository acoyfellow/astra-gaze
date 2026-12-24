export const PILOT_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>gaze · hands + face pilot</title>
<style>
  :root {
    --bg: #0a0a0a; --panel: #111112; --line: #232326; --fg: #ededf0; --mut: #8a8a93;
    --good: #34d399; --accent: #38bdf8; --warn: #fbbf24; --bad: #f87171;
    --mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0; background: var(--bg); color: var(--fg);
    font: 13px/1.45 var(--mono); min-height: 100dvh; overflow-x: hidden;
  }
  header {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
    padding: 12px 16px; border-bottom: 1px solid var(--line); background: var(--bg);
    position: sticky; top: 0; z-index: 20;
  }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 600; letter-spacing: -0.01em; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--mut); display: inline-block; }
  .dot.live { background: var(--good); box-shadow: 0 0 8px var(--good); }
  .dot.brake { background: var(--warn); box-shadow: 0 0 8px var(--warn); }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  button, a.btn {
    background: var(--panel); color: var(--fg); border: 1px solid var(--line);
    border-radius: 4px; padding: 6px 10px; font: 500 12px/1 var(--mono);
    cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;
  }
  button.primary { background: var(--fg); color: var(--bg); border-color: var(--fg); }
  button:disabled { opacity: 0.4; cursor: default; }
  label.tog { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--mut); cursor: pointer; user-select: none; }
  label.tog input { accent-color: var(--accent); }

  main {
    display: grid; grid-template-columns: 1.25fr 1fr; gap: 1px; background: var(--line);
    min-height: calc(100dvh - 50px);
  }
  @media (max-width: 860px) { main { grid-template-columns: 1fr; } }
  section { background: var(--bg); padding: 16px; display: flex; flex-direction: column; gap: 14px; }

  .sec-head {
    display: flex; align-items: baseline; justify-content: space-between;
    border-bottom: 1px solid var(--line); padding-bottom: 8px;
  }
  .sec-head h2 { margin: 0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); }
  .stat { font-size: 11px; color: var(--mut); }

  /* Live gaze + hand signal grid */
  .signals { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  @media (max-width: 600px) { .signals { grid-template-columns: repeat(2, 1fr); } }
  .sig {
    border: 1px solid var(--line); background: var(--panel); border-radius: 4px; padding: 10px;
    transition: border-color 120ms ease, background 120ms ease;
  }
  .sig .k { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); }
  .sig .v { font-size: 14px; font-weight: 600; margin-top: 4px; }
  .sig.hot { border-color: var(--good); background: rgba(52, 211, 153, 0.08); }
  .sig.warn { border-color: var(--warn); background: rgba(251, 191, 36, 0.08); }

  /* Glance-friendly action pads (Voronoi intent targets) */
  .pads { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .pad {
    border: 1px solid var(--line); background: var(--panel); border-radius: 6px;
    padding: 18px 12px; text-align: left; cursor: pointer; position: relative;
    transition: border-color 120ms ease, background 120ms ease, transform 80ms ease;
  }
  .pad .t { font-size: 13px; font-weight: 600; color: var(--fg); }
  .pad .s { font-size: 11px; color: var(--mut); margin-top: 4px; }
  .pad.focused { border-color: var(--good); background: rgba(52, 211, 153, 0.10); }
  .pad.fired { border-color: var(--accent); background: rgba(56, 189, 248, 0.18); transform: scale(0.98); }

  /* Inline training surface */
  .train-box {
    border: 1px solid var(--line); background: var(--panel); border-radius: 6px;
    position: relative; height: 220px; overflow: hidden; cursor: crosshair;
  }
  .train-hint {
    position: absolute; inset: 0; display: grid; place-items: center; text-align: center;
    padding: 16px; color: var(--mut); font-size: 12px; pointer-events: none;
  }
  .train-dot {
    position: absolute; width: 14px; height: 14px; border-radius: 50%;
    border: 2px solid var(--accent); background: rgba(56, 189, 248, 0.25);
    transform: translate(-50%, -50%); pointer-events: none; transition: left 180ms ease, top 180ms ease;
  }

  /* Camera & event log */
  .cam-wrap {
    position: relative; border: 1px solid var(--line); border-radius: 6px; overflow: hidden;
    background: #000; aspect-ratio: 16 / 9;
  }
  video#cam { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
  canvas#overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .log {
    border: 1px solid var(--line); background: var(--panel); border-radius: 6px;
    padding: 10px 12px; font-size: 11px; color: var(--mut); height: 150px; overflow: auto;
    white-space: pre-wrap;
  }

  /* Floating gaze reticle */
  #reticle {
    position: fixed; width: 22px; height: 22px; border-radius: 50%;
    border: 2px solid var(--accent); background: rgba(56, 189, 248, 0.15);
    transform: translate(-50%, -50%); pointer-events: none; z-index: 9999; display: none;
    transition: border-color 80ms ease, transform 80ms ease;
  }
  #reticle.pinch { border-color: var(--good); background: rgba(52, 211, 153, 0.35); transform: translate(-50%, -50%) scale(0.75); }
  #reticle.brake { border-color: var(--warn); background: rgba(251, 191, 36, 0.2); }
</style>
</head>
<body>
<header>
  <div class="brand">
    <span class="dot" id="statusDot"></span>
    <span>gaze · hands + face pilot</span>
    <span class="stat" id="modelStat">loading model…</span>
  </div>
  <div class="controls">
    <button id="btnStart" class="primary">Start camera</button>
    <label class="tog" title="Warp & click macOS cursor on Pinch via ws://127.0.0.1:8799"><input type="checkbox" id="chkBridge" checked> OS Look+Pinch</label>
    <label class="tog" title="Also move macOS cursor continuously while looking"><input type="checkbox" id="chkFollow"> Continuous move</label>
    <button id="btnSend" disabled>Send 0</button>
    <a class="btn" href="/scope">Scope</a>
    <a class="btn" href="/">Reader</a>
  </div>
</header>

<main>
  <section>
    <div class="sec-head">
      <h2>Live Intent · Eyes + Hands + Face</h2>
      <span class="stat" id="fpsStat">— Hz</span>
    </div>

    <div class="signals">
      <div class="sig" id="sigEyes"><div class="k">Eyes (3/2)</div><div class="v" id="valEyes">idle</div></div>
      <div class="sig" id="sigHand"><div class="k">Hand</div><div class="v" id="valHand">none</div></div>
      <div class="sig" id="sigFace"><div class="k">Face</div><div class="v" id="valFace">neutral</div></div>
      <div class="sig" id="sigBridge"><div class="k">macOS Bridge</div><div class="v" id="valBridge">off</div></div>
    </div>

    <div class="sec-head">
      <h2>Look + Pinch Pads</h2>
      <span class="stat">Look at a pad · Pinch to fire · Open palm to brake</span>
    </div>

    <div class="pads" id="pads">
      <button class="pad" data-act="approve"><div class="t">Approve</div><div class="s">confirm / return</div></button>
      <button class="pad" data-act="scrollUp"><div class="t">Scroll Up</div><div class="s">scroll macOS ↑</div></button>
      <button class="pad" data-act="scrollDown"><div class="t">Scroll Down</div><div class="s">scroll macOS ↓</div></button>
      <button class="pad" data-act="space"><div class="t">Space / Play</div><div class="s">send Space key</div></button>
      <button class="pad" data-act="escape"><div class="t">Cancel / Esc</div><div class="s">send Escape</div></button>
      <button class="pad" data-act="snap"><div class="t">Snap Sample</div><div class="s">train eye model</div></button>
    </div>

    <div class="sec-head">
      <h2>Inline Trainer · Click or Pinch the dot to tighten your model</h2>
      <span class="stat" id="trainStat">0 samples queued</span>
    </div>

    <div class="train-box" id="trainBox">
      <div class="train-hint">Look at the cyan dot and click it (or press Space) to record a real 1920×1080 eye-crop sample. Hit <b>Send</b> to upload to R2.</div>
      <div class="train-dot" id="trainDot" style="left:50%;top:50%"></div>
    </div>
  </section>

  <section>
    <div class="sec-head">
      <h2>Sensor Feed · 1920×1080 Local Only</h2>
      <span class="stat" id="camStat">camera off</span>
    </div>

    <div class="cam-wrap">
      <video id="cam" playsinline muted></video>
      <canvas id="overlay"></canvas>
    </div>

    <div class="sec-head">
      <h2>Gesture & Bridge Log</h2>
      <span class="stat">Pinch=Click · Pinch+Drag=Scroll · Palm=Brake · Smile=Enter</span>
    </div>
    <div class="log" id="log">Ready. Hit Start camera to load Personal Matérn-3/2 + HandLandmarker.\n</div>
  </section>
</main>

<div id="reticle"></div>

<script type="module">
import { FaceLandmarker, HandLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";

const $ = (id) => document.getElementById(id);
const cam = $("cam"), overlay = $("overlay"), octx = overlay.getContext("2d");
const reticle = $("reticle"), logEl = $("log");
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function log(msg) {
  const t = new Date().toTimeString().slice(0, 8);
  logEl.textContent = "[" + t + "] " + msg + "\\n" + logEl.textContent.slice(0, 3500);
}

// --- Personal Matérn-3/2 eye-crop engine ---
let personalModel = null;
const rawL = document.createElement("canvas"); rawL.width = 128; rawL.height = 64;
const rawR = document.createElement("canvas"); rawR.width = 128; rawR.height = 64;
const irisL = document.createElement("canvas"); irisL.width = 24; irisL.height = 14;
const irisR = document.createElement("canvas"); irisR.width = 24; irisR.height = 14;
const ctxRawL = rawL.getContext("2d", { willReadFrequently: true });
const ctxRawR = rawR.getContext("2d", { willReadFrequently: true });
const ctxIrisL = irisL.getContext("2d", { willReadFrequently: true });
const ctxIrisR = irisR.getContext("2d", { willReadFrequently: true });

async function loadPersonalModel() {
  try {
    const dev = innerWidth > innerHeight ? "desktop" : "mobile";
    const res = await fetch("/api/scope/model?device=" + dev, { cache: "no-store" });
    if (!res.ok) { $("modelStat").textContent = "no personal model"; return; }
    const m = await res.json();
    if (m && m.schema === "gaze.personal.eye-crop-rbf.v1" && Array.isArray(m.sv)) {
      m._sv = m.sv.map(r => Float32Array.from(r));
      personalModel = m;
      $("modelStat").textContent = dev + " 3/2 · " + m.samples + "n · " + (m.loocv?.rbfMedPx ?? "?") + "px";
      log("Loaded personal Matérn-3/2 (" + dev + ", " + m.samples + "n, " + m.loocv?.rbfMedPx + "px med)");
    }
  } catch (e) {
    $("modelStat").textContent = "model load failed";
  }
}
loadPersonalModel();

function cropEye(lm, idxA, idxB, irisIdx, dstCtx) {
  const vw = cam.videoWidth, vh = cam.videoHeight;
  const ax = lm[idxA].x * vw, ay = lm[idxA].y * vh;
  const bx = lm[idxB].x * vw, by = lm[idxB].y * vh;
  const cx = (ax + bx) * 0.5, cy = (ay + by) * 0.5;
  const eyeW = Math.max(40, Math.hypot(bx - ax, by - ay) * 1.9);
  const eyeH = eyeW * 0.5;
  const sx = clamp(cx - eyeW * 0.5, 0, Math.max(0, vw - eyeW));
  const sy = clamp(cy - eyeH * 0.5, 0, Math.max(0, vh - eyeH));
  dstCtx.drawImage(cam, sx, sy, eyeW, eyeH, 0, 0, 128, 64);
  return { sx, sy, sw: eyeW, sh: eyeH, mx: ((lm[irisIdx].x * vw) - sx) * (128 / eyeW), my: ((lm[irisIdx].y * vh) - sy) * (64 / eyeH) };
}

function extractPatch(src, dstCtx) {
  dstCtx.drawImage(src, 24, 10, 80, 44, 0, 0, 24, 14);
  const d = dstCtx.getImageData(0, 0, 24, 14).data;
  const out = new Float32Array(336);
  let mean = 0;
  for (let i = 0, p = 0; i < 336; i++, p += 4) { const v = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255; out[i] = v; mean += v; }
  mean /= 336;
  let sd = 0;
  for (let i = 0; i < 336; i++) sd += (out[i] - mean) ** 2;
  sd = Math.sqrt(sd / 336) + 1e-6;
  for (let i = 0; i < 336; i++) out[i] = (out[i] - mean) / sd;
  return out;
}

let lastCrops = null;
function predictGaze(lm) {
  if (!lm || lm.length < 478 || !cam.videoWidth) return null;
  const lb = cropEye(lm, 33, 133, 468, ctxRawL);
  const rb = cropEye(lm, 362, 263, 473, ctxRawR);
  lastCrops = { lb, rb };
  const m = personalModel;
  if (!m || !m._sv) return null;
  const pl = extractPatch(rawL, ctxIrisL);
  const pr = extractPatch(rawR, ctxIrisR);
  const mx = 0.5 * (lb.mx + rb.mx), my = 0.5 * (lb.my + rb.my);
  const hx = 0.5 * (lb.sx + rb.sx), hy = 0.5 * (lb.sy + rb.sy);
  const hs = 0.5 * (lb.sw + rb.sw);
  const roll = (rb.sy - lb.sy) / (rb.sx - lb.sx + 1e-6);
  const geo = [lb.mx, lb.my, rb.mx, rb.my, mx, my, hx, hy, hs, roll, mx * mx, my * my, mx * my, mx * hs, my * hs, mx * hx, my * hy];
  const x = new Float32Array(17 + 672);
  for (let i = 0; i < 17; i++) x[i] = (geo[i] - m.mug[i]) / m.sdg[i];
  for (let i = 0; i < 336; i++) x[17 + i] = m.pw * (pl[i] - m.mup[i]) / m.sdp[i];
  for (let i = 0; i < 336; i++) x[17 + 336 + i] = m.pw * (pr[i] - m.mup[336 + i]) / m.sdp[336 + i];
  let px = 0, py = 0;
  const isMatern = m.kernel === "matern32";
  for (let j = 0; j < m._sv.length; j++) {
    const sv = m._sv[j];
    let d2 = 0;
    for (let k = 0; k < x.length; k++) { const df = x[k] - sv[k]; d2 += df * df; }
    let kv;
    if (isMatern) { const s = 1.7320508 * m.gamma * Math.sqrt(d2); kv = (1 + s) * Math.exp(-s); }
    else kv = Math.exp(-m.gamma * d2);
    px += kv * m.ax[j];
    py += kv * m.ay[j];
  }
  return [
    clamp(px * (innerWidth / (m.vw || innerWidth)), 0, innerWidth - 1),
    clamp(py * (innerHeight / (m.vh || innerHeight)), 0, innerHeight - 1),
  ];
}

// --- macOS Bridge (ws://127.0.0.1:8799) ---
let bridgeWs = null;
function connectBridge(on) {
  if (!on) {
    try { bridgeWs?.close(); } catch {}
    bridgeWs = null;
    $("valBridge").textContent = "off";
    $("sigBridge").classList.remove("hot", "warn");
    return;
  }
  $("valBridge").textContent = "connecting…";
  try {
    bridgeWs = new WebSocket("ws://127.0.0.1:8799");
    bridgeWs.onopen = () => {
      $("valBridge").textContent = "LIVE :8799";
      $("sigBridge").classList.add("hot");
      log("Connected to macOS CoreGraphics bridge (ws://127.0.0.1:8799)");
    };
    bridgeWs.onclose = () => {
      $("valBridge").textContent = "disconnected";
      $("sigBridge").classList.remove("hot");
      bridgeWs = null;
    };
    bridgeWs.onerror = () => { $("valBridge").textContent = "not running"; };
  } catch { $("valBridge").textContent = "blocked"; }
}
function sendBridge(payload) {
  if (!bridgeWs || bridgeWs.readyState !== 1) return false;
  bridgeWs.send(JSON.stringify(payload));
  return true;
}
function toScreenXY(x, y) {
  const sx = Math.round((window.screenX || 0) + x);
  const sy = Math.round((window.screenY || 0) + (document.fullscreenElement ? 0 : Math.max(0, outerHeight - innerHeight)) + y);
  return { x: sx, y: sy };
}
$("chkBridge").onchange = (e) => connectBridge(e.target.checked);

// --- Inline Training Collector ---
const queued = [];
function moveTrainDot() {
  const lx = 10 + Math.random() * 80;
  const ly = 15 + Math.random() * 70;
  $("trainDot").style.left = lx.toFixed(1) + "%";
  $("trainDot").style.top = ly.toFixed(1) + "%";
}
function recordSample(clientX, clientY) {
  if (!lastCrops || !cam.videoWidth) { log("Start camera before recording samples"); return; }
  const { lb, rb } = lastCrops;
  queued.push({
    t: Date.now(),
    sx: Math.round(clientX), sy: Math.round(clientY),
    vw: innerWidth, vh: innerHeight,
    sensor: [cam.videoWidth, cam.videoHeight],
    left: { mp: { x: +lb.mx.toFixed(2), y: +lb.my.toFixed(2) }, box: [Math.round(lb.sx), Math.round(lb.sy), Math.round(lb.sw), Math.round(lb.sh)] },
    right: { mp: { x: +rb.mx.toFixed(2), y: +rb.my.toFixed(2) }, box: [Math.round(rb.sx), Math.round(rb.sy), Math.round(rb.sw), Math.round(rb.sh)] },
    leftCropPng: rawL.toDataURL("image/png"),
    rightCropPng: rawR.toDataURL("image/png"),
  });
  $("trainStat").textContent = queued.length + " samples queued";
  $("btnSend").textContent = "Send " + queued.length;
  $("btnSend").disabled = false;
  moveTrainDot();
  log("Recorded sample #" + queued.length + " at (" + Math.round(clientX) + ", " + Math.round(clientY) + ")");
}

$("trainBox").addEventListener("click", (e) => recordSample(e.clientX, e.clientY));
$("btnSend").onclick = async () => {
  if (!queued.length) return;
  $("btnSend").disabled = true;
  $("btnSend").textContent = "Sending…";
  try {
    const body = queued.map(r => JSON.stringify(r)).join("\\n") + "\\n";
    const res = await fetch("/api/scope/upload", { method: "POST", headers: { "content-type": "application/x-ndjson" }, body });
    const j = await res.json();
    if (j.ok) {
      log("Uploaded " + queued.length + " samples -> R2 (" + j.key + ")");
      queued.length = 0;
      $("trainStat").textContent = "uploaded to R2";
      $("btnSend").textContent = "Send 0";
    } else throw new Error(j.error || "upload failed");
  } catch (err) {
    log("Upload error: " + (err?.message || err));
    $("btnSend").disabled = false;
    $("btnSend").textContent = "Send " + queued.length;
  }
};

// --- Pad focus + trigger ---
const pads = Array.from(document.querySelectorAll(".pad"));
let focusedPad = null;
function pickPad(gx, gy) {
  let best = null, bestD = 170;
  for (const el of pads) {
    const b = el.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const d = Math.hypot(gx - cx, gy - cy);
    if (d < bestD) { bestD = d; best = el; }
  }
  if (focusedPad !== best) {
    focusedPad?.classList.remove("focused");
    focusedPad = best;
    focusedPad?.classList.add("focused");
  }
}

function firePad(el) {
  if (!el) return;
  const act = el.dataset.act;
  el.classList.add("fired");
  setTimeout(() => el.classList.remove("fired"), 220);
  log("Action: " + act);
  if (act === "approve") {
    sendBridge({ type: "key", key: "return" });
    window.parent?.postMessage({ type: "my-ax:artifact-submit", value: "Approve", send: false }, "*");
  } else if (act === "scrollUp") sendBridge({ type: "scroll", dy: 160 });
  else if (act === "scrollDown") sendBridge({ type: "scroll", dy: -160 });
  else if (act === "space") sendBridge({ type: "key", key: "space" });
  else if (act === "escape") sendBridge({ type: "key", key: "escape" });
  else if (act === "snap") {
    const b = $("trainDot").getBoundingClientRect();
    recordSample(b.left + b.width / 2, b.top + b.height / 2);
  }
}
pads.forEach(el => el.addEventListener("click", () => firePad(el)));

// --- Hand gesture classifier (Pinch / Open Palm / Fist) ---
function classifyHand(hlm) {
  if (!hlm || hlm.length < 21) return { kind: "none", y: 0.5 };
  const dist = (a, b) => Math.hypot(hlm[a].x - hlm[b].x, hlm[a].y - hlm[b].y);
  const palm = Math.max(0.05, dist(0, 9));
  const pinchRatio = dist(4, 8) / palm;
  const ext = (tip, pip) => dist(0, tip) > dist(0, pip) * 1.12;
  const extCount = [ext(8, 6), ext(12, 10), ext(16, 14), ext(20, 18)].filter(Boolean).length;
  if (pinchRatio < 0.34) return { kind: "pinch", y: hlm[8].y, x: hlm[8].x };
  if (extCount >= 4) return { kind: "palm", y: hlm[9].y, x: hlm[9].x };
  if (extCount === 0) return { kind: "fist", y: hlm[9].y, x: hlm[9].x };
  return { kind: "open", y: hlm[9].y, x: hlm[9].x };
}

// --- Main loop ---
let faceLm = null, handLm = null, running = false;
let smX = innerWidth / 2, smY = innerHeight / 2;
let wasPinch = false, pinchStartY = 0, pinchMoved = false, lastScrollY = 0;
let smileSince = 0, smileFired = false;
let fc = 0, fpsT0 = performance.now();

async function startCamera() {
  $("btnStart").disabled = true;
  $("camStat").textContent = "loading Face + Hand models…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
      audio: false,
    });
    cam.srcObject = stream;
    await cam.play();
    overlay.width = cam.videoWidth || 1280;
    overlay.height = cam.videoHeight || 720;
    const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
    [faceLm, handLm] = await Promise.all([
      FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate: "GPU" },
        runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true,
      }),
      HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task", delegate: "GPU" },
        runningMode: "VIDEO", numHands: 1,
      }),
    ]);
    running = true;
    $("btnStart").hidden = true;
    $("statusDot").classList.add("live");
    $("camStat").textContent = cam.videoWidth + "×" + cam.videoHeight + " local";
    if ($("chkBridge").checked) connectBridge(true);
    log("Camera + FaceLandmarker + HandLandmarker live");
    requestAnimationFrame(tick);
  } catch (err) {
    $("camStat").textContent = "error: " + (err?.message || err);
    $("btnStart").disabled = false;
    log("Camera error: " + (err?.message || err) + " (if inside Canvas iframe, open /pilot in a full tab)");
  }
}

function tick() {
  if (!running) return;
  requestAnimationFrame(tick);
  if (cam.readyState < 2) return;
  const now = performance.now();
  fc++;
  if (now - fpsT0 >= 500) { $("fpsStat").textContent = Math.round(fc * 1000 / (now - fpsT0)) + " Hz"; fc = 0; fpsT0 = now; }

  const fRes = faceLm.detectForVideo(cam, now);
  const hRes = handLm.detectForVideo(cam, now);

  octx.clearRect(0, 0, overlay.width, overlay.height);
  const hand = classifyHand(hRes?.landmarks?.[0]);

  // Draw hand landmarks mirrored
  if (hRes?.landmarks?.[0]) {
    octx.fillStyle = hand.kind === "pinch" ? "#34d399" : hand.kind === "palm" ? "#fbbf24" : "#38bdf8";
    for (const p of hRes.landmarks[0]) {
      octx.beginPath();
      octx.arc((1 - p.x) * overlay.width, p.y * overlay.height, 4, 0, Math.PI * 2);
      octx.fill();
    }
  }

  // Open palm = immediate BRAKE
  const braked = hand.kind === "palm";
  $("statusDot").classList.toggle("brake", braked);
  reticle.classList.toggle("brake", braked);
  $("valHand").textContent = hand.kind;
  $("sigHand").classList.toggle("hot", hand.kind === "pinch");
  $("sigHand").classList.toggle("warn", braked);

  // Face smile detection
  const bs = fRes?.faceBlendshapes?.[0]?.categories || [];
  const smileScore = 0.5 * ((bs.find(c => c.categoryName === "mouthSmileLeft")?.score || 0) + (bs.find(c => c.categoryName === "mouthSmileRight")?.score || 0));
  if (smileScore > 0.52) {
    if (!smileSince) smileSince = now;
    $("valFace").textContent = "smile " + Math.round(smileScore * 100) + "%";
    $("sigFace").classList.add("hot");
    if (!smileFired && now - smileSince > 650 && !braked) {
      smileFired = true;
      log("Smile hold -> Confirm (Return)");
      sendBridge({ type: "key", key: "return" });
    }
  } else {
    smileSince = 0; smileFired = false;
    $("valFace").textContent = "neutral";
    $("sigFace").classList.remove("hot");
  }

  // Personal Matérn-3/2 gaze
  const flm = fRes?.faceLandmarks?.[0];
  const pt = flm ? predictGaze(flm) : null;
  if (pt && !braked) {
    smX += 0.24 * (pt[0] - smX);
    smY += 0.24 * (pt[1] - smY);
    reticle.style.display = "block";
    reticle.style.left = smX + "px";
    reticle.style.top = smY + "px";
    $("valEyes").textContent = Math.round(smX) + ", " + Math.round(smY);
    $("sigEyes").classList.add("hot");
    pickPad(smX, smY);
    if ($("chkFollow").checked) {
      const sp = toScreenXY(smX, smY);
      sendBridge({ type: "move", x: sp.x, y: sp.y });
    }
  } else {
    $("valEyes").textContent = braked ? "braked" : "no face";
    $("sigEyes").classList.remove("hot");
  }

  // Pinch = Look+Click or Pinch+Drag Scroll
  const isPinch = hand.kind === "pinch";
  reticle.classList.toggle("pinch", isPinch);
  if (isPinch && !wasPinch) {
    pinchStartY = hand.y;
    lastScrollY = hand.y;
    pinchMoved = false;
  } else if (isPinch && wasPinch) {
    const dy = (hand.y - lastScrollY) * 900;
    if (Math.abs(hand.y - pinchStartY) > 0.045) pinchMoved = true;
    if (pinchMoved && Math.abs(dy) > 8) {
      sendBridge({ type: "scroll", dy: Math.round(-dy) });
      lastScrollY = hand.y;
    }
  } else if (!isPinch && wasPinch && !pinchMoved && !braked) {
    if (focusedPad) {
      firePad(focusedPad);
    } else {
      const sp = toScreenXY(smX, smY);
      log("Pinch click at (" + sp.x + ", " + sp.y + ")");
      sendBridge({ type: "click", x: sp.x, y: sp.y });
    }
  }
  wasPinch = isPinch;
}

$("btnStart").onclick = startCamera;
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" && running) {
    e.preventDefault();
    const b = $("trainDot").getBoundingClientRect();
    recordSample(b.left + b.width / 2, b.top + b.height / 2);
  }
});
</script>
</body>
</html>`;
