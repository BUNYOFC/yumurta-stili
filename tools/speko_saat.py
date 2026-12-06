"""speko_saat.py — turn a Speko audio.transcribe result (word_timestamps=true) into words.json in the SCRIPT's spelling.

  python tools/speko_saat.py script.txt speko_transcript.json words.json

speko_transcript.json: {"words": [[text, start_ms, end_ms], ...]} (or Speko's own {"words": [{"text", "start_ms", "end_ms"}]}).
The transcriber can mishear a word ("earned" -> "are in"), so the script and the transcript are aligned with a
sequence match on normalised words; script words with no exact partner take the time span of the transcript words
between their matched neighbours (split by length). The output keeps the script's spelling and punctuation, which is
what the story's W('word') lookups and the captions use.
"""
import sys, json, re, difflib

norm = lambda s: re.sub(r"[^\w]", "", s.lower())

script = open(sys.argv[1], encoding="utf-8").read().split()
raw = json.load(open(sys.argv[2], encoding="utf-8"))["words"]
tr = [(w["text"], w["start_ms"], w["end_ms"]) if isinstance(w, dict) else tuple(w) for w in raw]
a, b = [norm(w) for w in script], [norm(t[0]) for t in tr]
out = [None] * len(script)
sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == "equal":
        for k in range(i2 - i1):
            out[i1 + k] = (tr[j1 + k][1], tr[j1 + k][2])
    elif i2 > i1:                                   # replace / delete: spread the script words over the transcript span
        if j2 > j1:
            s0, s1 = tr[j1][1], tr[j2 - 1][2]
        else:                                       # nothing heard: squeeze between neighbours
            s0 = tr[j1 - 1][2] if j1 > 0 else 0
            s1 = tr[j1][1] if j1 < len(tr) else s0 + 300 * (i2 - i1)
        L = [max(1, len(a[i])) for i in range(i1, i2)]
        t = s0
        for k, i in enumerate(range(i1, i2)):
            d = (s1 - s0) * L[k] / sum(L)
            out[i] = (round(t), round(t + d)); t += d
        print("  fixed:", " ".join(script[i1:i2]), "<-", " ".join(x[0] for x in tr[j1:j2]) or "(nothing)")
words = [{"word": w, "start": round(s / 1000, 3), "end": round(max(e, s + 40) / 1000, 3)} for w, (s, e) in zip(script, out)]
json.dump({"words": words, "aligned": "speko transcript + script"}, open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(words)} words, {words[-1]['end']:.2f} s")
