# astra-gaze

Zero-hardware webcam eye pointer with 3D metric IPD depth, head-height compensation, I-VT saccade bypass, One-Euro angular filtering, fixation lock, unilateral wink click, and 1-px clutch fine-aim.

- Live app: https://gaze.customer0.dev/
- Canonical Spore: https://spore.customer0.dev/acoyfellow/astra-gaze
- Status: https://gaze.customer0.dev/status.json
- Agent index: https://gaze.customer0.dev/llms.txt
- MCP endpoint: https://gaze.customer0.dev/mcp

## Proof gate

```bash
bash proof/gate.sh
```

Verifies `src/domain/` purity (zero `node:` imports) and runs the 32-seed independent forward simulator under dynamic head pose (`±15°` yaw, `±10°` pitch, `±8°` roll, `±60 mm` depth):
- `maxSeedDegRmse < 0.5°` (`0.16°`)
- `maxSeedPxRmse < 15 px` (`6.38 px`)
- `maxSeedP95JitterPx < 3.0 px` (`2.75 px`)
- `saccadeStepPass`: `150/150`
- `blinkFalseClicks`: `0 / 1,000`
- `computeP99Ms < 1.0 ms` (`0.0046 ms`)
