"""parcala.py — split a story into N frame-exact parts for parallel rendering (used by .github/workflows/render.yml).

  python tools/parcala.py stories/<story>/audio/cues.json 6   ->  [{"i": 0, "from": 0.0, "to": 7.1}, ...]

Part boundaries fall on whole frames (render.mjs renders frames from + k/FPS, k < round((to-from)*FPS)),
so the joined parts have every frame exactly once.
"""
import sys, json, math

cues = json.load(open(sys.argv[1]))
n, fps = int(sys.argv[2]), 30
frames = round(cues["DUR"] * fps)
cuts = [round(frames * k / n) for k in range(n + 1)]
print(json.dumps([{"i": k, "from": round(cuts[k] / fps, 6), "to": round(cuts[k + 1] / fps, 6)} for k in range(n)]))
