import { SCOPE_HTML } from "./scope.js";
import { PILOT_HTML } from "./pilot.js";
// astra-gaze Cloudflare Worker — https://gaze.customer0.dev/
// Zero-container edge app: 100% local in-browser MediaPipe FaceLandmarker +
// v3: robust binocular ray calibration, grouped validation and local telemetry.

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

const LLMS_TXT = `# gaze
> v5 local webcam pointer: S0 in-browser physical scale ruler (card/iPhone), 5-dot empirical mm/px/deg accuracy meter, 2-depth parallax lean-drift diagnostic, and S1 grounded online click adapter + /api/diagnose. Automatic 13-anchor calibration and center head sweep, robust eye rays and leave-one-location-out validation. Distance, height and angles are approximate. No camera upload.

- Live app: https://gaze.customer0.dev/
- Canonical Spore: https://spore.customer0.dev/acoyfellow/gaze
- GitHub: https://github.com/acoyfellow/gaze
- Status: https://gaze.customer0.dev/status.json
- MCP: https://gaze.customer0.dev/mcp
- Domain entry: https://spore.customer0.dev/acoyfellow/gaze/src/domain/index.js

## Separate domain simulator, NOT webcam or browser accuracy (proof/gate.sh)
- maxSeedDegRmse: 0.1612 deg (< 0.5 deg)
- maxSeedPxRmse: 6.38 px (< 15 px)
- maxSeedP95JitterPx: 2.75 px (< 3.0 px)
- minValidCoverage: 97.33% (>= 95%)
- saccadeStepPass: 150/150
- blinkFalseClicks: 0 / 1,000
- computeP99Ms: 0.0046 ms (< 1.0 ms)
`;

