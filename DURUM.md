# Durum

## 0.2.0 · referans türüne yakın oynanış
- Işık basılı tutulunca yanar (fare/dokunma basılı tutma, klavyede A/D basılı tutma), aynı anda tek ışık.
- Kamera açıkken kapak/ışık kilitli; kalkış/iniş 0,3 sn. Kapaktaki makine kamera inince saldırır.
- Güç bitince üç aşamalı karanlık sekansı: sessizlik, kapakta göz ve melodi, tam karanlık.
- Gece 6 ve Özel gece (0–20 seviye, hazır ayarlar: Kolay / Zor / 20-20-20).
- Kabul testleri: 13/13 geçti (`npm test`).
- Denge simülasyonu (ideal oyuncu, 200 tohum): 1–6. gecelerde %100 kazanma; kalan ortalama güç
  %52 → %43 → %33 → %20 → %9 → %6.
- Tarayıcı testi (Playwright): ışık basılı tut/bırak, A/D tuşları, kamera kilidi, Boşlukla kamera inişi,
  karanlık sekansı ve kayıp ekranı, Özel gece açılışı ve seviyeler doğrulandı; konsol hatası yok,
  390 px telefonda yatay taşma yok.

## 0.1.0 · ilk oynanabilir prototip
- Uçtan uca akış, 5 gece, kamera/kapak/ışık/güç, kayıt, sahte mağaza, ayarlar.

## Doğrulanmadı
- Gerçek telefonda dokunma hissi, ses dengesi, elle oynanmış tam gece.

## Sonraki adımlar
- Gerçek cihaz testi ve zorluk ince ayarı.
- Kayıp ekranında ipucu, gece başı kısa telsiz mesajı.
- İsteğe bağlı: PWA paketi ve çevrimdışı çalışma.
