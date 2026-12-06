# Kanal üretim düzeni (günde 1 video, İngilizce)

## Sabitler

- **Dil:** İngilizce. Hız 3,7 kelime/sn (Türkçe için 2,4–2,9).
- **Ses:** Speko → Inworld `Edward` (`voice: "Edward"`, `constraints.allowedProviders.tts: ["inworld"]`). Bütün videolarda aynı ses.
- **Müzik:** `SCORE = 'hicaz'` (Osmanlı konuları) veya `'victorian'` (Londra/Viktorya).
- **Kanca kuralı:** ilk cümlede paradoks; 2. cümle "You see,"; bir gündelik benzetme (tek sert kesme); son cümle kancaya döner.

## Konu seçimi (5 test)

1. İlk cümlede paradoks var mı?
2. Arkasında anlatılabilir bir işleyiş var mı?
3. Gündelik bir benzetmeyle bağlanıyor mu?
4. Görsel olarak zengin mi?
5. Daha önce işlenmemiş mi? (YouTube/TikTok'ta İngilizce adıyla aranır; Great Stink elendi.)

## Günlük adımlar

1. Konuyu `KONULAR.md`'den al, olguları kaynaklardan doğrula (çelişen sayı metne girmez), `stories/<ad>/SCRIPT.md` yaz.
2. `voice/script.txt` (yıllar yazıyla). Speko `audio.synthesize` (Edward) → wav.
3. Speko `audio.transcribe` (`word_timestamps: true`, sentez bağlantısıyla) → `voice/speko_transcript.json`.
4. `python tools/speko_saat.py voice/script.txt voice/speko_transcript.json voice/words_raw.json`
5. `python tools/bosluk_kes.py voice/raw.wav voice/words_raw.json voice/voice.wav <tempo> voice/words.json` (tempo: hedef süreye göre, ~1.05)
6. `python tools/zarf.py voice/voice.wav voice/env.json`
7. `story.js`: hazır paketin (`packs/istanbul.js` …) üzerine sahneler; `node faces.mjs <ad>`, `node render.mjs <ad> --stills=... --scale=0.5`
8. `node render.mjs <ad> --cues && python audio/mix.py ../stories/<ad>` → `node render.mjs <ad> --scale=1 --maxblur=4`

## Paketler

- `engine/src/packs/istanbul.js`: gece Osmanlı mahallesi (cumbalı evler, fener, çeşme, cami silueti, çatılar).
- `engine/src/fire.js`: yangın efekti.
- Great Stink'ten Viktorya setleri: `stories/buyuk-koku/story.js` (Thames, Avam Kamarası, banyo, yatak odası, tünel).

## Durum (6 Aralık 2026)

- **Bitti:** `tulumbaci`. "The Fire Won't Go Out Until the Sultan Arrives", 43 sn, 1080×1920, Edward sesi. Yayın metni: `stories/tulumbaci/YAYIN.md`.
- **Sıradaki:** `kar` (Osmanlı kar ticareti). Metin `stories/kar/voice/script.txt` (164 kelime), kaynaklar `stories/kar/SCRIPT.md`. Seslendirilmedi.
- **Taslak:** `buyuk-koku` (Great Stink). Konu çok işlenmiş olduğu için **elendi**. Viktorya setleri yeniden kullanılabilir.
- **Konu adayları:** Kapadokya güvercinlikleri (dışkı = kira), Carlo Gatti'nin Norveç buzu (Londra), Paris'in 1880 "Büyük Koku"su (Pasteur), İstanbul su terazileri.
- **Bulut render:** Actions → render → story=<klasör>. Video `video-<hikâye>` dalına düşer. Tam çözünürlük ~20 dk.
- **Kanal kimliği (yapılacak):** kanal adı, logo, banner, kanal açıklaması ve ayarları henüz yok. Stil: yumurta kafalı çizgi karakterler, mor (#2a1f3d) dış çizgiler, sıcak/soğuk ışık; konu: tarihteki tuhaf ama gerçek çözümler ve işleyişleri.
