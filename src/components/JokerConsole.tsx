"use client";

import React from "react";
import { useLang } from "@/i18n";
import { Unlock, Shirt, Trophy, Check } from "lucide-react";
import { Difficulty } from "@/types/player";
import ui from "./ui.module.css";
import s from "./game.module.css";

interface JokerConsoleProps {
  difficulty: Difficulty;
  /** Her jokerin puan bedeli */
  cost: number;
  disabled: boolean;
  canRevealClub: boolean;
  onUseExtraClub: () => void;
  onUseJerseyNumber: () => void;
  onUseTrophyHint: () => void;
  extraClubUsed: boolean;
  jerseyUsed: boolean;
  /** Forma numarası bilinmiyorsa joker doğum yılını gösterir */
  hasJerseyNumber: boolean;
  birthYear: number;
  trophyUsed: boolean;
  jerseyNumber: number | null;
  revealedTrophyHint: string | null;
}

export const JokerConsole: React.FC<JokerConsoleProps> = React.memo(({
  difficulty,
  cost,
  disabled,
  canRevealClub,
  onUseExtraClub,
  onUseJerseyNumber,
  onUseTrophyHint,
  extraClubUsed,
  jerseyUsed,
  hasJerseyNumber,
  birthYear,
  trophyUsed,
  jerseyNumber,
  revealedTrophyHint,
}) => {
  const { t } = useLang();
  const jerseyLabel = hasJerseyNumber ? t("Forma No") : t("Doğum Yılı");
  const jerseyValue = hasJerseyNumber ? `#${jerseyNumber}` : `${birthYear}`;

  // Zorluk seviyesine göre joker izinleri:
  // Kolay: 3 joker (Ekstra Kulüp, Forma No, Kupa & Başarı)
  // Orta: 2 joker (Ekstra Kulüp, Forma No)
  // Zor: 1 joker (Yalnızca Forma No)
  // Efsane: 0 joker (page.tsx içinde zaten kilit uyarısı gösterilir)
  const allowExtraClub = difficulty === "KOLAY" || difficulty === "ORTA";
  const allowJersey = difficulty === "KOLAY" || difficulty === "ORTA" || difficulty === "ZOR";
  const allowTrophy = difficulty === "KOLAY";

  const totalAllowed = (allowExtraClub ? 1 : 0) + (allowJersey ? 1 : 0) + (allowTrophy ? 1 : 0);
  if (totalAllowed === 0) return null;

  return (
    <section className={ui.sheet}>
      <div className={ui.head}>
        <h2 className={ui.title}>{t("Taktiksel Jokerler")}</h2>
        <span className={ui.small}>
          {t("{n} Joker Mevcut • {mode} Mod • Her biri -{cost} puan", {
            n: totalAllowed,
            mode: t(difficulty === "KOLAY" ? "Kolay" : difficulty === "ORTA" ? "Orta" : "Zor"),
            cost,
          })}
        </span>
      </div>

      <div className={s.jokers}>
        {allowExtraClub && (
          <button
            type="button"
            className={s.joker}
            onClick={onUseExtraClub}
            disabled={disabled || extraClubUsed || !canRevealClub}
            title={
              extraClubUsed
                ? t("Bu joker kullanıldı")
                : !canRevealClub
                ? t("Tüm kulüpler zaten açık")
                : t("Hak harcamadan kariyerdeki bir sonraki kulübü aç")
            }
          >
            {extraClubUsed ? <Check size={20} aria-hidden="true" /> : <Unlock size={20} aria-hidden="true" />}
            <b>{extraClubUsed ? t("Kulüp Açık") : t("+1 Kulüp")}</b>
            <span>{extraClubUsed ? t("Kullanıldı") : t("Hak harcamaz")}</span>
          </button>
        )}

        {allowJersey && (
          <button
            type="button"
            className={s.joker}
            onClick={onUseJerseyNumber}
            disabled={disabled || jerseyUsed}
            title={
              jerseyUsed
                ? `${jerseyLabel}: ${jerseyValue}`
                : hasJerseyNumber
                ? t("Futbolcunun en bilinen sırt numarasını öğren")
                : t("Futbolcunun doğduğu yılı öğren")
            }
          >
            <Shirt size={20} aria-hidden="true" />
            <b>{jerseyUsed ? jerseyValue : jerseyLabel}</b>
            <span>{jerseyUsed ? jerseyLabel : t("Bilgiyi Gör")}</span>
          </button>
        )}

        {allowTrophy && (
          <button
            type="button"
            className={s.joker}
            onClick={onUseTrophyHint}
            disabled={disabled || trophyUsed}
            title={
              trophyUsed
                ? t("Kupa ipucu açıldı")
                : t("Kariyerindeki en büyük başarı veya kupa ipucunu aç")
            }
          >
            <Trophy size={20} aria-hidden="true" />
            <b>{trophyUsed ? t("Kupa Açık") : t("Kupa İpucu")}</b>
            <span>{trophyUsed ? t("Görüntüleniyor") : t("Büyük Başarı")}</span>
          </button>
        )}
      </div>

      <div aria-live="polite">
        {allowJersey && jerseyUsed && (
          <p className={s.fact}>
            {hasJerseyNumber ? t("İkonik Sırt Numarası:") : t("Doğum Yılı:")} <b>{jerseyValue}</b>
          </p>
        )}
        {allowTrophy && revealedTrophyHint !== null && (
          <p className={s.fact}>
            <b>{t("Kariyer Zirvesi & Kupa:")}</b> {revealedTrophyHint}
          </p>
        )}
      </div>
    </section>
  );
});

JokerConsole.displayName = "JokerConsole";
