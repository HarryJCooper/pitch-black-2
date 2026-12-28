"""Check long-tunnel level and decay vs distance against the 1D acoustic diffusion model.

    python realism/check-tunnel.py [--out DIR]

Renders the Valeau, Picaut & Hodgson (2006) 39 m x 3 m x 3 m corridor (alpha = 0.06, push = 0)
at several source-listener distances in one realism/ir.cjs call per engine (before and after
side by side, two browsers total), and compares 1 kHz relative level, Early Decay Time (EDT),
and reverberation time (T20) against the analytical 1D diffusion model of Picaut, Simon & Polack
(1999) with Eyring damping (Billon, Picaut & Sakout 2008). Note: this compares engine output
against an analytical model (model vs. model), not against field recordings.
"""
import concurrent.futures
import json
import os
import subprocess
import sys
import tempfile
import numpy as np
import soundfile as sf

H = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(H)
sys.path.insert(0, H)
from measure import band, repeat  # noqa: E402

C = 343.0
AIR_1K_DB_M = 0.0041  # ISO 9613-1 at 1 kHz, 15 C, 60% RH (matches AIR9[4] in world.js)


def diffusion_reference(L, W, H_rm, alpha, xs, dists):
    """Exact 1D acoustic diffusion equation reference (Picaut, Simon & Polack 1999,
    Applied Acoustics 56(4):217-240; Eyring absorption from Billon, Picaut & Sakout 2008,
    Applied Acoustics 69(1):68-74) for a closed long room of size L x W x H_rm."""
    Sc = W * H_rm
    V = L * Sc
    S = 2.0 * (W + H_rm) * L + 2.0 * Sc
    lam = 4.0 * V / S
    D = C * lam / 3.0
    m_air = AIR_1K_DB_M * np.log(10.0) / 10.0
    mu = -C * np.log(1.0 - alpha) / lam + m_air * C
    kappa = np.sqrt(mu / D)
    slope_db_m = 10.0 / np.log(10.0) * kappa
    T_eyring = 6.0 * np.log(10.0) / mu

    sr_t = 2000.0
    dt = 1.0 / sr_t
    tau = np.arange(0.0, 6.0, dt)
    out = {}
    for d in dists:
        xr = xs + d
        t_phys = np.maximum(tau + d / C, lam / C * 0.25)
        K = np.ones_like(t_phys)
        for k in range(1, 80):
            arg = (k * np.pi / L) ** 2 * D * t_phys
            if np.min(arg) > 30.0:
                break
            K += 2.0 * np.cos(k * np.pi * xr / L) * np.cos(k * np.pi * xs / L) * np.exp(-arg)
        w = np.maximum(K, 0.0) / V * np.exp(-mu * t_phys)
        e_dir = np.exp(-m_air * d) / (4.0 * np.pi * C * d * d)
        e_rev = float(np.sum(w) * dt)
        w_tot = w.copy()
        w_tot[0] += e_dir / dt
        sch = np.cumsum(w_tot[::-1])[::-1]
        sdb = 10.0 * np.log10(sch / (sch[0] + 1e-30) + 1e-30)

        def decay(lo, hi):
            a = np.flatnonzero(sdb < lo)
            b = np.flatnonzero(sdb < hi)
            if not len(a) or not len(b) or b[0] <= a[0]:
                return float("nan")
            return float(-60.0 / np.polyfit(tau[a[0]:b[0]], sdb[a[0]:b[0]], 1)[0])

        out[d] = {
            "level_db": float(10.0 * np.log10(e_dir + e_rev + 1e-30)),
            "edt": decay(-0.01, -10.0),
            "t20": decay(-5.0, -25.0),
        }
    d0 = dists[0]
    ref0 = out[d0]["level_db"]
    for d in dists:
        out[d]["rel_db"] = out[d]["level_db"] - ref0
    return out, {"lam": lam, "D": D, "T_eyring": T_eyring, "slope_db_m": slope_db_m}


