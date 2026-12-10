# Sessiz Gözlemevi

Derin uzay teleskobunun kubbesinde altı saatlik gece vardiyası. Yeniden programlanmış servis makineleri
(Kepçe, Örgü, Lens) kamera odalarından geçerek batı ya da doğu kapağına gelir. Kamerayla izle, ışıkla bak,
kapağı kapat; ama hepsi aynı elektrikten beslenir. Beş gece, sabah 06:00'ya kadar dayan; ardından
Gece 6 ve makinelerin zorluğunu senin seçtiğin Özel gece açılır.

Tür: ofis savunma / hayatta kalma gerilimi. Bütün isimler, karakterler, çizimler ve sesler özgündür;
başka bir oyunun varlığı, metni, haritası ya da markası kullanılmaz.

## Çalıştırma

Bağımlılık yok. `oyun/index.html` dosyasını tarayıcıda aç (yanındaki `engine.js` ile birlikte).

```
npm test        # kabul testleri (Node 18+)
npm run denge   # 6 gece × 200 tohum denge simülasyonu
```

## Yapı

- `oyun/engine.js`: saf oyun motoru (DOM yok). Güç, kontroller, makine yapay zekâsı, kayıt, sahte mağaza.
- `oyun/index.html`: arayüz, SVG sahne, sentezlenmiş ses. Türkçe metinler `#metin` JSON bloğunda, koddan ayrı.
- `tests/kabul.test.js`: kabul testleri. `tests/denge.js`: zorluk simülasyonu.

## Elektrik kullanım tablosu (saniyede yüzde puan)

| Sistem | Tüketim |
|---|---|
| Yaşam desteği (hep açık) | 0,10 |
| Her kapalı kapak | 0,38 |
| Her yanan ışık | 0,24 |
| Kamera monitörü | 0,12 |

## Kurallar

- Işık yalnız düğme basılı tutulurken yanar; aynı anda tek ışık.
- Kamera açıkken kapak ve ışık kullanılamaz; monitörü kaldırıp indirmek 0,3 sn sürer ve bu sırada hiçbir
  kontrol çalışmaz. Açık kapaktaki makine, kamera açıksa saldırıyı kamera inene kadar (en çok 4 sn) bekletir.
- Güç biterse kapaklar açılır, ışık ve kamera söner, kontroller kilitlenir. Karanlık sekansı:
  sessizlik → batı kapağında parlayan göz ve melodi → tam karanlık → yakalanma (06:00 önce gelirse kazanırsın).
- Gece 6, Gece 5 kazanılınca; Özel gece (her makine 0–20), Gece 6 kazanılınca açılır.
- Aynı kontrole 250 ms içindeki ikinci dokunuş yok sayılır.
- Sekme arka plana geçince saat ve güç durur; oyuncu "Devam et" diyene kadar bekler.
- Kazanılan gece `runId` ile bir kez kaydedilir. Tekrar her zaman ücretsiz.
- Harcama türleri: ücretsiz giriş/tekrar, kazanılmış gözlem plakası (yalnız süs), reklam yok,
  gerçek para bağlı değil. Mağaza akışı sahtedir: iptal hak vermez, geri yükleme çoğaltmaz.
- Korku yoğunluğu ayarı: Yumuşak / Orta / Yoğun.
