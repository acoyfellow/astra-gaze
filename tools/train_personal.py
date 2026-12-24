#!/usr/bin/env python3
"""Train & publish a personal Matérn-3/2 eye-crop gaze model from /scope JSONL datasets.

Usage:
  python3 tools/train_personal.py --device desktop --dir ~/gaze-trainer/datasets --publish
  python3 tools/train_personal.py --device mobile  --dir ~/gaze-trainer/datasets --publish
"""
import argparse, base64, io, json, math, os, subprocess
import numpy as np
from PIL import Image


def decode_patch(url, size=(24, 14), box=(24, 10, 104, 54)):
    b64 = url.split(",", 1)[1]
    img = Image.open(io.BytesIO(base64.b64decode(b64))).convert("L").crop(box).resize(size, Image.Resampling.BILINEAR)
    a = np.asarray(img, dtype=np.float64) / 255.0
    return (a - a.mean()) / (a.std() + 1e-6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--device", choices=["desktop", "mobile"], required=True)
    ap.add_argument("--dir", default=os.path.expanduser("~/gaze-trainer/datasets"))
    ap.add_argument("--out", default=None)
    ap.add_argument("--publish", action="store_true")
    ap.add_argument("--endpoint", default="https://gaze.customer0.dev/api/scope/model")
    args = ap.parse_args()

    want_landscape = args.device == "desktop"
    seen_t, rows = set(), []
    for fn in sorted(os.listdir(args.dir)):
        if not fn.endswith(".jsonl"):
            continue
        with open(os.path.join(args.dir, fn), encoding="utf-8") as f:
            for ln in f:
                ln = ln.strip()
                if not ln:
                    continue
                o = json.loads(ln)
                is_land = o.get("vw", 0) > o.get("vh", 0)
                if is_land == want_landscape and o.get("t") not in seen_t and "leftCropPng" in o:
                    seen_t.add(o["t"])
                    rows.append(o)

    N = len(rows)
    if N < 15:
        raise SystemExit(f"Need at least 15 {args.device} samples, found {N}")

    vw = float(rows[-1]["vw"])
    vh = float(rows[-1]["vh"])
    Y = np.array([[r["sx"] * (vw / r["vw"]), r["sy"] * (vh / r["vh"])] for r in rows], dtype=np.float64)
    print(f"[{args.device}] Merged N={N} samples ({int(vw)}x{int(vh)})")

    G10 = np.array([[
        r["left"]["mp"]["x"], r["left"]["mp"]["y"],
        r["right"]["mp"]["x"], r["right"]["mp"]["y"],
        r["left"]["box"][0], r["left"]["box"][1], r["left"]["box"][2],
        r["right"]["box"][0], r["right"]["box"][1], r["right"]["box"][2],
    ] for r in rows], dtype=np.float64)

    lx, ly, rx, ry, bx1, by1, bw1, bx2, by2, bw2 = [G10[:, i] for i in range(10)]
    mx_g, my_g = 0.5 * (lx + rx), 0.5 * (ly + ry)
    hx, hy = 0.5 * (bx1 + bx2), 0.5 * (by1 + by2)
    hs = 0.5 * (bw1 + bw2)
    roll = (by2 - by1) / (bx2 - bx1 + 1e-6)
    G_rich = np.column_stack([
        lx, ly, rx, ry, mx_g, my_g, hx, hy, hs, roll,
        mx_g * mx_g, my_g * my_g, mx_g * my_g, mx_g * hs, my_g * hs, mx_g * hx, my_g * hy,
    ])
    P_iris = np.hstack([
        np.stack([decode_patch(r["leftCropPng"]) for r in rows]).reshape(N, -1),
        np.stack([decode_patch(r["rightCropPng"]) for r in rows]).reshape(N, -1),
    ])

    def ridge_loocv(X, lam):
        errs = []
        for i in range(N):
            m = np.arange(N) != i
            mu, sd = X[m].mean(0, keepdims=True), X[m].std(0, keepdims=True) + 1e-6
            S = np.hstack([(X[m] - mu) / sd, np.ones((N - 1, 1))])
            Ste = np.hstack([(X[i:i + 1] - mu) / sd, np.ones((1, 1))])
            reg = lam * np.eye(S.shape[1])
            reg[-1, -1] = 0
            w = np.linalg.solve(S.T @ S + reg, S.T @ Y[m])
            p = (Ste @ w)[0]
            errs.append(math.hypot(p[0] - Y[i, 0], p[1] - Y[i, 1]))
        e = np.array(errs)
        return float(e.mean()), float(np.median(e)), float(np.percentile(e, 90))

    mp_best = min((ridge_loocv(G10, l) for l in [0.05, 0.2, 1.0, 3.0]), key=lambda x: x[0])
    print(f"1. MediaPipe + Box (10d Ridge) | mean={mp_best[0]:5.1f}px  med={mp_best[1]:5.1f}px  p90={mp_best[2]:5.1f}px")

    Gn = (G_rich - G_rich.mean(0)) / (G_rich.std(0) + 1e-6)
    Pn = (P_iris - P_iris.mean(0)) / (P_iris.std(0) + 1e-6)

    best = None
    for kind, g_grid in [("matern32", [0.005, 0.01, 0.02, 0.04, 0.06]), ("rbf", [0.00015, 0.0003, 0.0006, 0.001])]:
        for pw in [0.15, 0.22, 0.30, 0.42]:
            X = np.hstack([Gn, pw * Pn])
            sq = np.sum(X ** 2, axis=1, keepdims=True)
            D2 = np.maximum(0.0, sq + sq.T - 2.0 * (X @ X.T))
            D = np.sqrt(D2) if kind == "matern32" else None
            for g in g_grid:
                if kind == "matern32":
                    s = math.sqrt(3.0) * g * D
                    K0 = (1.0 + s) * np.exp(-s)
                else:
                    K0 = np.exp(-g * D2)
                for lam in [0.0003, 0.001, 0.003, 0.01]:
                    Kinv = np.linalg.inv(K0 + lam * np.eye(N))
                    alpha = Kinv @ Y
                    res = alpha / np.diag(Kinv)[:, None]
                    e = np.hypot(res[:, 0], res[:, 1])
                    cand = (float(e.mean()), float(np.median(e)), kind, pw, g, lam)
                    if best is None or cand[0] < best[0]:
                        best = cand

    _, _, kind, pw, gamma, lam = best
    errs, exs, eys = [], [], []
    for i in range(N):
        m = np.arange(N) != i
        mug, sdg = G_rich[m].mean(0, keepdims=True), G_rich[m].std(0, keepdims=True) + 1e-6
        mup, sdp = P_iris[m].mean(0, keepdims=True), P_iris[m].std(0, keepdims=True) + 1e-6
        Xtr = np.hstack([(G_rich[m] - mug) / sdg, pw * (P_iris[m] - mup) / sdp])
        Xte = np.hstack([(G_rich[i:i + 1] - mug) / sdg, pw * (P_iris[i:i + 1] - mup) / sdp])
        sq = np.sum(Xtr ** 2, axis=1, keepdims=True)
        D2 = np.maximum(0.0, sq + sq.T - 2 * (Xtr @ Xtr.T))
        if kind == "matern32":
            s = math.sqrt(3.0) * gamma * np.sqrt(D2)
            K = (1.0 + s) * np.exp(-s) + lam * np.eye(N - 1)
            ste = math.sqrt(3.0) * gamma * np.sqrt(np.sum((Xtr - Xte) ** 2, axis=1))
            kte = (1.0 + ste) * np.exp(-ste)
        else:
            K = np.exp(-gamma * D2) + lam * np.eye(N - 1)
            kte = np.exp(-gamma * np.sum((Xtr - Xte) ** 2, axis=1))
        alpha = np.linalg.solve(K, Y[m])
        p = kte @ alpha
        dx, dy = p[0] - Y[i, 0], p[1] - Y[i, 1]
        exs.append(abs(dx)); eys.append(abs(dy)); errs.append(math.hypot(dx, dy))
    errs = np.array(errs)
    print(f"2. {kind:8s} (G_rich + P_iris)  | mean={errs.mean():5.1f}px  med={np.median(errs):5.1f}px  p90={np.percentile(errs, 90):5.1f}px  (X={np.mean(exs):4.1f}, Y={np.mean(eys):4.1f}, pw={pw}, g={gamma}, lam={lam})")

    thresh = max(140.0 if args.device == "mobile" else 240.0, 3.6 * float(np.median(errs)))
    keep = errs < thresh
    G_k, P_k, Y_k = G_rich[keep], P_iris[keep], Y[keep]
    mug, sdg = G_k.mean(0), G_k.std(0) + 1e-6
    mup, sdp = P_k.mean(0), P_k.std(0) + 1e-6
    X_k = np.hstack([(G_k - mug) / sdg, pw * (P_k - mup) / sdp])
    sq = np.sum(X_k ** 2, axis=1, keepdims=True)
    D2 = np.maximum(0.0, sq + sq.T - 2 * (X_k @ X_k.T))
    if kind == "matern32":
        s = math.sqrt(3.0) * gamma * np.sqrt(D2)
        K = (1.0 + s) * np.exp(-s) + lam * np.eye(len(Y_k))
    else:
        K = np.exp(-gamma * D2) + lam * np.eye(len(Y_k))
    alpha = np.linalg.solve(K, Y_k)

    model = {
        "schema": "gaze.personal.eye-crop-rbf.v1",
        "kernel": kind,
        "samples": int(N),
        "supportVectors": int(len(Y_k)),
        "vw": vw, "vh": vh,
        "pw": pw, "gamma": gamma, "lam": lam,
        "loocv": {
            "mpMeanPx": round(mp_best[0], 1), "mpMedPx": round(mp_best[1], 1),
            "rbfMeanPx": round(float(errs.mean()), 1),
            "rbfMedPx": round(float(np.median(errs)), 1),
            "rbfP90Px": round(float(np.percentile(errs, 90)), 1),
        },
        "mug": [round(float(v), 4) for v in mug],
        "sdg": [round(float(v), 4) for v in sdg],
        "mup": [round(float(v), 4) for v in mup],
        "sdp": [round(float(v), 4) for v in sdp],
        "ax": [round(float(v), 3) for v in alpha[:, 0]],
        "ay": [round(float(v), 3) for v in alpha[:, 1]],
        "sv": [[round(float(v), 3) for v in row] for row in X_k],
    }

    out = args.out or os.path.expanduser(f"~/gaze-trainer/personal_gaze_{args.device}.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w") as f:
        json.dump(model, f, separators=(",", ":"))
    print(f"Kept {len(Y_k)}/{N} clean SVs -> {out} ({os.path.getsize(out):,} bytes)")

    if args.publish:
        url = f"{args.endpoint}?device={args.device}"
        res = subprocess.check_output(
            ["curl", "-fsS", "-X", "POST", "-H", "content-type: application/json", "--data-binary", f"@{out}", url],
            text=True,
        )
        print("Published:", res)


if __name__ == "__main__":
    main()
