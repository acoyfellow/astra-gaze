// Midas-Touch-safe intent detector (unilateral wink, dwell, clutch+hotkey). Pure ESM.
// Ordinary bilateral blinks NEVER trigger clicks.

export class IntentDetector {
  constructor(opts = {}) {
    this.winkMinSec = opts.winkMinSec ?? 0.18;
    this.winkMaxSec = opts.winkMaxSec ?? 0.45;
    this.refractorySec = opts.refractorySec ?? 0.50;
    this.blinkClosedThresh = opts.blinkClosedThresh ?? 0.65;
    this.eyeOpenThresh = opts.eyeOpenThresh ?? 0.30;
    this.winkStart = null;
    this.winkEye = null;
    this.lastClickT = -10;
    this.preClosurePx = null;
  }

  reset() {
    this.winkStart = null;
    this.winkEye = null;
    this.preClosurePx = null;
  }

  // Feed per-frame { tSec, leftBlink, rightBlink, faceValid, pointerPx }
  // Returns { clicked: boolean, type?: 'left_wink'|'right_wink', px?: [number,number] }
  update({ tSec, leftBlink, rightBlink, faceValid, pointerPx }) {
    if (!faceValid) {
      this.reset();
      return { clicked: false };
    }
    const leftClosed = leftBlink >= this.blinkClosedThresh;
    const rightClosed = rightBlink >= this.blinkClosedThresh;
    const leftOpen = leftBlink <= this.eyeOpenThresh;
    const rightOpen = rightBlink <= this.eyeOpenThresh;

    // Ordinary bilateral blink -> NEVER click, cancel any pending wink
    if (leftClosed && rightClosed) {
      this.winkStart = null;
      this.winkEye = null;
      return { clicked: false };
    }

    // Unilateral left wink (left closed, right open)
    if (leftClosed && rightOpen) {
      if (this.winkEye !== "left") {
        this.winkEye = "left";
        this.winkStart = tSec;
        this.preClosurePx = pointerPx ? [...pointerPx] : null;
      }
      return { clicked: false };
    }
    // Unilateral right wink (right closed, left open)
    if (rightClosed && leftOpen) {
      if (this.winkEye !== "right") {
        this.winkEye = "right";
        this.winkStart = tSec;
        this.preClosurePx = pointerPx ? [...pointerPx] : null;
      }
      return { clicked: false };
    }

    // Both open again: check if a deliberate unilateral wink just completed
    if (leftOpen && rightOpen && this.winkEye && this.winkStart !== null) {
      const dur = tSec - this.winkStart;
      const eye = this.winkEye;
      const px = this.preClosurePx || pointerPx;
      this.winkStart = null;
      this.winkEye = null;
      if (dur >= this.winkMinSec && dur <= this.winkMaxSec && tSec - this.lastClickT >= this.refractorySec) {
        this.lastClickT = tSec;
        return { clicked: true, type: eye === "left" ? "left_wink" : "right_wink", px };
      }
    }
    return { clicked: false };
  }
}
