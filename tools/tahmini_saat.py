"""tahmini_saat.py — estimated word times from the script alone (no audio), so a story can be built and checked
before the voice exists. Replace the result with kelime_saat.py (or hizala.py) once the voice is recorded.

  python tools/tahmini_saat.py script.txt words.json [words_per_second]

Each word gets a share of the time in proportion to its syllables (vowel groups), plus pauses after punctuation
(sentence end .22 s, comma / colon .14 s, the same caps bosluk_kes.py applies). Default pace: 3.7 words/s (English).
"""
import sys, json, re


def syllables(w):
    w = re.sub(r"[^a-zçğıöşüâîû]", "", w.lower())
    if not w:
        return 1
    n = len(re.findall(r"[aeiouyıöüâîû]+", w))
    if w.endswith("e") and not w.endswith(("le", "ee")) and n > 1:
        n -= 1
    return max(1, n)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    wps = float(sys.argv[3]) if len(sys.argv) > 3 else 3.7
    words = open(src, encoding="utf-8").read().split()
    pause = [(.22 if re.search(r"[.!?]\"?$", w) else .14 if re.search(r"[,:;]\"?$", w) else 0.0) for w in words]
    speech = len(words) / wps - sum(pause)
    syl = [syllables(w) for w in words]
    per = speech / sum(syl)
    t, out = 0.0, []
    for w, s, p in zip(words, syl, pause):
        d = s * per
        out.append({"word": w, "start": round(t, 3), "end": round(t + d, 3)})
        t += d + p
    json.dump({"words": out, "estimated": True}, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(words)} words, {out[-1]['end']:.2f} s (estimated, {wps} words/s)")


if __name__ == "__main__":
    main()
