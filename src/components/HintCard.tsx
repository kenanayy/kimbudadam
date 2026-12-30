"use client";

import React from "react";
import { useLang } from "@/i18n";
import { Player, Difficulty } from "@/types/player";
import { Lock } from "lucide-react";
import ui from "./ui.module.css";
import s from "./game.module.css";

interface HintCardProps {
  player: Player;
  attemptCount: number;
  isGameOver: boolean;
  difficulty: Difficulty;
}

export const HintCard: React.FC<HintCardProps> = React.memo(({
  player,
  attemptCount,
  isGameOver,
  difficulty,
}) => {
  const { t, d, hint } = useLang();
  let showPosition = isGameOver;
  let showNationality = isGameOver;
  let showAge = isGameOver;
  let showFunHint = isGameOver;

  if (difficulty === "KOLAY") {
    showPosition = true;
    showNationality = isGameOver || attemptCount >= 1;
    showAge = isGameOver || attemptCount >= 2;
    showFunHint = isGameOver || attemptCount >= 3;
  } else if (difficulty === "ORTA") {
    showPosition = isGameOver || attemptCount >= 1;
    showNationality = isGameOver || attemptCount >= 2;
    showAge = isGameOver || attemptCount >= 3;
    showFunHint = isGameOver || attemptCount >= 3;
  } else if (difficulty === "ZOR") {
    showPosition = isGameOver || attemptCount >= 2;
    showNationality = isGameOver || attemptCount >= 3;
    showAge = isGameOver;
    showFunHint = isGameOver;
  } else if (difficulty === "EFSANE") {
    showPosition = isGameOver;
    showNationality = isGameOver;
    showAge = isGameOver;
    showFunHint = isGameOver;
  }

  // Vefat etmiş futbolcunun yaşı bugüne göre hesaplanmaz
  const ageText = player.deathYear
    ? `${player.birthYear} - ${player.deathYear}`
    : `${new Date().getFullYear() - player.birthYear} (${player.birthYear})`;

  const facts: [string, boolean, React.ReactNode][] = [
    [t("Mevki"), showPosition, d(player.position)],
    [t("Uyruk"), showNationality, <>{player.flag} {d(player.nationality)}</>],
    [t("Yaş"), showAge, ageText],
    [t("Son Durum"), showFunHint, d(player.currentStatus)],
  ];

  return (
    <section className={ui.sheet}>
      <div className={ui.head}>
        <h2 className={ui.title}>{t("Kademeli İpuçları")}</h2>
        <span className={ui.small}>{t("Mod: {mode}", { mode: t(difficulty) })}</span>
      </div>

      <dl className={s.facts}>
        {facts.map(([label, isShown, value]) => (
          <div key={label} data-shown={isShown}>
            <dt>{label}</dt>
            <dd>
              {isShown ? value : (
                <>
                  <Lock size={14} aria-hidden="true" /> {t("Kilitli")}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {difficulty === "EFSANE" && !isGameOver && (
        <p className={s.fact}>
          {t("Efsane Modu: Bu seviyede hiçbir ipucu verilmez! Yalnızca saf transfer bilginle çözmelisin.")}
        </p>
      )}
      {showFunHint && player.hint && <p className={s.fact}>{hint(player)}</p>}
    </section>
  );
});

HintCard.displayName = "HintCard";
