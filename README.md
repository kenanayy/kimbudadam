# Kim Bu Adam?

Transfer ve kariyer geçmişinden futbolcuyu bulma oyunu: https://kimbuadam.netlify.app

- **Klasik oyun:** dört zorluk, üç lig havuzu, jokerler ve puan
- **Günün Futbolcusu:** herkese aynı futbolcu, günde bir kez
- **1v1 Derbi:** oda koduyla canlı maç, 5 tur

Next.js, React, Tailwind CSS ve GSAP ile yazıldı. 1v1 odaları Netlify Blobs'ta tutulur.

## Çalıştırma

```bash
npm install
npm run dev
```

Sonra http://localhost:3000 adresini aç.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` ve `npm start` | Yayın sürümünü derler ve çalıştırır |
| `npm run lint` | Kod denetimi |
| `npm test` | Tarayıcı testleri. İlk seferde önce `npx playwright install chromium` |

## Ayarlar

- `NEXT_PUBLIC_MULTIPLAYER=0`: 1v1 modunu gizler
- `ITCH_EXPORT=1 npm run build`: itch.io için sunucusuz sürümü `out/` klasörüne derler (1v1 olmadan)

## Veriler nerede?

- `src/data/players.ts`: futbolcular ve kariyerleri
- `src/data/playerImages.ts`: fotoğraf adresleri
- `src/data/clubLogos.ts`, `src/data/commonsLogos.ts`: kulüp renkleri ve logoları
- `src/utils/dailyChallenge.ts`: günün futbolcusu takvimi

Kulüp adları ve armaları ilgili kulüplerin markasıdır. Fotoğrafların çoğu Wikimedia Commons'tan gelir, lisansları kendi sayfalarında yazar.

## Diller

Oyun Türkçe ve İngilizcedir; ilk açılışta İngilizcedir. Üst çubuktaki EN/TR düğmesi dili değiştirir ve seçim hatırlanır. `/?lang=tr` adresi doğrudan Türkçe açar.

- `src/i18n/en.ts`: arayüz metinleri. Yeni bir metin eklerken Türkçesini `t("...")` içine yaz, İngilizcesini bu dosyaya ekle.
- `src/i18n/data.ts`: ülke, mevki, kulüp adları ve 1v1 sunucu mesajları.
- `src/data/hints.en.ts`: futbolcu ipuçları. Yeni futbolcu eklerken buraya da ekle.

## Şikayet formu

Menünün altındaki "Şikayet & Öneri" formu Netlify Forms'a gider (`src/components/FeedbackDialog.tsx`, tanımı `public/__forms.html`). Mail adresi kodda yoktur; Netlify'da bir kez ayarlanır:

1. **Forms > Enable form detection**, sonra siteyi yeniden yayınla.
2. **Configuration > Notifications > Form submission notifications > Add notification > Email notification**, mail adresini yaz.
