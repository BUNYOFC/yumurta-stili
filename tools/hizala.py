"""hizala.py — word times from the voice WITHOUT Whisper (numpy + ffmpeg only). A fallback for kelime_saat.py where
torch / transformers cannot be installed. Less exact than Whisper, good enough to pin scenes to words.

  python tools/hizala.py voice.wav script.txt words.json

How: the voice is cut into speech and silence by its loudness (10 ms frames). Words are laid along the SPEECH time
only, each taking a share in proportion to its syllables. Then every word that ends a phrase (. , : ; ? !) is snapped
to the nearest real pause, and the words between two snapped points are spread again inside that stretch.
Check the result: the printed table lists each phrase end and the pause it was snapped to.
"""
import sys, json, re, subprocess
import numpy as np

SR = 16000


def load(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def syllables(w):
    w = re.sub(r"[^a-zçğıöşüâîû]", "", w.lower())
    if not w:
        return 1
    n = len(re.findall(r"[aeiouyıöüâîû]+", w))
    if w.endswith("e") and not w.endswith(("le", "ee")) and n > 1:
        n -= 1
    return max(1, n)


def main():
    wav, src, dst = sys.argv[1:4]
    x = load(wav)
    hop = SR // 100
    e = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2) + 1e-12) for i in range(0, len(x) - hop, hop)])
    db = 20 * np.log10(e + 1e-9)
    floor, peak = np.percentile(db, 10), np.percentile(db, 95)
    speech = db > floor + (peak - floor) * .32
    # close tiny holes (< 60 ms) and drop tiny blips (< 40 ms)
    k = np.convolve(speech.astype(float), np.ones(7) / 7, "same") > .25
    speech = speech | k
    idx = np.flatnonzero(speech)
    t0, t1 = idx[0] / 100, (idx[-1] + 1) / 100
    # pauses: runs of silence longer than 120 ms inside the speech
    gaps, i = [], idx[0]
    while i < idx[-1]:
        if not speech[i]:
            j = i
            while j < len(speech) and not speech[j]:
                j += 1
            if j - i >= 12:
                gaps.append((i / 100, j / 100))
            i = j
        else:
            i += 1
    words = open(src, encoding="utf-8").read().split()
    syl = np.array([syllables(w) for w in words], float)
    ends = [i for i, w in enumerate(words) if re.search(r"[.,:;!?]\"?$", w)]
    # speech clock: real time -> seconds of speech so far
    mask = speech[int(t0 * 100):int(t1 * 100)]
    clock = np.concatenate([[0], np.cumsum(mask) / 100])
    total = clock[-1]

    def real(sp):  # seconds of speech -> real time
        j = np.searchsorted(clock, sp)
        return t0 + min(j, len(clock) - 1) / 100

    cum = np.concatenate([[0], np.cumsum(syl)]) / syl.sum() * total
    start = np.array([real(c) for c in cum[:-1]])
    end = np.array([real(c) for c in cum[1:]])
    # Snap phrase ends to pauses with a monotonic alignment (dynamic programming): each phrase end takes at most one
    # pause, in order; leaving an end unsnapped or a pause unused (a breath) costs a little.
    E = [wi for wi in ends if wi != len(words) - 1]
    e = [end[wi] for wi in E]
    gm = [(g[0] + g[1]) / 2 for g in gaps]
    SKIP_E, SKIP_G = .7, .12
    nE, nG = len(E), len(gaps)
    D = np.full((nE + 1, nG + 1), np.inf); D[0, :] = np.arange(nG + 1) * SKIP_G; D[:, 0] = np.arange(nE + 1) * SKIP_E
    back = {}
    for i in range(1, nE + 1):
        for j in range(1, nG + 1):
            opts = [(D[i - 1, j - 1] + abs(e[i - 1] - gm[j - 1]), "m"), (D[i - 1, j] + SKIP_E, "e"), (D[i, j - 1] + SKIP_G, "g")]
            D[i, j], back[i, j] = min(opts)
    i, j, match = nE, nG, {}
    while i > 0 and j > 0:
        m = back[i, j]
        if m == "m": match[E[i - 1]] = gaps[j - 1]; i -= 1; j -= 1
        elif m == "e": i -= 1
        else: j -= 1
    log = []
    for wi in E:
        log.append(f"  {words[wi]:<16} est {end[wi]:6.2f}  " + (f"-> pause {match[wi][0]:6.2f}-{match[wi][1]:6.2f}" if wi in match else "(no pause)"))
    anchors = {-1: (None, t0), **{wi: g for wi, g in match.items()}, len(words) - 1: (t1, None)}
    keys = sorted(anchors)
    out = [None] * len(words)

    def sp(tr):  # real time -> speech clock
        return clock[min(max(int(round((tr - t0) * 100)), 0), len(clock) - 1)]
    for a, b in zip(keys, keys[1:]):
        c0, c1 = sp(anchors[a][1]), sp(anchors[b][0])      # words are spread along the SPEECH inside the stretch
        seg = list(range(a + 1, b + 1))
        cs = np.concatenate([[0], np.cumsum(syl[seg])]) / syl[seg].sum() * (c1 - c0) + c0
        for k2, wi in enumerate(seg):
            st, en = real(cs[k2] + 1e-6), real(cs[k2 + 1])
            out[wi] = {"word": words[wi], "start": round(st, 3), "end": round(max(en, st + .05), 3)}
    json.dump({"words": out, "aligned": "hizala.py (energy)"}, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(words)} words, speech {t0:.2f}-{t1:.2f} s, {len(gaps)} pauses, {len(words) / (t1 - t0):.2f} words/s")
    print("\n".join(log))


if __name__ == "__main__":
    main()
