"""Check outdoor places (courtyard, street canyon, wood, open ground) before vs after.
    python realism/check-outdoors.py [ENGINE_ROOT]
Renders all places in realism/outdoors.json through realism/ir.cjs using one browser per
engine (the one before this change and pb3d/world.js after, side by side) and compares decay
and level against the published measurements."""
import concurrent.futures
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time

import numpy as np
import soundfile as sf

H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
from measure import B, T as schroeder_T, band, look, repeat


def head_curve(wav_path):
    """Direct-sound head response in dB per octave relative to 125-500 Hz mean (same as score.py)."""
    x, sr = sf.read(wav_path)
    p = np.zeros(sr)
    p[sr // 2] = 1.0
    o = []
    for f in B:
        e_sig = (band(np.pad(x[: sr // 2], ((sr // 4, 0), (0, 0))), f, sr) ** 2).sum()
        e_ref = (band(p, f, sr) ** 2).sum()
        o.append(10 * np.log10(e_sig / e_ref + 1e-30))
    ref = float(np.mean(o[1:4]))
    return [v - ref for v in o]


def make_before_root(root, tmpdir):
    """Build a temporary ROOT with the engine as it was before this change."""
    broot = os.path.join(tmpdir, "before_root")
    bpb = os.path.join(broot, "pb3d")
    os.makedirs(bpb, exist_ok=True)
    src_pb = os.path.join(root, "pb3d")
    for entry in os.listdir(src_pb):
        if entry == "world.js":
            continue
        os.symlink(os.path.join(src_pb, entry), os.path.join(bpb, entry))
    import subprocess as sp  # the engine before this change: BEFORE names a commit
    old = sp.run(["git", "-C", root, "show", os.environ.get("BEFORE", "7e3e454") + ":pb3d/world.js"], check=True, capture_output=True).stdout
    with open(os.path.join(bpb, "world.js"), "wb") as f:
        f.write(old)
    return broot


def render_batch(node, ir_cjs, root, outdir, places, with_straight):
    """Render all places (and optionally free-field straight references) in one ir.cjs call."""
    job = dict(places)
    if with_straight:
        for name, place in places.items():
            job[name + "__straight"] = {**place, "part": "straight", "secs": 1}
    cfg = os.path.join(outdir, "places.json")
    with open(cfg, "w") as fp:
        json.dump(job, fp)
    env = {**os.environ, "ROOT": root}
    subprocess.run(
        [node, ir_cjs, cfg, outdir],
        check=True,
        env=env,
        stdout=subprocess.DEVNULL,
    )


def analyze(all_wav, straight_wav, place):
    """Extract decay (T20, wet T30) and level (DRR, C50, C80, G, excess SPL) metrics."""
    x, sr = sf.read(all_wav)
    s, sr_s = sf.read(straight_wav)
    assert sr == sr_s
    head = head_curve(straight_wav)
    m = look(x, sr, head)

    # Isolate wet (ground reflection + late tail) by subtracting direct straight impulse
    wet = x.copy()
    k = min(len(wet), len(s))
    wet[:k] -= s[:k]

    p = (x ** 2).sum(1)
    i0 = int(np.argmax(p > 0.1 * p.max()))

    y1k = band(x, 1000, sr)
    e1k = (y1k ** 2).sum(1)
    y1k_s = band(s, 1000, sr)
    e1k_s = (y1k_s ** 2).sum(1)
    y1k_w = band(wet, 1000, sr)
    e1k_w = (y1k_w ** 2).sum(1)

    t20_wet = [schroeder_T((band(wet, f, sr) ** 2).sum(1)[i0:], sr, -5, -25) for f in B]
    t30_wet_1k = schroeder_T(e1k_w[i0:], sr, -5, -35)

    # Clarity C80 at 1 kHz (with head compensation on direct window)
    w_dir = int(max(0.0025, 1.5 / 1000.0) * sr)
    d_raw = e1k[max(0, i0 - w_dir) : i0 + w_dir].sum()
    hk = 10 ** (-head[4] / 10)
    e80 = e1k[max(0, i0 - w_dir) : i0 + int(0.08 * sr)].sum() + d_raw * (hk - 1)
    l80 = e1k[i0 + int(0.08 * sr) :].sum()
    c80_1k = float(10 * np.log10(e80 / (l80 + 1e-30)))

    # Excess SPL over free field at distance d, and ISO 3382 Strength G (relative to 10 m free field)
    fr, er = place["from"], place["ear"]
    dist = math.hypot(fr["x"] - er["x"], fr["z"] - er["z"])
    e_ff_d = float(e1k_s.sum())
    e_tot = float(e1k.sum())
    dspl = float(10 * np.log10(e_tot / (e_ff_d + 1e-30)))
    g_1k = float(10 * np.log10(e_tot / (e_ff_d * (dist / 10.0) ** 2 + 1e-30)))
    rep, _ = repeat(x, sr)

    return {
        "T": m["T"],
        "T20_wet": t20_wet,
        "T30_1k": float(t30_wet_1k),
        "drr": m["drr"],
        "C50": m["C50"],
        "C80": c80_1k,
        "G": g_1k,
        "dSPL": dspl,
        "repeat": rep,
        "dist": dist,
    }


def fmt(v, n=2, sign=False):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return "   nan"
    return f"{v:+6.{n}f}" if sign else f"{v:6.{n}f}"


def main():
    t_start = time.time()
    root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.dirname(H)
    places = json.load(open(os.path.join(H, "outdoors.json")))
    ir_cjs = os.path.join(H, "ir.cjs")
    node = shutil.which("node") or "node"

    with tempfile.TemporaryDirectory(prefix="outdoors_") as tmp:
        before_root = make_before_root(root, tmp)
        before_dir = os.path.join(tmp, "before")
        after_dir = os.path.join(tmp, "after")
        os.makedirs(before_dir)
        os.makedirs(after_dir)

        # Render all places in one ir.cjs call per engine (before and after side by side)
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futs = [
                pool.submit(render_batch, node, ir_cjs, before_root, before_dir, places, False),
                pool.submit(render_batch, node, ir_cjs, root, after_dir, places, True),
            ]
            for fut in futs:
                fut.result()

        print(f"\nOutdoor acoustic check (rendered in {time.time() - t_start:.1f} s, 1 browser per engine)\n")
        hdr = (
            f"{'place':18s} {'ver':6s} {'T20_1k':>6s} {'T30_1k':>6s} "
            f"{'DRR1k':>6s} {'DRR125':>7s} {'C50':>6s} {'C80':>6s} "
            f"{'G_1k':>6s} {'dSPL':>6s} {'rep':>5s}"
        )
        print(hdr)
        print("-" * len(hdr))

        for name, place in places.items():
            st_wav = os.path.join(after_dir, f"{name}__straight.wav")
            bef = analyze(os.path.join(before_dir, f"{name}.wav"), st_wav, place)
            aft = analyze(os.path.join(after_dir, f"{name}.wav"), st_wav, place)
            for tag, res in [("before", bef), ("after", aft)]:
                print(
                    f"{name if tag == 'before' else '':18s} {tag:6s} "
                    f"{fmt(res['T20_wet'][4])} {fmt(res['T30_1k'])} "
                    f"{fmt(res['drr'][4], 1)} {fmt(res['drr'][1], 1):>7s} "
                    f"{fmt(res['C50'], 1)} {fmt(res['C80'], 1)} "
                    f"{fmt(res['G'], 1)} {fmt(res['dSPL'], 1, True)} {res['repeat']:5.2f}"
                )

            ref = place["ref"]
            print(f"  published: {place['source']}")
            if place.get("url"):
                print(f"  link:      {place['url']}")
            print(f"  target:    {ref['note']}")
            if "T_oct" in ref:
                bands = " ".join(f"{f:>5d}" for f in B[:8])
                pub = " ".join(f"{v:5.2f}" for v in ref["T_oct"])
                got_b = " ".join(f"{v:5.2f}" if not math.isnan(v) else "  nan" for v in bef["T20_wet"][:8])
                got_a = " ".join(f"{v:5.2f}" if not math.isnan(v) else "  nan" for v in aft["T20_wet"][:8])
                print(f"  octaves Hz: {bands}")
                print(f"  pub T30:    {pub}")
                print(f"  before T20: {got_b}")
                print(f"  after  T20: {got_a}")
            print()


if __name__ == "__main__":
    main()