def measure_ir(wav_path):
    """Measure 1 kHz total level, EDT (0 to -10 dB), T20 (-5 to -25 dB), and repeat."""
    x, sr = sf.read(wav_path)
    x = x if x.ndim == 2 else x[:, None]
    p = (x ** 2).sum(1)
    i0 = int(np.argmax(p > 0.1 * p.max()))
    y = band(x, 1000, sr)
    e = (y ** 2).sum(1)
    q = e[i0:]
    w = int(0.02 * sr)
    m = q[: len(q) // w * w].reshape(-1, w).mean(1)
    noise = np.median(m[-max(5, len(m) // 10) :])
    pk = int(np.argmax(m))
    over = np.flatnonzero(m[pk:] < noise * 4 + 1e-30)
    end = (pk + (over[0] if len(over) else len(m) - pk)) * w
    q_trim = q[: max(end, w * 4)]
    sch = np.cumsum(q_trim[::-1])[::-1]
    sdb = 10.0 * np.log10(sch / (sch[0] + 1e-30) + 1e-30)

    def decay(lo, hi):
        a = np.flatnonzero(sdb < lo)
        b = np.flatnonzero(sdb < hi)
        if not len(a) or not len(b) or b[0] - a[0] < 48:
            return float("nan")
        t = np.arange(a[0], b[0]) / sr
        return float(-60.0 / np.polyfit(t, sdb[a[0]:b[0]], 1)[0])

    rep, _ = repeat(x, sr)
    return {
        "level_db": float(10.0 * np.log10(q.sum() + 1e-30)),
        "edt": decay(-0.01, -10.0),
        "t20": decay(-5.0, -25.0),
        "repeat": float(rep),
    }


def make_before_root(tmp_dir):
    """Create a temporary engine root with the engine as it was before this change."""
    before_root = os.path.join(tmp_dir, "before_root")
    pb3d_dst = os.path.join(before_root, "pb3d")
    os.makedirs(pb3d_dst, exist_ok=True)
    pb3d_src = os.path.join(ROOT, "pb3d")
    for entry in os.listdir(pb3d_src):
        if entry == "world.js":
            continue
        src = os.path.join(pb3d_src, entry)
        os.symlink(src, os.path.join(pb3d_dst, entry))
    import subprocess as sp  # the engine before this change: BEFORE names a commit
    old = sp.run(["git", "-C", ROOT, "show", os.environ.get("BEFORE", "2322d99") + ":pb3d/world.js"], check=True, capture_output=True).stdout
    with open(os.path.join(pb3d_dst, "world.js"), "wb") as f:
        f.write(old)
    return before_root


def render_engine(places_file, root_dir, out_dir):
    """Render all places for one engine in a single realism/ir.cjs call (one browser)."""
    os.makedirs(out_dir, exist_ok=True)
    subprocess.run(
        ["node", os.path.join(H, "ir.cjs"), places_file, out_dir],
        check=True,
        env={**os.environ, "ROOT": root_dir},
        stdout=subprocess.DEVNULL,
    )


def summarise(places, out_dir):
    res = {}
    items = sorted(places.items(), key=lambda kv: kv[1]["distance"])
    for name, cfg in items:
        d = cfg["distance"]
        res[d] = measure_ir(os.path.join(out_dir, name + ".wav"))
    d0 = items[0][1]["distance"]
    l0 = res[d0]["level_db"]
    for d in res:
        res[d]["rel_db"] = res[d]["level_db"] - l0
    return res


def fit_slope(dists, rel_dbs):
    return float(-np.polyfit(dists, rel_dbs, 1)[0])


def main():
    args = sys.argv[1:]
    keep_out = None
    if "--out" in args:
        i = args.index("--out")
        keep_out = args[i + 1]
        del args[i : i + 2]

    places_file = os.path.join(H, "tunnel.json")
    places = json.load(open(places_file))
    dists = sorted(cfg["distance"] for cfg in places.values())
    ref, meta = diffusion_reference(39.0, 3.0, 3.0, 0.06, 1.5, dists)

    with tempfile.TemporaryDirectory(prefix="tunnel_check_") as tmp:
        out_base = keep_out or tmp
        before_dir = os.path.join(out_base, "before")
        after_dir = os.path.join(out_base, "after")
        before_root = make_before_root(tmp)

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
            f_bef = ex.submit(render_engine, places_file, before_root, before_dir)
            f_aft = ex.submit(render_engine, places_file, ROOT, after_dir)
            f_bef.result()
            f_aft.result()

        before = summarise(places, before_dir)
        after = summarise(places, after_dir)

    print("Long tunnel check: Valeau, Picaut & Hodgson (2006) 39 m x 3 m x 3 m corridor, alpha = 0.06 (push = 0, 1 kHz)")
    print("Reference: analytical 1D diffusion model (Picaut, Simon & Polack 1999; Billon, Picaut & Sakout 2008) — model vs. model, not field recordings.")
    print(f"  lam = {meta['lam']:.2f} m, D = {meta['D']:.1f} m^2/s, T_Eyring = {meta['T_eyring']:.2f} s, "
          f"asymptotic attenuation = {meta['slope_db_m']:.3f} dB/m\n")

    hdr = (f"{'dist':>5s} | {'Rel Level (dB)':^24s} | {'EDT (s)':^20s} | {'T20 (s)':^20s} | {'repeat':^13s}\n"
           f"{'(m)':>5s} | {'ref':>7s} {'before':>8s} {'after':>7s} | {'ref':>6s} {'before':>6s} {'after':>6s} | "
           f"{'ref':>6s} {'before':>6s} {'after':>6s} | {'before':>6s} {'after':>6s}")
    print(hdr)
    print("-" * len(hdr.splitlines()[1]))

    for d in dists:
        r, b, a = ref[d], before[d], after[d]
        print(
            f"{d:5.0f} | {r['rel_db']:+7.1f} {b['rel_db']:+8.1f} {a['rel_db']:+7.1f} | "
            f"{r['edt']:6.2f} {b['edt']:6.2f} {a['edt']:6.2f} | "
            f"{r['t20']:6.2f} {b['t20']:6.2f} {a['t20']:6.2f} | "
            f"{b['repeat']:6.2f} {a['repeat']:6.2f}"
        )

    s_ref = fit_slope(dists, [ref[d]["rel_db"] for d in dists])
    s_bef = fit_slope(dists, [before[d]["rel_db"] for d in dists])
    s_aft = fit_slope(dists, [after[d]["rel_db"] for d in dists])
    mae_l_b = float(np.mean([abs(before[d]["rel_db"] - ref[d]["rel_db"]) for d in dists]))
    mae_l_a = float(np.mean([abs(after[d]["rel_db"] - ref[d]["rel_db"]) for d in dists]))
    mae_e_b = float(np.mean([abs(before[d]["edt"] - ref[d]["edt"]) for d in dists]))
    mae_e_a = float(np.mean([abs(after[d]["edt"] - ref[d]["edt"]) for d in dists]))
    mae_t_b = float(np.mean([abs(before[d]["t20"] - ref[d]["t20"]) for d in dists]))
    mae_t_a = float(np.mean([abs(after[d]["t20"] - ref[d]["t20"]) for d in dists]))

    print()
    print(f"Level attenuation slope (dB/m):  ref {s_ref:.3f} | before {s_bef:.3f} | after {s_aft:.3f}")
    print(f"Mean abs error vs model:         level {mae_l_b:.2f} -> {mae_l_a:.2f} dB | "
          f"EDT {mae_e_b:.2f} -> {mae_e_a:.2f} s | T20 {mae_t_b:.2f} -> {mae_t_a:.2f} s")


if __name__ == "__main__":
    main()
