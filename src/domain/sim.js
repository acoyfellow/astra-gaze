// Independent forward physical eye simulator (does NOT import projection.js estimator). Pure ESM.
import { DEG, sub, add, normalize, mat3Vec, mat3Mul, mat3T, rotX, rotY, eulerZYX, makeRng, randNormal } from "./math.js";

const LEFT_EYE_HEAD_MM = [-32, 0, -10];
const RIGHT_EYE_HEAD_MM = [32, 0, -10];

// Independent screen point (mm) from panel pixels
function targetToWorldMm(px, py, display) {
  const mx = (px / display.widthPx) * display.widthMm;
  const my = (py / display.heightPx) * display.heightMm;
  return [
    display.originMm[0] + display.u[0] * mx + display.v[0] * my,
    display.originMm[1] + display.u[1] * mx + display.v[1] * my,
    display.originMm[2] + display.u[2] * mx + display.v[2] * my
  ];
}

// Generate one noisy observation of a user fixating (targetPx, targetPy) with true kappa & pose
export function simulateSample({
  rng, display, targetPx, targetPy,
  trueKappaLeft, trueKappaRight,
  poseTrue,
  rayNoiseDeg = 0.10,
  poseRotNoiseDeg = 0.06,
  poseTransNoiseMm = 0.5,
  missingRate = 0.02
}) {
  if (rng() < missingRate) return null;

  const targetW = targetToWorldMm(targetPx, targetPy, display);
  const Rtrue = eulerZYX(poseTrue.yawDeg, poseTrue.pitchDeg, poseTrue.rollDeg);
  const RtTrue = mat3T(Rtrue);

  const makeEye = (centerHead, kappa) => {
    const eyeW = add(mat3Vec(Rtrue, centerHead), poseTrue.t);
    const trueDirWorld = normalize(sub(targetW, eyeW));
    const trueDirHead = normalize(mat3Vec(RtTrue, trueDirWorld));
    // Inverse kappa rotation: optical axis = Rx(-kp) * Ry(-ky) * trueDirHead
    const invK = mat3Mul(rotX(-kappa.pitchDeg * DEG), rotY(-kappa.yawDeg * DEG));
    const optAxis = mat3Vec(invK, trueDirHead);
    // Add angular ray observation noise
    const nx = randNormal(rng) * rayNoiseDeg * DEG;
    const ny = randNormal(rng) * rayNoiseDeg * DEG;
    const noisyAxis = normalize(mat3Vec(mat3Mul(rotY(nx), rotX(ny)), optAxis));
    return { centerMm: centerHead, axis: noisyAxis, confidence: 0.95 };
  };

  // Observed noisy head pose (estimator NEVER receives true pose)
  const obsYaw = poseTrue.yawDeg + randNormal(rng) * poseRotNoiseDeg;
  const obsPitch = poseTrue.pitchDeg + randNormal(rng) * poseRotNoiseDeg;
  const obsRoll = poseTrue.rollDeg + randNormal(rng) * poseRotNoiseDeg;
  const Robs = eulerZYX(obsYaw, obsPitch, obsRoll);
  const tobs = [
    poseTrue.t[0] + randNormal(rng) * poseTransNoiseMm,
    poseTrue.t[1] + randNormal(rng) * poseTransNoiseMm,
    poseTrue.t[2] + randNormal(rng) * poseTransNoiseMm
  ];

  return {
    targetPx, targetPy,
    R: Robs, t: tobs,
    yawDeg: obsYaw, pitchDeg: obsPitch, rollDeg: obsRoll,
    left: makeEye(LEFT_EYE_HEAD_MM, trueKappaLeft),
    right: makeEye(RIGHT_EYE_HEAD_MM, trueKappaRight),
    _trueEyeMidMm: add(mat3Vec(Rtrue, [0, 0, -10]), poseTrue.t)
  };
}

export function createSeededSubject(seed) {
  const rng = makeRng(seed * 7919 + 17);
  return {
    rng,
    trueKappaLeft: { yawDeg: (rng() * 10 - 5), pitchDeg: (rng() * 6 - 3) },
    trueKappaRight: { yawDeg: (rng() * 10 - 5), pitchDeg: (rng() * 6 - 3) }
  };
}
