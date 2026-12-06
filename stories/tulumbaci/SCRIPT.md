# The Fire Won't Go Out Until the Sultan Arrives (tulumbacılar)

## Olgular ve kaynaklar

| İddia | Kaynak | Metindeki karar |
|---|---|---|
| "Padişah gelmez, yangın sönmez" deyimi; bazı tulumbacılar bahşiş için yangını kasıtlı büyütüp padişahı beklerdi | [TİBDER: İtfaiye Tarihi](https://www.tibder.org.tr/tr/itfaiye-tarihi.html) | Kanca ve "some crews let the fire spread" ("some" ile, herkese genellenmedi) |
| Mahalle tulumbacıları maaş almaz, yangın yerinin sahibinden bahşiş alırdı | [İzmir İtfaiyesi tarihçe](https://itfaiye.izmir.bel.tr/tr/tarihce/2/9), [Osman Koçanaoğulları](http://okocana.blogspot.com/2019/09/izmir-tulumbaclar.html), [Nihat Başbuğ](https://yesilpinargazetesi.com/tulumbacilar-makale,153.html) | "earned no salary. They lived on tips." (1720–1826 ocağı maaşlıydı; metin "neighborhood firefighters" diyor, yani 1826 sonrası gönüllüler) |
| Mahalleler arası rekabet; kim önce varırsa bahşiş onundu; tulumba sandığı omuzlarda taşınırdı | [Nihat Başbuğ](https://yesilpinargazetesi.com/tulumbacilar-makale,153.html), [Trakya Gazetesi](https://www.trakyagazetesi.com.tr/haber/28249771/tekirdagin-fiyakali-tulumbacilari), [Ottoman Souvenir](https://ottomansouvenir.com/General/Fire_brigade_tulumbacilar.htm) | Kullanıldı |
| Hortum uzatılmadan önce ev sahibiyle bahşiş pazarlığı | [Trakya Gazetesi](https://www.trakyagazetesi.com.tr/haber/28249771/tekirdagin-fiyakali-tulumbacilari); akademik: [Osmanlı Kent Yangınları](https://www.academia.edu/37072855/) ("yangın şantajıyla bahşiş") | Kullanıldı. "So, how much is your house worth?" **dramatizasyon** |
| Pazarlık yapıldıysa terk edilen evlere girip "kurtardıkları" eşya bir daha geri gelmezdi | Macar ressam Kálmán Beszédes'in anlatımı: [TAD 39/68 (2020)](https://dspace.ankara.edu.tr/server/api/core/bitstreams/5684724d-602c-4f76-a9bb-ba7b433625aa/content) | "you might never see it again" |
| Padişah yangına gelir, bahşiş dağıtılırdı | [TİBDER](https://www.tibder.org.tr/tr/itfaiye-tarihi.html) | "the biggest tipper of all was the Sultan himself" |
| İtfaiye 1923'te belediyeye devredildi | [TDV İslâm Ansiklopedisi](https://islamansiklopedisi.org.tr/tulumbaci), [Milliyet](https://www.milliyet.com.tr/yazarlar/hasan-mert-kaya/tulumbacilardan-gunumuze-istanbulun-itfaiyecileri-atesten-hizli-olmak-7672080) | Metinde tarih yok; "Today, firefighters get a salary" |
| Tulumbacıların kasten kundak koyduğu | Yalnızca rivayet ([Karar, Akif Beki](https://www.karar.com/yazarlar/akif-beki/kurtaricilardan-kurtulan-naralar-1591562)) | **Kullanılmadı** |

## Metin (157 kelime, Edward, x1.06 → 42,4 sn, 3,7 kelime/sn)

`voice/script.txt`. Ses: Speko → Inworld `Edward` (`inworld-tts-2`).
Kelime saatleri: Speko `audio.transcribe` (word_timestamps) → `tools/speko_saat.py` (metinle eşler; "earned" ← "are in" düzeltildi) → `tools/bosluk_kes.py ... 1.06 words.json` (boşlukları kısaltır, saatleri taşır).

## Setler

- Sokak (x≈0): `engine/src/packs/istanbul.js` (yeniden kullanılır). Yanan ev `houseL[1]`, yangının sıçradığı ev `houseL[2]`. Ana ışık yangın (`engine/src/fire.js`), karşısında ay ve gece mavisi.
- Mutfak (x=100): tesisatçı benzetmesi; sıcak tavan lambası, soğuk pencere.

## Karakterler

`reis` (fes, bıyık), `tul2` (fes), `rivalA`/`rivalB` (mavi kasket, rakip ekip), `owner` (takke, ak sakal), `sultan` (kavuk, sorguç), `plumber`, `modern` (itfaiyeci kaskı). Oturan hâller: `reisSit`, `tul2Sit`.