const PAGE = String.raw`<!doctype html>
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
  .target.hovered { border-color: var(--field); background: rgba(56,189,248,0.16); color: var(--ink); box-shadow: 0 0 0 6px rgba(56,189,248,0.16); }
  .target.focused { border-color: var(--good); background: rgba(74,222,128,0.14); color: var(--ink); box-shadow: 0 0 0 8px rgba(74,222,128,0.22); }
  .dwellSvg { position:absolute; inset:-6px; width:calc(100% + 12px); height:calc(100% + 12px); pointer-events:none; }
  .target.hit { border-color: var(--good); background: rgba(74,222,128,0.22); color: var(--good); transform: translate(-50%, -50%) scale(0.92); }
  #workspace {
    position: fixed; inset: 66px 14px 54px 14px; z-index: 12;
    display: none; grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.85fr); gap: 14px;
  }
  #workspace.active { display: grid; }
  @media(max-width:900px){ #workspace { grid-template-columns: 1fr; overflow: auto; } }
  .pane {
    background: var(--surface); border: 1px solid var(--line); border-radius: 8px;
    display: flex; flex-direction: column; min-height: 0; overflow: hidden;
  }
  .pane-head {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    padding: 10px 14px; border-bottom: 1px solid var(--line);
    font: 11.5px/1.2 var(--mono); color: var(--dim);
  }
  #readerScroll {
    flex: 1; overflow-y: auto; padding: 18px 22px; scroll-behavior: auto;
    font: 16px/1.7 var(--sans); color: var(--ink); position: relative;
  }
  #readerScroll h2 { font-size: 20px; margin: 18px 0 8px; letter-spacing: -0.02em; }
  #readerScroll h2:first-child { margin-top: 0; }
  #readerScroll p { color: #d6d6d2; margin: 0 0 14px; }
  #readerScroll .scrollZoneHint {
    position: sticky; font: 10.5px/1 var(--mono); color: var(--faint);
    text-align: center; padding: 4px 0; pointer-events: none;
  }
  .actionGrid {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: 14px;
  }
  .gazeBtn {
    position: relative; min-height: 68px; padding: 12px 14px;
    border-radius: 8px; border: 1.5px solid #2e2e34; background: #161619;
    color: var(--ink); font: 500 13px/1.3 var(--mono); text-align: left;
    display: flex; flex-direction: column; justify-content: space-between; cursor: pointer;
    transition: border-color 80ms, background 80ms, box-shadow 80ms;
  }
  .gazeBtn small { font-size: 11px; color: var(--dim); font-weight: 400; }
  .gazeBtn.focused {
    border-color: var(--good); background: rgba(74,222,128,0.12);
    box-shadow: 0 0 0 4px rgba(74,222,128,0.18);
  }
  .gazeBtn.hit {
    border-color: var(--field); background: rgba(56,189,248,0.22);
  }
  .gazeBtn .dwellBar {
    position: absolute; left: 0; bottom: 0; height: 3px; width: 0%;
    background: var(--good); border-radius: 0 0 0 6px; pointer-events: none;
  }
  #noteBox {
    margin: 0 14px 14px; flex: 1; min-height: 90px; resize: none;
    background: #0d0d0f; color: var(--ink); border: 1px solid var(--line); border-radius: 6px;
    padding: 10px 12px; font: 13px/1.5 var(--mono); user-select: text;
  }
  #bridgeStatus {
    margin: 0 14px 14px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 6px;
    background: #0d0d0f; font: 11px/1.5 var(--mono); color: var(--dim);
  }
  #bridgeStatus code { color: var(--field); user-select: text; }
  #calDot {
    position: fixed; z-index: 40; display: none; width: 28px; height: 28px; border-radius: 50%;
    transform: translate(-50%, -50%); border: 2px solid var(--field); background: rgba(56,189,248,0.2); pointer-events: none;
  }
  #calRing {
    position: fixed; z-index: 39; display: none; width: 46px; height: 46px;
    transform: translate(-50%, -50%); pointer-events: none;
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
  #camWrap {width:min(350px,44vw);height:auto;background:#101114;font:11px/1.5 var(--mono);max-height:75vh;overflow:auto}
  #view {position:relative} #cam {display:block;height:auto;object-fit:contain} #mesh {position:absolute;inset:0;width:100%;height:100%;transform:scaleX(-1)}
  #tele {white-space:pre-wrap;margin:6px 10px;color:#d5d5db} #map {width:100%;display:block;background:#0b0c0e}
  #raw {position:fixed;z-index:45;pointer-events:none;background:#ffbe63;width:10px;height:10px;border-radius:50%;transform:translate(-50%,-50%);opacity:.55}
  #quality {position:fixed;left:14px;bottom:72px;z-index:26;background:#101114f2;max-width:min(490px,48vw);padding:10px 12px;font:12px/1.5 var(--mono);border-left:3px solid currentColor;pointer-events:none}
  #map[hidden]{display:none}
  /* Keep the playing video in layout for WebKit video callbacks. */
  #camWrap[hidden],body.calibrating #camWrap {display:block;visibility:visible;width:4px;height:4px;overflow:hidden;opacity:.01;pointer-events:none;right:0;bottom:0}
  #calPrompt {min-width:min(480px,90vw);pointer-events:none} body.calibrating #hud,body.calibrating #helpBar {visibility:hidden}
  #welcome {max-height:70vh;overflow:auto} input[type=number],select{color:inherit;border:1px solid #38383d;background:#19191b;padding:5px;border-radius:4px;font:12px var(--mono)} input[type=number]{width:65px}
  #fallback {position:fixed;inset:25%;height:50%;width:50%;z-index:100;user-select:text}
  #rulerModal {
    position:fixed;inset:0;z-index:80;background:rgba(9,9,10,0.92);
    display:flex;align-items:center;justify-content:center;padding:20px;
  }
  #rulerModal[hidden]{display:none}
  #rulerCard {
    max-width:560px;width:100%;background:var(--surface);border:1px solid var(--line);
    border-radius:8px;padding:20px;font:13px/1.5 var(--sans);
  }
  #rulerCard h2 {margin:0 0 8px;font-size:17px;letter-spacing:-0.01em}
  #rulerBox {
    margin:16px auto;border:2px solid var(--field);background:rgba(56,189,248,0.10);
    border-radius:8px;display:flex;align-items:center;justify-content:center;
    font:12px/1.3 var(--mono);color:var(--field);position:relative;
  }
  #rulerSlider {width:100%;margin:8px 0;accent-color:var(--field)}
  @media(max-width:800px){#helpBar{display:none} #hud{top:3px;left:3px;right:3px;padding:6px} .hud-left,.hud-right{gap:5px} #quality{bottom:4px} #camWrap{right:4px;bottom:4px}}
</style>
</head>
<body>
  <div id="hud">
    <div class="hud-left">
      <span class="brand">astra-gaze / 07</span>
      <span class="stat">fps<b id="sFps">—</b></span>
      <span class="stat">infer<b id="sInfer">—</b></span>
      <span class="stat">dist<b id="sDist" class="field">—</b></span>
      <span class="stat">height<b id="sHeight" class="field">—</b></span>
      <span class="stat">state<b id="sState">idle</b></span>
      <span class="stat">hits<b id="sHits" class="good">0</b></span>
      <span class="stat">s1<b id="sAdapt" class="field">0</b></span>
      <span class="stat" title="Rolling raw optical gap before intent snap">gap<b id="sGap" class="good">—</b></span>
    </div>
    <div class="hud-right">
      <button id="btnStart" class="primary">Start camera</button>
      <button id="btnCal" disabled>Calibrate</button>
      <button id="btnFs">Fullscreen (F)</button>
      <button id="btnRuler">Scale ruler</button>
      <button id="btnMeasure" disabled>Measure (5-pt)</button>
      <label title="Personal Matérn-3/2 eye-crop model (/api/scope/model)"><input type="checkbox" id="usePersonal" checked> Personal 3/2</label>
      <a href="/scope" style="color:var(--field);text-decoration:none;font:500 12px/1 var(--mono);padding:7px 9px;border:1px solid #38383d;border-radius:4px">Scope</a>
      <label title="S1 grounded online click adapter"><input type="checkbox" id="s1Adapt" checked> S1 adapt</label>
      <label title="Nearest-target Voronoi intent focus with hysteresis"><input type="checkbox" id="magnet" checked> Intent focus</label>
      <label title="Hands-free stare-to-click (650 ms dwell)"><input type="checkbox" id="dwell"> Dwell click</label>
      <label title="Stream gaze pointer to local macOS CGEvent bridge (ws://127.0.0.1:8799)"><input type="checkbox" id="osBridge"> OS Cursor</label>
      <button id="debug" aria-pressed="false">Diagnostics</button>
      <label><input type="checkbox" id="dual" checked> Raw</label>
      <button id="copy">Copy diagnostics JSON</button>
      <button id="btnReset" disabled>Reset hits</button>
    </div>
  </div>
  <div id="arena">
    <div id="welcome">
      <h1>Calibrate your webcam pointer</h1>
      <p>Maximize the window, light your face evenly and sit about 50–65 cm away. Keep your head still and follow 13 dots with your eyes. Each advances automatically after a steady hold. At the amber dot, keep looking at center and gently nod, lean forward and return (~13 seconds total).</p>
      <p>For estimated degrees and eye position, enter the lit width of the whole display, not the browser window. Assumes a centered webcam above the display, typical face size and lens.</p>
      <p style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
        <label>Display width <input id="widthCm" type="number" min="15" max="150" step="0.1" value="30.2"> cm</label>
        <label>Camera <select id="camMount">
          <option value="top" selected>Top-center (MacBook / webcam above)</option>
          <option value="bottom">Below screen (laptop under monitor)</option>
          <option value="left">Left of screen</option>
          <option value="right">Right of screen</option>
        </select></label>
        <label>Bezel <input id="bezelCm" type="number" min="0" max="20" step="0.2" value="0.8"> cm</label>
      </p>
      <p>Amber is raw; blue is filtered. Space or a deliberate wink hits a target. Hold Shift and use the arrow keys for fine aim. D toggles diagnostics. Camera frames stay in this tab; Copy exports derived numbers only.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button id="btnStart2" class="primary">Start camera now</button>
        <button id="btnRuler2">Measure display with card / iPhone</button>
      </div>
    </div>
  </div>
  <svg id="calRing" viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" fill="none" stroke="rgba(56,189,248,0.18)" stroke-width="3"/><circle id="calArc" cx="23" cy="23" r="19" fill="none" stroke="#4ade80" stroke-width="3" stroke-linecap="round" stroke-dasharray="119.38" stroke-dashoffset="119.38" transform="rotate(-90 23 23)"/></svg>  <div id="workspace">
    <div class="pane">
      <div class="pane-head">
        <span>HANDS-FREE GAZE READER · look near top/bottom edge to auto-scroll</span>
        <span id="scrollState">scroll: idle</span>
      </div>
      <div id="readerScroll">
        <h2>Hands-Free Reading &amp; Control</h2>
        <p>Look near the bottom edge of this pane and it scrolls smoothly down as you read. Look near the top edge to scroll back up. Look at the middle to hold still. No mouse, no trackpad.</p>
        <h2>How Intent Focus Works</h2>
        <p>Every real button on the right owns an intent focus zone with sticky hysteresis. Even with 40–100 px of raw 720p webcam noise, looking at an action highlights it cleanly in green. Press Space, do a deliberate wink, or turn on Dwell Click (650 ms) to trigger it.</p>
        <h2>Continuous S1 Hillclimb</h2>
        <p>Every action you confirm — whether with your eyes, keyboard, or mouse — feeds the S1 grounding gate and nudges the 6 physical ray parameters toward your exact posture and screen geometry. Watch the HUD gap readout tighten as you work.</p>
        <h2>Drive Your Real macOS Cursor</h2>
        <p>Want your eyes to move and click your actual Mac mouse cursor across every app? Run the zero-dep CoreGraphics bridge on your Mac, then check OS Cursor in the top bar. Zero video ever leaves your machine; only (x, y, click) coordinates go over localhost.</p>
        <h2>Paste Your Own Text</h2>
        <p>Use the Load Clipboard action on the right to pull any article, spec, or notes from your clipboard directly into this hands-free reader, or dictate notes hands-free with the Mic Dictate button.</p>
        <h2>Why Calibration + Posture Both Matter</h2>
        <p>The 13-dot calibration maps your binocular iris rays into physical screen coordinates using your measured display width (Scale ruler) and real window screenX/screenY position. The 3-second amber lean sweep teaches the solver how your gaze ray shifts when you lean forward, lean back, or change chair height.</p>
      </div>
    </div>
    <div class="pane">
      <div class="pane-head">
        <span>HANDS-FREE ACTION DECK · stare + Space / wink / dwell</span>
        <span id="deckStatus">ready</span>
      </div>
      <div class="actionGrid">
        <button class="gazeBtn" data-action="scrollUp"><span>Scroll Up</span><small>jump up 220px</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="scrollDown"><span>Scroll Down</span><small>jump down 220px</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="speak"><span>Read Aloud</span><small>toggle TTS speech</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="dictate"><span>Voice Dictate</span><small>hands-free note</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="pasteDoc"><span>Load Clipboard</span><small>read copied text</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="copyNotes"><span>Copy Notes</span><small>save to clipboard</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="toggleDwell"><span>Toggle Dwell</span><small>650ms stare-click</small><div class="dwellBar"></div></button>
        <button class="gazeBtn" data-action="recal"><span>Recalibrate</span><small>13-dot + lean</small><div class="dwellBar"></div></button>
      </div>
      <textarea id="noteBox" placeholder="Hands-free notes / voice dictation appear here…"></textarea>
      <div id="bridgeStatus">
        <b>macOS Real Cursor Bridge:</b> <span id="bridgeState">disconnected</span><br>
        Run locally on Mac: <code>curl -sS https://gaze.customer0.dev/bridge.py | python3</code> then toggle <b>OS Cursor</b>.
      </div>
    </div>
  </div>
  <div id="calDot"></div>
  <div id="calPrompt"></div><div id="raw" hidden></div><div id="quality" role="status" hidden></div>
  <textarea id="fallback" aria-label="Copy manually then press Escape" readonly hidden></textarea>
  <div id="reticle"></div>
  <div id="helpBar"><b>SPACE</b> or <b>wink</b> = click &middot; <b>HOLD SHIFT</b> = fine-aim clutch &middot; <b>C</b> = recalibrate &middot; <b>ESC</b> = pause</div>
  <div id="camWrap" hidden><div id="view"><video id="cam" playsinline muted></video><canvas id="mesh"></canvas></div>
    <pre id="tele">Waiting for camera</pre><canvas id="map" width="640" height="244" hidden></canvas>
  </div>
  <div id="rulerModal" hidden>
    <div id="rulerCard">
      <h2>S0 Physical Scale Ruler (exact px/mm)</h2>
      <p style="color:var(--dim);margin:0 0 10px">Hold a real object flat against your screen and drag the slider until the blue box matches its exact width.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <select id="rulerRef">
          <option value="85.6" selected>Credit / ID card width (85.6 mm)</option>
          <option value="71.6">iPhone width (71.6 mm)</option>
          <option value="156.0">US Dollar bill length (156.0 mm)</option>
        </select>
        <span id="rulerReadout" style="font:12px/28px var(--mono);color:var(--ink)">—</span>
      </div>
      <div id="rulerBox" style="width:320px;height:202px">85.6 mm</div>
      <input id="rulerSlider" type="range" min="120" max="700" step="1" value="320">
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px">
        <button id="rulerCancel">Cancel</button>
        <button id="rulerApply" class="primary">Apply exact display width</button>
      </div>
    </div>
  </div>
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
function median(arr) { const s = Float64Array.from(arr).sort(); const m = s.length >> 1; return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]); }
function alpha(f, dt) { const tau = 1 / (2 * Math.PI * f); return 1 / (1 + tau / Math.max(1e-4, dt)); }

class LiveGazeFilter {
  constructor() {
    this.y = null; this.prev = null; this.d = [0, 0]; this.lastT = null;
    this.state = "idle"; this.lockCenter = null; this.win = [];
    this.outStreak = 0; this.saccadePending = null;
    this.lockRadius = 52; this.unlockRadius = 86;
    this.clutch = false; this.clutchBase = null; this.clutchHead = null; this.fine = null;
  }
  setNoiseScale(rmsePx) {
    const r = Number.isFinite(rmsePx) ? rmsePx : 60;
    this.lockRadius = clamp(0.65 * r, 42, 95);
    this.unlockRadius = clamp(1.05 * r, 72, 145);
  }
  enterClutch(yaw, pitch) { if (!this.y) return; this.clutch = true; this.clutchBase = [...this.y]; this.fine = [...this.y]; this.clutchHead = [yaw, pitch]; }
  exitClutch() { this.clutch = false; this.clutchBase = null; this.fine = null; }
  nudge(dx, dy) { if (this.fine) { this.clutchBase[0] += dx; this.clutchBase[1] += dy; } }
  update(px, py, tSec, headYaw, headPitch) {
    if (this.clutch && this.clutchBase) {
      const dyaw = headYaw - this.clutchHead[0], dpitch = headPitch - this.clutchHead[1];
      const ey = Math.abs(dyaw) > 0.08 ? dyaw - Math.sign(dyaw) * 0.08 : 0;
      const ep = Math.abs(dpitch) > 0.08 ? dpitch - Math.sign(dpitch) * 0.08 : 0;
      this.fine = [Math.max(0, Math.min(innerWidth, this.clutchBase[0] + ey * 22)), Math.max(0, Math.min(innerHeight, this.clutchBase[1] + ep * 22))];
      return { x: this.fine[0], y: this.fine[1], state: "clutch" };
    }
    if (!this.y) { this.y = [px, py]; this.prev = [px, py]; this.lastT = tSec; this.state = "fixation"; return { x: px, y: py, state: "fixation" }; }
    const dt = Math.max(1e-3, tSec - this.lastT);
    const jumpFromOut = Math.hypot(px - this.y[0], py - this.y[1]);
    // 2-frame confirmed saccade bypass: requires two consecutive frames > 140px away in the same direction (single-frame webcam spikes NEVER teleport)
    if (jumpFromOut > 145) {
      if (this.saccadePending && Math.hypot(px - this.saccadePending[0], py - this.saccadePending[1]) < 120) {
        const mid = [0.5 * (px + this.saccadePending[0]), 0.5 * (py + this.saccadePending[1])];
        this.y = mid; this.prev = mid; this.d = [0, 0]; this.lastT = tSec;
        this.lockCenter = null; this.outStreak = 0; this.saccadePending = null;
        this.win = [[tSec, mid[0], mid[1]]]; this.state = "saccade";
        return { x: Math.max(0, Math.min(innerWidth, mid[0])), y: Math.max(0, Math.min(innerHeight, mid[1])), state: "saccade" };
      }
      this.saccadePending = [px, py];
    } else {
      this.saccadePending = null;
    }

    // Smooth One-Euro filter tuned for 30-60 Hz webcams (dead-calm during fixation, responsive on motion)
    const ad = alpha(2.2, dt), dx = (px - this.prev[0]) / dt, dy = (py - this.prev[1]) / dt;
    this.d = [this.d[0] + ad * (dx - this.d[0]), this.d[1] + ad * (dy - this.d[1])];
    const fc = Math.min(18, 0.38 + 0.0007 * Math.hypot(this.d[0], this.d[1])), a = alpha(fc, dt);
    const shadow = [this.y[0] + a * (px - this.y[0]), this.y[1] + a * (py - this.y[1])];

    this.win.push([tSec, px, py]);
    while (this.win.length > 2 && tSec - this.win[0][0] > 0.22) this.win.shift();

    if (this.state === "locked" && this.lockCenter) {
      const dist = Math.hypot(px - this.lockCenter[0], py - this.lockCenter[1]);
      if (dist > this.unlockRadius) this.outStreak++; else this.outStreak = 0;
      const mx = median(this.win.map(w => w[1])), my = median(this.win.map(w => w[2]));
      if (this.outStreak >= 3 || Math.hypot(mx - this.lockCenter[0], my - this.lockCenter[1]) > this.lockRadius * 1.15) {
        this.state = "fixation"; this.lockCenter = null; this.outStreak = 0; this.y = shadow;
      } else {
        // Gentle micro-creep toward median keeps lock centered without jitter
        this.lockCenter = [this.lockCenter[0] + 0.05 * (mx - this.lockCenter[0]), this.lockCenter[1] + 0.05 * (my - this.lockCenter[1])];
        this.y = this.lockCenter;
      }
    } else {
      this.y = shadow;
      const span = this.win.length >= 5 ? tSec - this.win[0][0] : 0;
      if (span >= 0.14) {
        const mx = median(this.win.map(w => w[1])), my = median(this.win.map(w => w[2]));
        const madR = median(this.win.map(w => Math.hypot(w[1] - mx, w[2] - my)));
        if (madR < this.lockRadius) { this.state = "locked"; this.lockCenter = [mx, my]; this.y = this.lockCenter; }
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

const rad=180/Math.PI, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const avg=(rows,k)=>median(rows.map(f=>f[k]));
const mad=(rows,k,m=avg(rows,k))=>1.4826*median(rows.map(f=>Math.abs(f[k]-m)));
const range=(rows,k)=>Math.max(...rows.map(f=>f[k]))-Math.min(...rows.map(f=>f[k]));
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const local=(f,x,y)=>[f.c*x-f.s*y,f.s*x+f.c*y];
// Image +x right, +y down. Screen +x mirrored, +y down. Undo roll before fitting.
function extract(res,w,h) {
  const lm=res.faceLandmarks?.[0], m=res.facialTransformationMatrixes?.[0]?.data;
  if (!lm || lm.length<478 || m?.length!==16) return null;
  const X=i=>w*lm[i].x, Y=i=>h*lm[i].y;
  const dx=X(263)-X(33),dy=Y(263)-Y(33),span=Math.hypot(dx,dy);
  if (span<45) return null;
  const c=dx/span,s=dy/span;
  // MediaPipe column-major canonical +Z points out of face, Y up. Use the
  // normal directly, not independent Euler rotations composed in guessed order.
  const norm=Math.hypot(m[8],m[9],m[10]), nz=m[10]/norm;
  const [hx,hy]=local({c,s},-m[8]/norm,-m[9]/norm);
  const yaw=rad*Math.atan2(hx,nz),pitch=rad*Math.atan2(hy,Math.hypot(hx,nz));
  // Outer canthi do not move with gaze like pupil separation does. These are
  // anthropometric and camera priors, NOT measured intrinsics or true metric IPD.
  const focal=geometry.focalRatio*w, z=geometry.canthiCm*focal*Math.cos(yaw/rad)/span;
  const ex=(w/2-(X(33)+X(133)+X(362)+X(263))/4)*z/focal;
  const ey=((Y(33)+Y(133)+Y(362)+Y(263))/4-h/2)*z/focal;
  function eye(a,b,i,top,bottom) {
    const width=Math.hypot(X(a)-X(b),Y(a)-Y(b));
    const [u,v]=local({c,s},(X(a)+X(b))/2-X(i),Y(i)-(Y(a)+Y(b))/2);
    const len=(j,k)=>Math.hypot(X(j)-X(k),Y(j)-Y(k));
    return {width,u,v,open:len(top,bottom)/width,sx:len(i+1,i+3),sy:len(i+2,i+4)};
  }
  const R=eye(33,133,468,159,145),L=eye(362,263,473,386,374);
  const width=(L.width+R.width)/2, scale=Math.cos(yaw/rad)/width;
  const bs=res.faceBlendshapes?.[0]?.categories || [];
  const blink=side=>bs.find(x=>x.categoryName==='eyeBlink'+side)?.score??0;
  const f={c,s,hx,hy,yaw,pitch,roll:-rad*Math.atan2(s,c),z,ex,ey,width,
    u:(L.u+R.u)*scale/2,v:(L.v+R.v)*scale/2,du:(L.u-R.u)*scale,dv:(L.v-R.v)*scale,
    irisX:(L.sx+R.sx)/2,irisY:(L.sy+R.sy)/2,aperture:Math.min(R.open,L.open),
    lBlink:blink('Left'),rBlink:blink('Right')};
  return Object.values(f).every(Number.isFinite)?f:null;
}
function reject(f) {
  if(!f) return 'no face / pose';
  if(Math.max(f.lBlink,f.rBlink)>.36 || f.aperture<.105) return 'blink';
  if(f.width<22 || Math.min(f.irisX,f.irisY)<5 || f.z>105) return 'move closer';
  if(f.z<25) return 'move back';
  if(Math.abs(f.yaw)>32 || Math.abs(f.pitch)>32 || Math.abs(f.roll)>23) return 'face forward';
  if(Math.abs(f.u)>.32 || Math.abs(f.v)>.28 || Math.abs(f.du)>.32 || Math.abs(f.dv)>.16) return 'check eyes';
  return '';
}
function center(rows) {
  const f=Object.fromEntries(Object.keys(rows[0]).map(k=>[k,avg(rows,k)]));
  const n=Math.hypot(f.c,f.s); f.c/=n; f.s/=n; return f;
}
// Target in CSS px -> unit vector to screen at Z=0. Eye origin is in cm,
// with camera at (0,0,0); estimate viewport position for a maximized browser.
function ray(f,[x,y]) {
  const {ox,oy,cm}=geometry, a=(x-ox)*cm-f.ex,b=(y-oy)*cm-f.ey;
  const d=Math.hypot(a,b,f.z); return [a/d,b/d,f.z/d];
}
function angular(f,a,b) { return rad*Math.acos(clamp(dot(ray(f,a),ray(f,b)),-1,1)); }
// Per axis: iris displacement ≈ (eye radius * gaze − canthus depth * face normal) / eye width.
// Fit only offset, gain and head gain. Standardize around fixed physical scales, not
// tiny measured variances. Priors on slopes keep near-stationary fits identifiable.
function fitAxis(rows,k,h,axis) {
  const u0=avg(rows.map(r=>r.f),k), h0=avg(rows.map(r=>r.f),h);
  const X=rows.map(({f})=>[1,(f[k]-u0)/.05,(f[h]-h0)/.1]);
  const Y=rows.map(({f,target})=>local(f,...ray(f,target))[axis]);
  let b=[0,.12,.055],A;
  for(let pass=0;pass<5;pass++) {
    const e=X.map((x,i)=>Math.abs(dot(x,b)-Y[i]));
    const delta=Math.max(.018,1.8*median(e));
    // Huber IRLS. One vote per fixation, capped total weight for the moving center.
    const w=e.map((r,i)=>rows[i].weight*(pass?Math.min(1,delta/Math.max(1e-8,r)):1));
    const sum=fn=>w.reduce((a,v,i)=>a+v*fn(i),0);
    const prior=[0,.22,1.5], ids=[0,1,2];
    A=ids.map(j=>ids.map(l=>sum(i=>X[i][j]*X[i][l])+(j===l?prior[j]:0)));
    const rhs=ids.map(j=>sum(i=>X[i][j]*Y[i])+prior[j]*[0,.12,.055][j]);
    b=solveLinear(A,rhs);
    b[1]=clamp(b[1],.025,.40); b[2]=clamp(b[2],-.02,.14);
    b[0]=sum(i=>Y[i]-b[1]*X[i][1]-b[2]*X[i][2])/A[0][0];
  }
  const inv=A.map((_,i)=>solveLinear(A,A.map((_,j)=>+(i===j))));
  const inf=M=>Math.max(...M.map(row=>row.reduce((s,x)=>s+Math.abs(x),0)));
  return {k,h,u0,h0,b,gramConditionInf:inf(A)*inf(inv)};
}
function fit(rows){return [fitAxis(rows,'u','hx',0),fitAxis(rows,'v','hy',1)];}
function predict(model,f) {
  const [u,v]=model.map(({k,h,u0,h0,b})=>dot(b,[1,(f[k]-u0)/.05,(f[h]-h0)/.1]));
  // Rotate into the mirrored screen frame; intersect forward unit ray with Z=0.
  const dz=Math.sqrt(Math.max(.2,1-u*u-v*v)),t=f.z/dz;
  return [geometry.ox+(f.ex+t*(f.c*u+f.s*v))/geometry.cm,
          geometry.oy+(f.ey+t*(-f.s*u+f.c*v))/geometry.cm];
}
function validate(anchors,sweep) {
  const rows=anchors.concat(sweep.map(r=>({...r,weight:2/sweep.length})));
  const residuals=anchors.map(({f,target,id})=>{
    // Recompute centering, robust weights AND coefficients without this location.
    // The moving sweep has id=0, so the center fold never sees center samples.
    const held=fit(rows.filter(r=>r.id!==id)), predicted=predict(held,f);
    const [dx,dy]=predicted.map((p,i)=>p-target[i]);
    return {id,target,predicted,dx,dy,px:Math.hypot(dx,dy),deg:angular(f,target,predicted)};
  });
  const rms=k=>Math.sqrt(residuals.reduce((s,r)=>s+r[k]**2,0)/residuals.length);
  const fs=anchors.map(r=>r.f), all=rows.map(r=>r.f), width=avg(fs,'width');
  const spans=['u','v'].map(k=>range(fs,k)*width), noise=['nu','nv'].map(k=>avg(anchors,k)*width);
  const axes=fit(rows),condition=Math.max(...axes.map(a=>a.gramConditionInf));
  const rmsePx=rms('px'),rmseDeg=rms('deg');
  const weak=spans.some((s,i)=>s<Math.max(.65,noise[i]*2.8));
  const poor=weak || rmsePx>.18*Math.min(geometry.w,geometry.h) || rmseDeg>4 || axes.some(a=>a.b[1]===.025 || a.b[1]===.40);
  return {method:'leave one location out / fixation medians / unclipped CSS px / estimated angle',
    rmsePx,rmseDeg,residuals,condition,axes,spans,noise,weak,poor,
    coverage:Object.fromEntries(['z','ex','ey','yaw','pitch','roll'].map(k=>[k,[Math.min(...all.map(f=>f[k])),Math.max(...all.map(f=>f[k]))]])),
    baseline:center(fs),anchors,sweep};
}

// --- S1 Grounded Hillclimb Optimizer (updates actual 6 ray parameters + bias on every confirmed intent) ---
const s1State = { updates: 0, rejected: 0, bx: 0, by: 0, kh: 0, gapHistory: [], lastVerdict: null };
let intentFocusEl = null, dwellTargetEl = null, dwellStartMs = 0, dwellCooldownUntil = 0;
function resetS1() {
  s1State.updates = 0; s1State.rejected = 0; s1State.bx = 0; s1State.by = 0; s1State.kh = 0; s1State.gapHistory = [];
  intentFocusEl = null; dwellTargetEl = null; dwellStartMs = 0;
  if ($('sAdapt')) $('sAdapt').textContent = '0';
  if ($('sGap')) $('sGap').textContent = '—';
}
function applyS1(xy, f) {
  const dh = (report?.baseline?.ey ?? f.ey) - f.ey;
  return [xy[0] + s1State.bx, xy[1] + s1State.by + s1State.kh * dh];
}
function s1GateAndAdapt(targetXY, predXY, f, state) {
  if (!$('s1Adapt')?.checked || !model || !report || !f) return { accepted: false, reason: 'disabled' };
  if (Math.max(f.lBlink, f.rBlink) > 0.28) { s1State.rejected++; return { accepted: false, reason: 'blink' }; }
  if (state === 'saccade') { s1State.rejected++; return { accepted: false, reason: 'saccade' }; }
  const b = report.baseline;
  if (Math.hypot(f.du - b.du, f.dv - b.dv) > 0.075) { s1State.rejected++; return { accepted: false, reason: 'binocular' }; }
  const ex = targetXY[0] - predXY[0], ey = targetXY[1] - predXY[1], err = Math.hypot(ex, ey);
  // Wide 320px hillclimb capture radius so even rough calibrations rapidly self-correct!
  if (err < 2 || err > 320) { s1State.rejected++; return { accepted: false, reason: 'radius' }; }

  // 1. Direct normalized-LMS hillclimb step on the 6 physical ray parameters (offset, iris_gain, head_gain) per axis!
  const desiredRay = local(f, ...ray(f, targetXY));
  for (let axis = 0; axis < 2; axis++) {
    const ax = model[axis];
    const x = [1, (f[ax.k] - ax.u0) / 0.05, (f[ax.h] - ax.h0) / 0.1];
    const predRay = dot(ax.b, x);
    const eRay = clamp(desiredRay[axis] - predRay, -0.12, 0.12);
    const norm2 = 1.5 + x[1] * x[1] + x[2] * x[2];
    const step = 0.24 / norm2;
    ax.b[0] += step * eRay;
    ax.b[1] = clamp(ax.b[1] + step * 0.65 * eRay * x[1], 0.025, 0.40);
    ax.b[2] = clamp(ax.b[2] + step * 0.45 * eRay * x[2], -0.02, 0.14);
  }
  // 2. Small residual height-coupling adapter for posture shifts
  const dh = b.ey - f.ey;
  if (Math.abs(dh) > 1.5) s1State.kh = clamp(s1State.kh + 0.05 * (ey / dh), -18, 18);

  s1State.updates++;
  s1State.gapHistory.push(Math.round(err));
  if (s1State.gapHistory.length > 8) s1State.gapHistory.shift();
  const avgGap = s1State.gapHistory.reduce((a, v) => a + v, 0) / s1State.gapHistory.length;
  if ($('sAdapt')) $('sAdapt').textContent = String(s1State.updates);
  if ($('sGap')) $('sGap').textContent = Math.round(avgGap) + 'px';
  return { accepted: true, err, avgGap };
}
// Nearest-target Voronoi intent selector with hysteresis (ignores raw jitter, locks onto the intended control)
function pickIntentTarget(fx, fy, currentEl, targetEls) {
  if (!targetEls.length) return null;
  let bestEl = null, bestScore = Infinity, bestDist = Infinity;
  for (const el of targetEls) {
    const b = el.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    const d = Math.hypot(fx - cx, fy - cy);
    // Hysteresis bonus: sticky once focused so jitter never flickers between neighbors
    const score = el === currentEl ? d * 0.72 : d;
    if (score < bestScore) { bestScore = score; bestEl = el; bestDist = d; }
  }
  // Max capture radius: 220 CSS px (covers sloppy optical gaze while still allowing empty-space rest)
  return bestDist <= 220 ? bestEl : null;
}

// --- S0 2-Depth Parallax Lean-Drift Estimator ---
function computeLeanDrift(modelAxes, sweepRows) {
  if (!modelAxes || !sweepRows || sweepRows.length < 4) return null;
  const zs = sweepRows.map(r => r.f.z), zm = avg(sweepRows.map(r => r.f), 'z');
  const zSpan = Math.max(...zs) - Math.min(...zs);
  if (zSpan < 2.0) return { zSpan, dxPer10cm: 0, dyPer10cm: 0, sufficient: false };
  const errs = sweepRows.map(r => { const p = predict(modelAxes, r.f); return [p[0] - r.target[0], p[1] - r.target[1], r.f.z - zm]; });
  const denom = errs.reduce((a, e) => a + e[2] * e[2], 0) + 1e-6;
  const dxPer10cm = 10 * errs.reduce((a, e) => a + e[0] * e[2], 0) / denom;
  const dyPer10cm = 10 * errs.reduce((a, e) => a + e[1] * e[2], 0) / denom;
  return { zSpan, dxPer10cm, dyPer10cm, sufficient: true };
}

// --- S1 Structured Diagnostic Verdict ---
function classifyDiagnostics(rep, emp) {
  if (!rep) return { verdict: 'UNCALIBRATED', severity: 'info', why: 'Run calibration first.', nextStep: 'Press C to calibrate.' };
  const [sx, sy] = rep.spans, [nx, ny] = rep.noise;
  const snrY = sy / Math.max(0.05, ny);
  if (rep.weak || sy < 1.2 || snrY < 2.5) {
    return { verdict: 'LOW_VERTICAL_SNR', severity: 'warn', why: 'Vertical iris travel is only ' + fmt(sy, 2) + ' camera px (noise ' + fmt(ny, 2) + ' px).', nextStep: 'Move 15 cm closer to the camera or brighten front lighting, then press C.' };
  }
  const ld = rep.leanDrift;
  if (ld?.sufficient && Math.hypot(ld.dxPer10cm, ld.dyPer10cm) > 42) {
    return { verdict: 'CAMERA_MOUNT_MISMATCH', severity: 'warn', why: 'Lean-in parallax drifts ' + fmt(ld.dyPer10cm, 0) + ' px vertically per 10 cm lean.', nextStep: 'Check Camera mount preset (Top/Below/Left/Right) + run Scale ruler, then press C.' };
  }
  const deg = emp ? emp.rmseDeg : rep.rmseDeg;
  if (deg > 3.5) {
    return { verdict: 'HIGH_HOLDOUT_ERROR', severity: 'warn', why: (emp ? 'Empirical' : 'Holdout') + ' error is ~' + fmt(deg, 2) + '°.', nextStep: 'Use Fullscreen (F), keep head still on blue dots, and retry (C).' };
  }
  return { verdict: 'GOOD_LOCK', severity: 'good', why: (emp ? 'Empirical ' + fmt(emp.rmseMm, 1) + ' mm / ~' + fmt(emp.rmseDeg, 2) + '°' : 'Holdout ~' + fmt(rep.rmseDeg, 2) + '°') + ' · vertical travel ' + fmt(sy, 1) + ' px.', nextStep: 'Ready — click targets (Space/wink) and S1 will keep adapting to posture.' };
}

// --- S0 5-Dot Unseen Empirical Accuracy Meter ---
const EMP_PTS = [[0.25,0.25],[0.75,0.25],[0.50,0.50],[0.25,0.75],[0.75,0.75]];
let empIdx = 0, empResults = [], empiricalReport = null;
function startEmpiricalMeasure() {
  if (!running || !model) return;
  stage = 'measure'; empIdx = 0; empResults = []; samples = []; since = performance.now();
  $('workspace')?.classList.remove('active');
  raw.hidden = true; reticle.style.display = 'none';
  document.body.classList.add('calibrating');
  calDot.style.display = calRing.style.display = calPrompt.style.display = 'block';
  positionEmpiricalDot();
}
function positionEmpiricalDot() {
  since = performance.now(); samples = [];
  const pt = cssPoint(EMP_PTS[empIdx]);
  place(calDot, pt); place(calRing, pt); setRingProgress(0);
  calDot.style.borderColor = '#a78bfa';
  calPrompt.style.bottom = EMP_PTS[empIdx][1] > 0.62 ? 'auto' : '5%';
  calPrompt.style.top = EMP_PTS[empIdx][1] > 0.62 ? '5%' : 'auto';
  calPrompt.textContent = 'Empirical meter (' + (empIdx + 1) + ' / 5) · stare steadily at purple dot · Esc cancels';
}
function finishEmpiricalMeasure() {
  exitCalibration();
  const rmsPx = Math.sqrt(empResults.reduce((s, r) => s + r.px * r.px, 0) / empResults.length);
  const rmsDeg = Math.sqrt(empResults.reduce((s, r) => s + r.deg * r.deg, 0) / empResults.length);
  const biasXMm = (empResults.reduce((s, r) => s + r.dx, 0) / empResults.length) * geometry.cm * 10;
  const biasYMm = (empResults.reduce((s, r) => s + r.dy, 0) / empResults.length) * geometry.cm * 10;
  empiricalReport = {
    points: empResults.length,
    rmsePx: rmsPx,
    rmseMm: rmsPx * geometry.cm * 10,
    rmseDeg: rmsDeg,
    biasMm: [biasXMm, biasYMm],
    worstPx: Math.max(...empResults.map(r => r.px)),
    results: empResults
  };
  s1State.lastVerdict = classifyDiagnostics(report, empiricalReport);
  quality.hidden = false;
  quality.style.color = s1State.lastVerdict.severity === 'good' ? '#4ade80' : '#fbbf24';
  quality.textContent = '5-pt Empirical: ' + fmt(empiricalReport.rmseMm, 1) + ' mm (' + fmt(rmsPx, 0) + ' px / ~' + fmt(rmsDeg, 2) + '°) · bias (' + fmt(biasXMm, 1) + ', ' + fmt(biasYMm, 1) + ') mm · ' + s1State.lastVerdict.verdict;
  $('workspace')?.classList.add('active');
  showPanel(true);
}

const $ = (id) => document.getElementById(id);
const cam = $("cam"), reticle = $("reticle"), calDot = $("calDot"), calPrompt = $("calPrompt");
const sFps = $("sFps"), sInfer = $("sInfer"), sDist = $("sDist"), sHeight = $("sHeight"), sState = $("sState"), sHits = $("sHits");
const btnStart = $("btnStart"), btnStart2 = $("btnStart2"), btnCal = $("btnCal"), btnReset = $("btnReset");
let landmarker, running=false, paused=false, model=null, report=null, lastFeat=null, lastPtr=null;
let hits=0, targets=[], filter=new LiveGazeFilter(), wink=new WinkClick(), history3=[], frames=[], lastGood=-Infinity;
let geometry, stage='idle', index=0, since=0, samples=[], anchors=[], sweep=[], blockedUntil=0, lostCount=0;
const pts=[[.5,.5],[.27,.29],[.08,.10],[.50,.10],[.92,.10],[.73,.29],[.92,.50],[.92,.90],[.73,.71],[.50,.90],[.08,.90],[.27,.71],[.08,.50]];
let bridgeWs = null, speechRec = null, speaking = false;
function connectOsBridge(on) {
  const st = $('bridgeState');
  if (!on) { try { bridgeWs?.close(); } catch {} bridgeWs = null; if (st) st.textContent = 'disconnected'; return; }
  if (st) st.textContent = 'connecting ws://127.0.0.1:8799…';
  try {
    bridgeWs = new WebSocket('ws://127.0.0.1:8799');
    bridgeWs.onopen = () => { if (st) st.textContent = 'LIVE — driving macOS cursor'; };
    bridgeWs.onclose = () => { if (st) st.textContent = 'disconnected (run bridge.py locally)'; bridgeWs = null; };
    bridgeWs.onerror = () => { if (st) st.textContent = 'bridge not running on localhost:8799'; };
  } catch { if (st) st.textContent = 'connection blocked'; }
}
function sendOsCursor(x, y, click = false) {
  if (!bridgeWs || bridgeWs.readyState !== 1) return;
  const sx = Math.round((window.screenX || 0) + x);
  const sy = Math.round((window.screenY || 0) + (document.fullscreenElement ? 0 : Math.max(0, outerHeight - innerHeight)) + y);
  bridgeWs.send(JSON.stringify({ x: sx, y: sy, click }));
}
if ($('osBridge')) $('osBridge').onchange = (e) => connectOsBridge(e.target.checked);

function runWorkspaceAction(action) {
  const reader = $('readerScroll'), note = $('noteBox'), status = $('deckStatus');
  if (action === 'scrollUp' && reader) { reader.scrollBy({ top: -220, behavior: 'smooth' }); if (status) status.textContent = 'scrolled up'; }
  else if (action === 'scrollDown' && reader) { reader.scrollBy({ top: 220, behavior: 'smooth' }); if (status) status.textContent = 'scrolled down'; }
  else if (action === 'speak') {
    if (!window.speechSynthesis) { if (status) status.textContent = 'TTS unavailable'; return; }
    if (speaking) { speechSynthesis.cancel(); speaking = false; if (status) status.textContent = 'speech stopped'; }
    else {
      const u = new SpeechSynthesisUtterance(reader?.innerText?.slice(0, 1200) || 'Ready.');
      u.onend = () => { speaking = false; if (status) status.textContent = 'speech done'; };
      speaking = true; speechSynthesis.speak(u); if (status) status.textContent = 'reading aloud…';
    }
  } else if (action === 'dictate') {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { if (status) status.textContent = 'Web Speech API unavailable'; return; }
    if (speechRec) { speechRec.stop(); speechRec = null; if (status) status.textContent = 'dictation stopped'; return; }
    speechRec = new SR(); speechRec.continuous = false; speechRec.interimResults = false;
    speechRec.onresult = (ev) => {
      const txt = ev.results?.[0]?.[0]?.transcript || '';
      if (note && txt) note.value = (note.value ? note.value + '\n' : '') + txt;
      if (status) status.textContent = 'dictated: ' + txt.slice(0, 28);
    };
    speechRec.onend = () => { speechRec = null; };
    speechRec.start(); if (status) status.textContent = 'listening… speak now';
  } else if (action === 'pasteDoc') {
    navigator.clipboard?.readText().then(txt => {
      if (txt && reader) { reader.innerHTML = '<h2>Clipboard Document</h2>' + txt.split(/\n\n+/).map(p => '<p>' + p.replace(/</g, '&lt;') + '</p>').join(''); if (status) status.textContent = 'loaded clipboard'; }
    }).catch(() => { if (status) status.textContent = 'clipboard permission needed'; });
  } else if (action === 'copyNotes') {
    navigator.clipboard?.writeText(note?.value || '').then(() => { if (status) status.textContent = 'notes copied'; }).catch(() => {});
  } else if (action === 'toggleDwell') {
    if ($('dwell')) { $('dwell').checked = !$('dwell').checked; if (status) status.textContent = 'dwell: ' + ($('dwell').checked ? 'ON' : 'OFF'); }
  } else if (action === 'recal') {
    startCalibration();
  }
}

function spawnTargets() {
  const ws = $('workspace');
  if (ws) ws.classList.add('active');
  targets = Array.from(document.querySelectorAll('.gazeBtn'));
  targets.forEach(el => { el.onclick = () => confirmTarget(el); });
}
function triggerHit(el) { hits++; sHits.textContent = String(hits); el.classList.add("hit"); setTimeout(() => el.classList.remove("hit"), 220); if (el.dataset?.action) runWorkspaceAction(el.dataset.action); }
function confirmTarget(el) {
  if (!el) return;
  if (lastFeat && model) {
    const b = el.getBoundingClientRect();
    const rawPred = applyS1(predict(model, lastFeat), lastFeat);
    s1GateAndAdapt([b.left + b.width / 2, b.top + b.height / 2], rawPred, lastFeat, filter.state);
  }
  triggerHit(el);
}
function fireClickAt(x, y) {
  reticle.classList.add("clickFlash");
  setTimeout(() => reticle.classList.remove("clickFlash"), 180);
  sendOsCursor(x, y, true);
  const direct = document.elementFromPoint(x, y)?.closest?.('.gazeBtn');
  const el = direct || ($('magnet')?.checked ? intentFocusEl : null);
  if (el) confirmTarget(el);
}
const raw=$('raw'), panel=$('camWrap'), quality=$('quality'), mesh=$('mesh'), map=$('map'), widthInput=$('widthCm');
const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):'—';
const cssPoint=([a,b])=>[a*geometry.w,b*geometry.h];
function place(el,[x,y]) { el.style.left=x+'px';el.style.top=y+'px'; }
function dropPointer() {
  raw.hidden=true;reticle.style.display='none'; lastPtr=null; lastGood=-Infinity;
  filter=new LiveGazeFilter();wink=new WinkClick();history3=[];
  targets.forEach(el=>el.classList.remove('hovered'));
}
function showPanel(show) {
  panel.hidden=!show; $('debug').setAttribute('aria-pressed',String(show));
  $('debug').textContent=show?'Hide diagnostics':'Diagnostics';
}
const calRing=$('calRing'), calArc=$('calArc'), camMountInput=$('camMount'), bezelInput=$('bezelCm');
function computeGeometry() {
  const displayCm=clamp(+widthInput?.value || 30.2,15,150);
  const bezelCm=clamp(Number.isFinite(parseFloat(bezelInput?.value))?parseFloat(bezelInput.value):0.8,0,20);
  const mount=camMountInput?.value || 'top';
  const cm=displayCm/Math.max(320,screen.width);
  const wx=(typeof window.screenX==='number'?window.screenX:0)-(screen.availLeft||0);
  const wy=(typeof window.screenY==='number'?window.screenY:0)-(screen.availTop||0);
  const chromeTop=document.fullscreenElement?0:Math.max(0,outerHeight-innerHeight);
  // Real camera position in viewport CSS px relative to the current browser window
  let ox=screen.width/2-wx;
  let oy=-(wy+chromeTop)-bezelCm/cm;
  if(mount==='bottom'){ oy=screen.height-(wy+chromeTop)+bezelCm/cm; }
  else if(mount==='left'){ ox=-wx-bezelCm/cm; oy=screen.height/2-(wy+chromeTop); }
  else if(mount==='right'){ ox=screen.width-wx+bezelCm/cm; oy=screen.height/2-(wy+chromeTop); }
  return {w:innerWidth,h:innerHeight,displayCm,bezelCm,mount,screenWidth:screen.width,cm,
    wx,wy,chromeTop,ox,oy,focalRatio:.87,canthiCm:9.2};
}
function syncWindowOrigin() {
  if(!geometry) return;
  const g=computeGeometry();
  geometry.wx=g.wx; geometry.wy=g.wy; geometry.chromeTop=g.chromeTop;
  geometry.ox=g.ox; geometry.oy=g.oy;
}
function setRingProgress(frac) {
  if(!calArc) return;
  const f=clamp(frac,0,1);
  calArc.style.strokeDashoffset=String(119.38*(1-f));
}
function toggleFullscreen() {
  if(document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
  else document.documentElement.requestFullscreen?.().catch(()=>{});
}
function startCalibration() {
  if(!running) return;
  geometry=computeGeometry();
  paused=false;dropPointer(); model=report=null; quality.hidden=map.hidden=true;
  frames=[];anchors=[];sweep=[];index=0;blockedUntil=0;lostCount=0;empiricalReport=null;resetS1();if($('btnMeasure'))$('btnMeasure').disabled=true;
  $('welcome')?.remove(); $('workspace')?.classList.remove('active'); targets=[];
  document.body.classList.add('calibrating'); calDot.style.display=calRing.style.display=calPrompt.style.display='block';
  positionPoint();
}
function positionPoint() {
  since=performance.now();samples=[];stage=index<pts.length?'hold':'sweep';
  const moving=stage==='sweep';const pt=cssPoint(moving?pts[0]:pts[index]);place(calDot,pt);place(calRing,pt);setRingProgress(0);
  calDot.style.borderColor=moving?'#fbbf24':'#38bdf8';
  // Keep instructions away from the active dot, including bottom-center.
  calPrompt.style.bottom=!moving && pts[index][1]>.62?'auto':'5%';
  calPrompt.style.top=!moving && pts[index][1]>.62?'5%':'auto';
  promptFor('');
}
function promptFor(reason) {
  if(stage==='idle')return;
  const label=stage==='sweep'?'Fix center · gently nod, lean in and return':(index+1)+' / 13 · follow the dot with your eyes';
  calPrompt.textContent=label+' · '+(reason || (stage==='sweep'?'amber':'hold still'))+' · Esc cancels';
}
function exitCalibration(){
  document.body.classList.remove('calibrating');stage='idle';calDot.style.display=calRing.style.display=calPrompt.style.display='none';
}
function finish() {
  exitCalibration(); report=validate(anchors,sweep);report.rejectedFrames=lostCount;report.leanDrift=computeLeanDrift(report.axes,sweep);s1State.lastVerdict=classifyDiagnostics(report,null);
  const {rmsePx,rmseDeg,weak,poor,coverage}=report;
  const littleMotion=coverage.z[1]-coverage.z[0]<2 && coverage.pitch[1]-coverage.pitch[0]<3;
  quality.hidden=false;quality.style.color=poor?'#fbbf24':'#a6e5ff';
  quality.textContent='13-point holdout RMSE · '+fmt(rmsePx,0)+' CSS px / ~'+fmt(rmseDeg,2)+'° · '+
    (weak?'Weak eye signal. Move closer, improve lighting and retry (C).':poor?'High error. Keep head still for blue dots; retry (C).':littleMotion?'Limited pose coverage · C to repeat':'D for residuals');
  drawMap();if(poor) showPanel(true);
  if(weak) { sState.textContent='retry';return; }
  model=report.axes;filter.setNoiseScale(report.rmsePx);if($('btnMeasure'))$('btnMeasure').disabled=false;spawnTargets();
}
function collect(f,now,reason) {
  const elapsed=now-since;
  if(elapsed>14000){cancel('Not enough stable frames. Face the light and move closer');return;}
  if(reason){lostCount++;samples=[];setRingProgress(0);promptFor(reason);return;}
  if(elapsed<(index===0?650:350)) {promptFor('settling');return;}
  samples.push({f,t:now});
  if(stage==='measure') {
    samples = samples.filter(x => now - x.t < 900);
    setRingProgress(Math.min(1, samples.length / 10));
    if (samples.length >= 10) {
      const fMed = center(samples.map(x => x.f));
      const target = cssPoint(EMP_PTS[empIdx]);
      const predicted = applyS1(predict(model, fMed), fMed);
      const dx = predicted[0] - target[0], dy = predicted[1] - target[1];
      empResults.push({ id: empIdx, target, predicted, dx, dy, px: Math.hypot(dx, dy), deg: angular(fMed, target, predicted) });
      empIdx++;
      if (empIdx >= EMP_PTS.length) finishEmpiricalMeasure(); else positionEmpiricalDot();
    }
    return;
  }
  if(stage==='sweep') {
    if(samples.length>=3 && now-samples[0].t>=155) {
      sweep.push({f:center(samples.map(x=>x.f)),target:cssPoint(pts[0]),id:0});samples=[];
    }
    const pct=Math.min(1,elapsed/3100);setRingProgress(pct);
    const dz=sweep.length?range(sweep.map(x=>x.f),'z'):0, dp=sweep.length?range(sweep.map(x=>x.f),'pitch'):0;
    promptFor(Math.round(pct*100)+'% · ΔZ '+fmt(dz,1)+'cm · Δpitch '+fmt(dp,1)+'°');
    if(elapsed>=3100 && sweep.length>=4)finish();return;
  }
  samples=samples.filter(x=>now-x.t<1100);
  setRingProgress(samples.length?Math.min(1,(now-samples[0].t)/300):0);promptFor(elapsed>2500?'hold steady · use brighter light':'sampling');
  if(samples.length<5 || now-samples[0].t<300)return;
  const rows=samples.map(x=>x.f),keys=['u','v','du','dv','yaw','pitch','z'];
  const bounds=keys.map((k,i)=>[k,avg(rows,k),Math.max(i < 4 ? .012 : 1,3*mad(rows,k))]);
  const good=rows.filter(r=>bounds.every(([k,m,d])=>Math.abs(r[k]-m)<=d));
  if(good.length<Math.max(5,.7*rows.length))return;
  const nu=mad(good,'u'),nv=mad(good,'v');
  if(nu>.028 || nv>.024 || mad(good,'yaw')>1.6 || mad(good,'pitch')>1.6 || mad(good,'z')>1.7)return;
  // Reject split windows during a saccade, even when both modes pass MAD.
  const n=Math.floor(good.length/2);
  if(['u','v'].some(k=>Math.abs(avg(good.slice(0,n),k)-avg(good.slice(-n),k))>.029))return;
  calDot.style.borderColor='#4ade80';
  anchors.push({id:index,target:cssPoint(pts[index]),f:center(good),nu,nv,n:good.length,trimmed:rows.length-good.length,weight:1});
  index++;positionPoint();
}
function drawMap() {
  map.hidden=false;const g=map.getContext('2d');g.clearRect(0,0,map.width,map.height);
  g.font='18px monospace';g.fillStyle='#a8abb5';g.fillText('Holdout · target → prediction · CSS px',18,22);
  const scale=([x,y])=>[20+592*x/geometry.w,34+194*y/geometry.h];
  for(const r of report.residuals) {
    const [x,y]=scale(r.target),[a,b]=scale(r.predicted);
    g.strokeStyle=g.fillStyle=r.deg>3?'#ffaf5f':'#5ad1f8';g.lineWidth=3;
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();g.beginPath();g.arc(x,y,6,0,7);g.stroke();
    g.beginPath();g.arc(a,b,4,0,7);g.fill();g.fillText(fmt(r.px,0),x+10,y+6);
  }
}
function overlay(res,f) {
  const w=cam.videoWidth,h=cam.videoHeight;
  if(mesh.width!==w || mesh.height!==h){mesh.width=w;mesh.height=h;}
  const g=mesh.getContext('2d');g.clearRect(0,0,w,h);if(!f)return;
  const lm=res.faceLandmarks[0];g.lineWidth=w/430;
  for(const i of [33,133,362,263,468,473]) {
    const {x,y}=lm[i];g.fillStyle=i>=468?'#ffdc5d':'#45e1ff';g.beginPath();g.arc(x*w,y*h,w/260,0,7);g.fill();
    if(i>=468){g.strokeStyle='#ffdc5d';g.beginPath();for(let j=1;j<=4;j++)g.lineTo(lm[i+j].x*w,lm[i+j].y*h);g.closePath();g.stroke();}
  }
  const m=res.facialTransformationMatrixes[0].data;
  for(const [i,color] of [[0,'#ff746b'],[4,'#72ed87'],[8,'#74a8ff']]) {
    const x=w*lm[1].x,y=h*lm[1].y;g.strokeStyle=color;g.lineWidth=w/260;g.beginPath();g.moveTo(x,y);g.lineTo(x+w*.07*m[i],y-w*.07*m[i+1]);g.stroke();
  }
}
function diagnose(res,f,reason,record) {
  if(panel.hidden || stage!=='idle') return;
  overlay(res,f);
  const lines=[cam.videoWidth+'×'+cam.videoHeight+' local · '+(reason || 'tracking')];
  if(f){
    lines.push('Iris Ø X/Y  '+fmt(f.irisX)+' / '+fmt(f.irisY)+' camera px',
      '|L−R| '+fmt(Math.hypot(f.du,f.dv)*f.width,2)+' px · blink '+fmt(f.lBlink,2)+' / '+fmt(f.rBlink,2),
      'Yaw/pitch/roll '+[f.yaw,f.pitch,f.roll].map(v=>fmt(v)+'°').join(' / '),
      'Z ~'+fmt(f.z)+' cm · height ~'+fmt(-f.ey)+' cm',
      'Cam origin ('+fmt(geometry?.ox,0)+', '+fmt(geometry?.oy,0)+') px · '+geometry?.mount+' · win ('+fmt(geometry?.wx,0)+','+fmt(geometry?.wy,0)+')');
  }
  if(report){
    lines.push('Travel X/Y '+report.spans.map(n=>fmt(n,2)).join(' / ')+' camera px',
      'MAD σ X/Y  '+report.noise.map(n=>fmt(n,2)).join(' / ')+' px',
      'Regularized Gram κ∞ '+fmt(report.condition),
      'LOO RMSE '+fmt(report.rmsePx,0)+' px / ~'+fmt(report.rmseDeg,2)+'°',
      'Lean drift '+(report.leanDrift?.sufficient ? fmt(report.leanDrift.dxPer10cm,0)+' / '+fmt(report.leanDrift.dyPer10cm,0)+' px per 10cm' : 'need more lean'),
      'S1 adapt '+s1State.updates+' ok / '+s1State.rejected+' rej · bias ('+fmt(s1State.bx,0)+','+fmt(s1State.by,0)+') px',
      'S1 verdict '+(s1State.lastVerdict?.verdict || '—')+': '+(s1State.lastVerdict?.nextStep || ''));
    if (empiricalReport) lines.push('Empirical 5-pt '+fmt(empiricalReport.rmseMm,1)+' mm / '+fmt(empiricalReport.rmsePx,0)+' px / ~'+fmt(empiricalReport.rmseDeg,2)+'°');
  }
  if(record.filtered)lines.push('Raw → filtered Δ '+fmt(Math.hypot(...record.raw.map((x,i)=>x-record.filtered[i])),0)+' CSS px');
  $('tele').textContent=lines.join('\n');
}
$('debug').onclick=()=>showPanel(panel.hidden);
$('dual').onchange=()=>{raw.hidden=!$('dual').checked || !lastPtr;};
$('copy').onclick=async()=>{
  const text=JSON.stringify({schema:'astra-gaze.diagnostics.v3',geometry,camera:[cam.videoWidth,cam.videoHeight],
    units:'relative ms, camera px, cm, degrees, normalized eye widths (u,v,du,dv), CSS px predictions',
    calibration:report,empirical:empiricalReport,s1:s1State,frames},(k,v)=>typeof v==='number'?+v.toFixed(5):v);
  try {await navigator.clipboard.writeText(text);$('copy').textContent='Copied · '+frames.length+' frames';}
  catch {const box=$('fallback');box.hidden=false;box.value=text;box.focus();box.select();$('copy').textContent='Copy manually · Esc';}
  setTimeout(()=>$('copy').textContent='Copy diagnostics JSON',2400);
};
$('fallback').onblur=()=>$('fallback').hidden=true;

let personalModel = null;
const pRawL = document.createElement('canvas'); pRawL.width = 128; pRawL.height = 64;
const pRawR = document.createElement('canvas'); pRawR.width = 128; pRawR.height = 64;
const pIrisL = document.createElement('canvas'); pIrisL.width = 24; pIrisL.height = 14;
const pIrisR = document.createElement('canvas'); pIrisR.width = 24; pIrisR.height = 14;
const pCtxRawL = pRawL.getContext('2d', { willReadFrequently: true });
const pCtxRawR = pRawR.getContext('2d', { willReadFrequently: true });
const pCtxIrisL = pIrisL.getContext('2d', { willReadFrequently: true });
const pCtxIrisR = pIrisR.getContext('2d', { willReadFrequently: true });

async function loadPersonalModel() {
  try {
    const dev = innerWidth > innerHeight ? 'desktop' : 'mobile';
    const res = await fetch('/api/scope/model?device=' + dev, { cache: 'no-store' });
    if (!res.ok) return null;
    const m = await res.json();
    if (m && m.schema === 'gaze.personal.eye-crop-rbf.v1' && Array.isArray(m.sv)) {
      m._sv = m.sv.map(row => Float32Array.from(row));
      personalModel = m;
      return m;
    }
  } catch {}
  return null;
}

function predictPersonalEyeCrop(res) {
  const m = personalModel;
  const lm = res?.faceLandmarks?.[0];
  if (!m || !m._sv || !lm || lm.length < 478 || !cam.videoWidth || !cam.videoHeight) return null;
  const vw = cam.videoWidth, vh = cam.videoHeight;
  const cropEye = (idxA, idxB, irisIdx, dstCtx) => {
    const ax = lm[idxA].x * vw, ay = lm[idxA].y * vh;
    const bx = lm[idxB].x * vw, by = lm[idxB].y * vh;
    const cx = (ax + bx) * 0.5, cy = (ay + by) * 0.5;
    const eyeW = Math.max(40, Math.hypot(bx - ax, by - ay) * 1.9);
    const eyeH = eyeW * 0.5;
    const sx = clamp(cx - eyeW * 0.5, 0, Math.max(0, vw - eyeW));
    const sy = clamp(cy - eyeH * 0.5, 0, Math.max(0, vh - eyeH));
    dstCtx.drawImage(cam, sx, sy, eyeW, eyeH, 0, 0, 128, 64);
    return { sx, sy, sw: eyeW, mx: ((lm[irisIdx].x * vw) - sx) * (128 / eyeW), my: ((lm[irisIdx].y * vh) - sy) * (64 / eyeH) };
  };
  const extractPatch = (src, dstCtx) => {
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
  };
  const lb = cropEye(33, 133, 468, pCtxRawL);
  const rb = cropEye(362, 263, 473, pCtxRawR);
  const pl = extractPatch(pRawL, pCtxIrisL);
  const pr = extractPatch(pRawR, pCtxIrisR);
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
  const isMatern = m.kernel === 'matern32';
  for (let j = 0; j < m._sv.length; j++) {
    const sv = m._sv[j];
    let d2 = 0;
    for (let k = 0; k < x.length; k++) { const diff = x[k] - sv[k]; d2 += diff * diff; }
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

async function startCamera() {
  btnStart.disabled = true; if (btnStart2) btnStart2.disabled = true; sState.textContent = "loading model…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } }, audio: false });
    cam.srcObject = stream; await cam.play();
    const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
    landmarker = await FaceLandmarker.createFromOptions(vision, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate: "GPU" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    btnStart.hidden=true; running = true; btnCal.disabled = false; btnReset.disabled = false;
    const pm = $('usePersonal')?.checked ? await loadPersonalModel() : null;
    if (pm) {
      $('welcome')?.remove();
      filter.setNoiseScale(pm.loocv?.rbfMedPx || 85);
      if ($('btnMeasure')) $('btnMeasure').disabled = false;
      spawnTargets();
      sState.textContent = "personal 3/2 (" + pm.samples + "n · " + (pm.loocv?.rbfMedPx ?? "?") + "px)";
      if ($('sGap')) $('sGap').textContent = (pm.loocv?.rbfMedPx ?? "—") + "px";
      schedule();
    } else {
      sState.textContent = "ready"; startCalibration(); schedule();
    }
  } catch (err) { sState.textContent = "error: " + (err?.message || err); cam.srcObject?.getTracks().forEach(t=>t.stop()); btnStart.disabled = btnStart2.disabled = false; }
}
let fc=0,fpsT0=performance.now(),lastVT=-1;
function schedule(){
  if(cam.requestVideoFrameCallback)cam.requestVideoFrameCallback(loop);else requestAnimationFrame(loop);
}
function loop(){
  if(!running)return;schedule();
  if(paused || cam.readyState<2 || (!cam.requestVideoFrameCallback && cam.currentTime===lastVT))return;
  lastVT=cam.currentTime;
  const now=performance.now(),res=landmarker.detectForVideo(cam,now),inferMs=performance.now()-now;
  sInfer.textContent=fmt(inferMs)+' ms';
  fc++;if(now-fpsT0>=500){sFps.textContent=fmt(fc*1000/(now-fpsT0),0)+' Hz';fc=0;fpsT0=now;}
  syncWindowOrigin();const f=extract(res,cam.videoWidth,cam.videoHeight);
  let reason=reject(f);
  if(reason)blockedUntil=now+100;else if(now<blockedUntil) reason='settling';
  if(f){
    sDist.textContent='~'+fmt(f.z)+' cm';sHeight.textContent='~'+fmt((report?.baseline.ey??0)-f.ey)+' cm';
    if(report && !reason) {
      const b=report.baseline;
      if(Math.hypot(f.du-b.du,f.dv-b.dv)>.09) reason='eyes disagree';
      else if(Object.entries({z:16,ex:10,ey:10,yaw:14,pitch:14,roll:14}).some(([k,pad])=>{
        const [lo,hi]=report.coverage[k];return f[k]<lo-pad || f[k]>hi+pad;
      }))reason='outside pose · C to retry';
    }
  }else{sHeight.textContent=sDist.textContent='—';}
  const r={ms:Math.round(now),inferMs,stage,point:stage==='hold'?index:null,reason,...f};
  frames.push(r);if(frames.length>180)frames.shift();
  if(stage!=='idle'){
    if(document.hidden){since=now;samples=[];return;}
    collect(f,now,reason);return;
  }
  if(lastPtr && now-lastGood>280 && reason!=='blink' && reason!=='settling' && !wink.eye)dropPointer();
  if(lastPtr && now-lastGood>740)dropPointer();
  if(lastPtr && f && (!reason || reason==='blink' || reason==='settling')){
    const p=wink.update(now/1000,f.lBlink,f.rBlink,lastPtr);if(p)fireClickAt(...p);
  }else if(reason)wink=new WinkClick();
  const usingPersonal = Boolean(personalModel && $('usePersonal')?.checked);
  if(reason || (!usingPersonal && !model)){
    raw.hidden=true;history3=[];sState.textContent=reason || 'calibrate (C)';
    diagnose(res,f,reason,r);return;
  }
  lastFeat=f;lastGood=now;
  const personalXY = usingPersonal ? predictPersonalEyeCrop(res) : null;
  const xy = personalXY || (model ? applyS1(predict(model,f),f) : null);
  if(!xy){ raw.hidden=true; return; }
  r.raw=xy;
  const bound=([x,y])=>[clamp(x,0,innerWidth-1),clamp(y,0,innerHeight-1)];
  raw.hidden=!$('dual').checked;place(raw,bound(xy));
  // 5-frame trimmed mean before velocity tests: strips single-frame MediaPipe iris spikes cleanly
  history3.push(xy);if(history3.length>5)history3.shift();
  const trimMean=arr=>{if(arr.length<4)return median(arr);const s=Float64Array.from(arr).sort();let sum=0;for(let k=1;k<s.length-1;k++)sum+=s[k];return sum/(s.length-2);};
  const [x,y]=bound([0,1].map(i=>trimMean(history3.map(v=>v[i]))));
  const out=filter.update(x,y,now/1000,f.yaw,f.pitch);
  let fx=out.x, fy=out.y;
  // Intent-first Voronoi target selection with hysteresis: picks WHICH button you mean even with 40-150px raw webcam error!
  if($('magnet')?.checked && out.state!=='clutch' && targets.length) {
    intentFocusEl = pickIntentTarget(fx, fy, intentFocusEl, targets);
    if(intentFocusEl) {
      const b=intentFocusEl.getBoundingClientRect();
      const cx=b.left+b.width/2, cy=b.top+b.height/2;
      fx = fx + 0.85 * (cx - fx);
      fy = fy + 0.85 * (cy - fy);
    }
  } else {
    intentFocusEl = null;
  }
  lastPtr=r.filtered=bound([fx,fy]);r.state=out.state;
  reticle.style.display='block';place(reticle,lastPtr);
  reticle.classList.toggle('locked',out.state==='locked' || !!intentFocusEl);reticle.classList.toggle('clutch',out.state==='clutch');
  sState.textContent=intentFocusEl ? 'intent locked' : out.state;

  // Update target focus rings & optional hands-free Dwell Click (650ms)
  const dwellOn = !!$('dwell')?.checked;
  if (dwellOn && intentFocusEl && now >= dwellCooldownUntil) {
    if (dwellTargetEl !== intentFocusEl) { dwellTargetEl = intentFocusEl; dwellStartMs = now; }
    const frac = clamp((now - dwellStartMs) / 650, 0, 1);
    if (frac >= 1) {
      confirmTarget(intentFocusEl);
      dwellCooldownUntil = now + 750;
      dwellStartMs = now + 750;
    }
  } else {
    dwellTargetEl = null; dwellStartMs = 0;
  }
  targets.forEach(el => {
    const isFocused = el === intentFocusEl;
    el.classList.toggle('focused', isFocused);
    const bar = el.querySelector?.('.dwellBar');
    if (bar) {
      const frac = (dwellOn && isFocused && el === dwellTargetEl && now >= dwellCooldownUntil) ? clamp((now - dwellStartMs) / 650, 0, 1) : 0;
      bar.style.width = (frac * 100).toFixed(1) + '%';
    }
  });
  // Hands-free Gaze Auto-Scroll inside the reader pane
  const reader = $('readerScroll');
  if (reader && $('workspace')?.classList.contains('active') && out.state !== 'clutch') {
    const rb = reader.getBoundingClientRect();
    if (fx >= rb.left && fx <= rb.right && fy >= rb.top && fy <= rb.bottom) {
      const relY = (fy - rb.top) / Math.max(1, rb.height);
      if (relY > 0.78) { reader.scrollTop += 4.5; if ($('scrollState')) $('scrollState').textContent = 'scroll: down ↓'; }
      else if (relY < 0.18) { reader.scrollTop -= 4.5; if ($('scrollState')) $('scrollState').textContent = 'scroll: up ↑'; }
      else { if ($('scrollState')) $('scrollState').textContent = 'scroll: reading'; }
    } else {
      if ($('scrollState')) $('scrollState').textContent = 'scroll: idle';
    }
  }
  sendOsCursor(fx, fy, false);
  diagnose(res,f,'',r);
}
// --- S0 Physical Scale Ruler wiring ---
const rulerModal = $('rulerModal'), rulerBox = $('rulerBox'), rulerSlider = $('rulerSlider'), rulerRef = $('rulerRef'), rulerReadout = $('rulerReadout');
try { const savedW = localStorage.getItem('astra_display_cm'); if (savedW && widthInput) widthInput.value = savedW; } catch {}
function updateRulerUI() {
  const px = +rulerSlider.value, mm = +rulerRef.value;
  const aspect = mm === 85.6 ? 53.98 / 85.6 : mm === 71.6 ? 147.6 / 71.6 : 66.3 / 156.0;
  rulerBox.style.width = px + 'px';
  rulerBox.style.height = Math.min(260, Math.round(px * aspect)) + 'px';
  rulerBox.textContent = mm.toFixed(1) + ' mm (' + px + ' CSS px)';
  const pxPerMm = px / mm;
  const dispCm = (screen.width / pxPerMm) / 10;
  rulerReadout.textContent = pxPerMm.toFixed(2) + ' px/mm → display ' + dispCm.toFixed(1) + ' cm';
}
function openRuler() { if (!rulerModal) return; rulerModal.hidden = false; updateRulerUI(); }
if (rulerSlider) rulerSlider.oninput = updateRulerUI;
if (rulerRef) rulerRef.onchange = updateRulerUI;
if ($('btnRuler')) $('btnRuler').onclick = openRuler;
if ($('btnRuler2')) $('btnRuler2').onclick = openRuler;
if ($('rulerCancel')) $('rulerCancel').onclick = () => { rulerModal.hidden = true; };
if ($('rulerApply')) $('rulerApply').onclick = () => {
  const px = +rulerSlider.value, mm = +rulerRef.value;
  const dispCm = ((screen.width / (px / mm)) / 10).toFixed(1);
  if (widthInput) widthInput.value = dispCm;
  try { localStorage.setItem('astra_display_cm', dispCm); } catch {}
  rulerModal.hidden = true;
  if (geometry) { geometry = computeGeometry(); }
};

btnStart.onclick=btnStart2.onclick=startCamera;btnCal.onclick=startCalibration;$('btnFs').onclick=toggleFullscreen;if($('btnMeasure'))$('btnMeasure').onclick=startEmpiricalMeasure;
btnReset.onclick=()=>{hits=0;sHits.textContent='0';};
function cancel(message){
  exitCalibration();dropPointer();model=null;report=null;map.hidden=true;
  quality.textContent=message+' · press C to calibrate';quality.hidden=false;
}
window.addEventListener('resize',()=>{
  if(running && geometry && (geometry.w!==innerWidth || geometry.h!==innerHeight))cancel('Window changed');
});
window.addEventListener('keydown',e=>{
  if(!$('fallback').hidden){if(e.key==='Escape')$('fallback').hidden=true;return;}
  if(!running || e.metaKey || e.ctrlKey || e.altKey)return;
  if(e.key==='Escape'){
    if(stage!=='idle')cancel('Canceled');else{paused=!paused;dropPointer();sState.textContent=paused?'paused':'active';}
  }else if(e.code==='KeyC' && !e.repeat)startCalibration();
  else if(e.code==='KeyD' && !e.repeat)showPanel(panel.hidden);
  else if(e.code==='KeyF' && !e.repeat)toggleFullscreen();
  else if(e.code==='Space'){
    e.preventDefault();if(lastPtr && !e.repeat && performance.now()-lastGood<250)fireClickAt(...lastPtr);
  }else if(e.key==='Shift' && !e.repeat && lastPtr)filter.enterClutch(lastFeat.yaw,lastFeat.pitch);
  else if(filter.clutch){
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(Array.isArray(d)){e.preventDefault();filter.nudge(...d);}
  }
});
window.addEventListener('keyup',e=>{if(e.key==='Shift')filter.exitClutch();});
window.addEventListener('blur',()=>{dropPointer();if(stage!=='idle')positionPoint();});
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    if (url.pathname === "/status.json" || url.pathname === "/eval.json") {
      return new Response(JSON.stringify({
        ok: true,
        name: "gaze",
        url: "https://gaze.customer0.dev/",
        spore: "https://spore.customer0.dev/acoyfellow/gaze",
        github: "https://github.com/acoyfellow/gaze",
        version: "0.7.0", benchScope: "domain simulation only; not webcam accuracy", bench: BENCH
      }, null, 2), { headers: { ...cors, "content-type": "application/json; charset=utf-8" } });
    }


    if (url.pathname === "/api/scope/upload" && request.method === "POST") {
      if (!env?.DATASETS) {
        return new Response(JSON.stringify({ ok: false, error: "DATASETS R2 binding missing" }), { status: 500, headers: { ...cors, "content-type": "application/json" } });
      }
      const body = await request.text();
      const lines = body.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (!lines.length) {
        return new Response(JSON.stringify({ ok: false, error: "empty jsonl" }), { status: 400, headers: { ...cors, "content-type": "application/json" } });
      }
      let first = {};
      try { first = JSON.parse(lines[0]); } catch {}
      const ts = new Date().toISOString().replace(/[:.]/g, "-");
      const key = "datasets/scope-" + ts + "-" + lines.length + "n.jsonl";
      const payload = lines.join("\n") + "\n";
      await env.DATASETS.put(key, payload, { httpMetadata: { contentType: "application/x-ndjson" } });
      const meta = {
        key,
        count: lines.length,
        bytes: payload.length,
        uploadedAt: new Date().toISOString(),
        vw: first.vw || null,
        vh: first.vh || null,
        sensor: first.sensor || null
      };
      await env.DATASETS.put("datasets/latest.json", JSON.stringify(meta, null, 2), { httpMetadata: { contentType: "application/json" } });
      return new Response(JSON.stringify({ ok: true, ...meta, pullUrl: "https://gaze.customer0.dev/api/scope/latest" }, null, 2), {
        headers: { ...cors, "content-type": "application/json; charset=utf-8" }
      });
    }

    if (url.pathname === "/api/scope/latest" && request.method === "GET") {
      if (!env?.DATASETS) {
        return new Response(JSON.stringify({ ok: false, error: "DATASETS R2 binding missing" }), { status: 500, headers: { ...cors, "content-type": "application/json" } });
      }
      const metaObj = await env.DATASETS.get("datasets/latest.json");
      if (!metaObj) {
        return new Response(JSON.stringify({ ok: false, error: "no dataset uploaded yet" }), { status: 404, headers: { ...cors, "content-type": "application/json" } });
      }
      const meta = await metaObj.json();
      const dataObj = await env.DATASETS.get(meta.key);
      if (!dataObj) {
        return new Response(JSON.stringify({ ok: false, error: "dataset object missing" }), { status: 404, headers: { ...cors, "content-type": "application/json" } });
      }
      return new Response(dataObj.body, {
        headers: {
          ...cors,
          "content-type": "application/x-ndjson; charset=utf-8",
          "x-dataset-key": meta.key,
          "x-dataset-count": String(meta.count),
          "cache-control": "no-store"
        }
      });
    }


    if (url.pathname === "/api/scope/model" && request.method === "POST") {
      if (!env?.DATASETS) {
        return new Response(JSON.stringify({ ok: false, error: "DATASETS R2 binding missing" }), { status: 500, headers: { ...cors, "content-type": "application/json" } });
      }
      const text = await request.text();
      let parsed;
      try { parsed = JSON.parse(text); } catch {
        return new Response(JSON.stringify({ ok: false, error: "invalid json" }), { status: 400, headers: { ...cors, "content-type": "application/json" } });
      }
      const devParam = url.searchParams.get("device");
      const device = (devParam === "desktop" || devParam === "mobile")
        ? devParam
        : ((parsed.vw && parsed.vh) ? (parsed.vw > parsed.vh ? "desktop" : "mobile") : "latest");
      const key = "models/personal-" + device + ".json";
      await env.DATASETS.put(key, text, { httpMetadata: { contentType: "application/json" } });
      await env.DATASETS.put("models/personal-latest.json", text, { httpMetadata: { contentType: "application/json" } });
      return new Response(JSON.stringify({ ok: true, device, key, samples: parsed.samples || null, bytes: text.length, loocv: parsed.loocv || null }, null, 2), {
        headers: { ...cors, "content-type": "application/json; charset=utf-8" }
      });
    }

    if (url.pathname === "/api/scope/model" && request.method === "GET") {
      if (!env?.DATASETS) {
        return new Response(JSON.stringify({ ok: false, error: "DATASETS R2 binding missing" }), { status: 500, headers: { ...cors, "content-type": "application/json" } });
      }
      const devParam = url.searchParams.get("device");
      const key = (devParam === "desktop" || devParam === "mobile") ? ("models/personal-" + devParam + ".json") : "models/personal-latest.json";
      const obj = (await env.DATASETS.get(key)) || (await env.DATASETS.get("models/personal-latest.json"));
      if (!obj) {
        return new Response(JSON.stringify({ ok: false, error: "no trained model published yet" }), { status: 404, headers: { ...cors, "content-type": "application/json", "cache-control": "no-store" } });
      }
      return new Response(obj.body, {
        headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
      });
    }

    if (url.pathname === "/api/scope/list" && request.method === "GET") {
      if (!env?.DATASETS) {
        return new Response(JSON.stringify({ ok: false, error: "DATASETS R2 binding missing" }), { status: 500, headers: { ...cors, "content-type": "application/json" } });
      }
      const metaObj = await env.DATASETS.get("datasets/latest.json");
      const latest = metaObj ? await metaObj.json().catch(() => null) : null;
      const listed = await env.DATASETS.list({ prefix: "datasets/scope-", limit: 30 });
      const items = (listed.objects || []).map(o => ({ key: o.key, bytes: o.size, uploaded: o.uploaded })).reverse();
      return new Response(JSON.stringify({ ok: true, latest, items }, null, 2), {
        headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
      });
    }

    if (url.pathname === "/scope") {
      return new Response(SCOPE_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (url.pathname === "/pilot") {
      return new Response(PILOT_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }
    if (url.pathname === "/bridge.py") {
      return new Response("#!/usr/bin/env python3\n# Zero-dependency macOS CoreGraphics Hands + Face Pilot bridge for https://gaze.customer0.dev/pilot\n# Supports: move, click (warp+click), scroll (CGEventCreateScrollWheelEvent), key (return/space/escape).\n# Uses pure Python stdlib (ctypes + CoreGraphics) — no pip/pyobjc needed!\n# Safety: moving your physical mouse/trackpad > 90px pauses continuous move for 2.0s.\nimport asyncio, base64, ctypes, hashlib, json, math, struct, time\n\ncg = ctypes.cdll.LoadLibrary(\"/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics\")\n\nclass CGPoint(ctypes.Structure):\n    _fields_ = [(\"x\", ctypes.c_double), (\"y\", ctypes.c_double)]\n\ncg.CGEventCreate.argtypes = [ctypes.c_void_p]\ncg.CGEventCreate.restype = ctypes.c_void_p\ncg.CGEventGetLocation.argtypes = [ctypes.c_void_p]\ncg.CGEventGetLocation.restype = CGPoint\ncg.CGEventCreateMouseEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint32, CGPoint, ctypes.c_uint32]\ncg.CGEventCreateMouseEvent.restype = ctypes.c_void_p\ncg.CGEventCreateScrollWheelEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_int32]\ncg.CGEventCreateScrollWheelEvent.restype = ctypes.c_void_p\ncg.CGEventCreateKeyboardEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint16, ctypes.c_bool]\ncg.CGEventCreateKeyboardEvent.restype = ctypes.c_void_p\ncg.CGEventPost.argtypes = [ctypes.c_uint32, ctypes.c_void_p]\ncg.CFRelease.argtypes = [ctypes.c_void_p]\n\nkCGEventLeftMouseDown = 1\nkCGEventLeftMouseUp = 2\nkCGEventMouseMoved = 5\nkCGMouseButtonLeft = 0\nkCGHIDEventTap = 0\nkCGScrollEventUnitPixel = 0\n\nKEYCODES = {\"return\": 36, \"space\": 49, \"escape\": 53}\n\nlast_sent = None\npaused_until = 0.0\n\ndef get_cursor():\n    ev = cg.CGEventCreate(None)\n    pt = cg.CGEventGetLocation(ev)\n    cg.CFRelease(ev)\n    return pt.x, pt.y\n\ndef move_cursor(x, y):\n    global last_sent, paused_until\n    now = time.monotonic()\n    if now < paused_until:\n        return\n    if last_sent is not None:\n        cx, cy = get_cursor()\n        if math.hypot(cx - last_sent[0], cy - last_sent[1]) > 90.0:\n            paused_until = now + 2.0\n            last_sent = None\n            print(\"[astra-gaze] manual mouse detected — pausing move for 2s\", flush=True)\n            return\n    ev = cg.CGEventCreateMouseEvent(None, kCGEventMouseMoved, CGPoint(float(x), float(y)), kCGMouseButtonLeft)\n    cg.CGEventPost(kCGHIDEventTap, ev)\n    cg.CFRelease(ev)\n    last_sent = (float(x), float(y))\n\ndef click_cursor(x, y):\n    pt = CGPoint(float(x), float(y))\n    mv = cg.CGEventCreateMouseEvent(None, kCGEventMouseMoved, pt, kCGMouseButtonLeft)\n    cg.CGEventPost(kCGHIDEventTap, mv)\n    cg.CFRelease(mv)\n    time.sleep(0.015)\n    down = cg.CGEventCreateMouseEvent(None, kCGEventLeftMouseDown, pt, kCGMouseButtonLeft)\n    up = cg.CGEventCreateMouseEvent(None, kCGEventLeftMouseUp, pt, kCGMouseButtonLeft)\n    cg.CGEventPost(kCGHIDEventTap, down)\n    cg.CGEventPost(kCGHIDEventTap, up)\n    cg.CFRelease(down)\n    cg.CFRelease(up)\n\ndef scroll_cursor(dy):\n    ev = cg.CGEventCreateScrollWheelEvent(None, kCGScrollEventUnitPixel, 1, int(dy))\n    cg.CGEventPost(kCGHIDEventTap, ev)\n    cg.CFRelease(ev)\n\ndef press_key(name):\n    code = KEYCODES.get(str(name).lower())\n    if code is None:\n        return\n    down = cg.CGEventCreateKeyboardEvent(None, code, True)\n    up = cg.CGEventCreateKeyboardEvent(None, code, False)\n    cg.CGEventPost(kCGHIDEventTap, down)\n    cg.CGEventPost(kCGHIDEventTap, up)\n    cg.CFRelease(down)\n    cg.CFRelease(up)\n\nasync def handle(reader, writer):\n    global last_sent\n    req = (await reader.read(4096)).decode(\"utf-8\", \"ignore\")\n    key = next((l.split(\":\", 1)[1].strip() for l in req.splitlines() if l.lower().startswith(\"sec-websocket-key:\")), \"\")\n    if not key:\n        writer.close(); return\n    accept = base64.b64encode(hashlib.sha1((key + \"258EAFA5-E914-47DA-95CA-C5AB0DC85B11\").encode()).digest()).decode()\n    writer.write(f\"HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: {accept}\\r\\n\\r\\n\".encode())\n    await writer.drain()\n    last_sent = None\n    print(\"[astra-gaze] pilot connected — Look+Pinch active (Ctrl+C to stop)\", flush=True)\n    try:\n        while True:\n            hdr = await reader.readexactly(2)\n            length = hdr[1] & 127\n            if length == 126: length = struct.unpack(\"!H\", await reader.readexactly(2))[0]\n            elif length == 127: length = struct.unpack(\"!Q\", await reader.readexactly(8))[0]\n            mask = await reader.readexactly(4)\n            data = bytes(b ^ mask[i % 4] for i, b in enumerate(await reader.readexactly(length)))\n            if (hdr[0] & 0x0f) == 8: break\n            msg = json.loads(data.decode(\"utf-8\", \"ignore\"))\n            kind = msg.get(\"type\")\n            if kind == \"scroll\": scroll_cursor(msg.get(\"dy\", 0))\n            elif kind == \"key\": press_key(msg.get(\"key\", \"\"))\n            elif kind == \"click\" or msg.get(\"click\"): click_cursor(msg[\"x\"], msg[\"y\"])\n            elif \"x\" in msg and \"y\" in msg: move_cursor(msg[\"x\"], msg[\"y\"])\n    except Exception:\n        pass\n    finally:\n        writer.close()\n\nasync def main():\n    srv = await asyncio.start_server(handle, \"127.0.0.1\", 8799)\n    print(\"[astra-gaze] zero-dep macOS CoreGraphics Look+Pinch bridge listening on ws://127.0.0.1:8799\", flush=True)\n    async with srv: await srv.serve_forever()\n\nasyncio.run(main())\n", { headers: { ...cors, "content-type": "text/plain; charset=utf-8" } });
    }

    if (url.pathname === "/llms.txt") {
      return new Response(LLMS_TXT, { headers: { ...cors, "content-type": "text/plain; charset=utf-8" } });
    }

    if (url.pathname === "/api/diagnose" && request.method === "POST") {
      const data = await request.json().catch(() => ({}));
      const cal = data.calibration || {};
      const emp = data.empirical || null;
      const spans = Array.isArray(cal.spans) ? cal.spans : [0, 0];
      const noise = Array.isArray(cal.noise) ? cal.noise : [1, 1];
      const ld = cal.leanDrift || null;
      const deg = emp?.rmseDeg ?? cal.rmseDeg ?? 99;
      let verdict = "GOOD_LOCK", severity = "good", why = "Calibration looks healthy.", nextStep = "Use Space/wink to click targets; S1 online adaptation will refine posture drift.";
      if (!cal.residuals) {
        verdict = "UNCALIBRATED"; severity = "info"; why = "No calibration report supplied."; nextStep = "Run 13-dot calibration first.";
      } else if (cal.weak || spans[1] < 1.2 || spans[1] / Math.max(0.05, noise[1]) < 2.5) {
        verdict = "LOW_VERTICAL_SNR"; severity = "warn"; why = "Vertical iris travel (" + spans[1].toFixed(2) + " px) is too close to noise (" + noise[1].toFixed(2) + " px)."; nextStep = "Move 15 cm closer to camera, brighten face lighting, and recalibrate.";
      } else if (ld?.sufficient && Math.hypot(ld.dxPer10cm || 0, ld.dyPer10cm || 0) > 42) {
        verdict = "CAMERA_MOUNT_MISMATCH"; severity = "warn"; why = "Lean parallax shifts pointer by " + (ld.dyPer10cm || 0).toFixed(0) + " px per 10 cm."; nextStep = "Run Scale ruler and verify Camera mount preset (Top/Below/Left/Right).";
      } else if (deg > 3.5) {
        verdict = "HIGH_HOLDOUT_ERROR"; severity = "warn"; why = "Holdout/empirical error is " + deg.toFixed(2) + " deg."; nextStep = "Enter Fullscreen (F), keep head still on blue dots, and recalibrate.";
      }
      return new Response(JSON.stringify({ ok: true, schema: "astra-gaze.s1.diagnose.v1", verdict, severity, why, nextStep, metrics: { spans, noise, rmseDeg: deg, leanDrift: ld } }, null, 2), { headers: { ...cors, "content-type": "application/json; charset=utf-8" } });
    }

    if (url.pathname === "/mcp" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const id = body.id ?? null;
      if (body.method === "initialize") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", serverInfo: { name: "gaze", version: "0.7.0" }, capabilities: { tools: {} } } }), { headers: { ...cors, "content-type": "application/json" } });
      }
      if (body.method === "tools/list") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { tools: [{ name: "gaze_status", description: "Return astra-gaze live status and 32-seed benchmark gate metrics", inputSchema: { type: "object", properties: {} } }] } }), { headers: { ...cors, "content-type": "application/json" } });
      }
      if (body.method === "tools/call") {
        return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify({ url: "https://gaze.customer0.dev/", spore: "https://spore.customer0.dev/acoyfellow/gaze", version: "0.7.0", benchScope: "domain simulation only; not webcam accuracy", bench: BENCH }, null, 2) }] } }), { headers: { ...cors, "content-type": "application/json" } });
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
