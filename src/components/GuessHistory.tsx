"use client";

import React from "react";
import { useLang } from "@/i18n";
import { Player, GuessResult, Difficulty } from "@/types/player";
import { Check, X, ArrowUp, ArrowDown, Flag, SkipForward } from "lucide-react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { comparePlayers } from "@/utils/playerComparison";
import ui from "./ui.module.css";
import s from "./game.module.css";

interface GuessHistoryProps {
  guesses: GuessResult[];
  maxAttempts: number;
  targetPlayer: Player;
  difficulty?: Difficulty;
}

/** Tek karşılaştırma: tuttu (sarı kalem), yakın (ok), tutmadı */
const Clue: React.FC<{ kind: "hit" | "near" | "miss"; icon?: React.ReactNode; children: React.ReactNode }> = ({
  kind,
  icon,
  children,
}) => (
  <li data-kind={kind}>
    {icon ?? (kind === "hit" ? <Check size={16} aria-hidden="true" /> : kind === "miss" ? <X size={16} aria-hidden="true" /> : null)}
    <span>{children}</span>
  </li>
);

export const GuessHistory: React.FC<GuessHistoryProps> = React.memo(({
  guesses,
  maxAttempts,
  targetPlayer,
  difficulty,
}) => {
  const { t, d } = useLang();
  if (guesses.length === 0) return null;

  return (
    <section className={ui.sheet}>
      <div className={ui.head}>
        <h2 className={ui.title}>
          {t("Tahmin Karşılaştırması")} <span className={s.aside}>{t("(sıcak - soğuk analizi)")}</span>
        </h2>
        <span className={ui.small}>
          {t("{n} / {max} deneme", { n: guesses.length, max: maxAttempts })}
        </span>
      </div>

      <ol className={s.guesses}>
        {guesses.map((guess, idx) => {
          const isSkip = guess.player.id.startsWith("pas-");
          const isGiveUp = guess.player.id.startsWith("pes-");

          if (isSkip || isGiveUp) {
            return (
              <li key={idx} className={s.guess}>
                <div className={s.guessHead}>
                  <span className={s.no}>#{guess.attemptNumber}</span>
                  {isSkip ? <SkipForward size={18} aria-hidden="true" /> : <Flag size={18} aria-hidden="true" />}
                  <span>{isSkip ? t("Pas Geçildi (+1 Kulüp Açıldı)") : t("Pes Edildi (Cevap Açıldı)")}</span>
                </div>
              </li>
            );
          }

          if (guess.isCorrect) {
            return (
              <li key={idx} className={s.guess} data-correct="true">
                <div className={s.guessHead}>
                  <span className={s.no}>#{guess.attemptNumber}</span>
                  <PlayerAvatar player={guess.player} />
                  <b>{guess.player.name}</b>
                  <span className={s.right}>{t("✓ Doğru Tahmin!")}</span>
                </div>
              </li>
            );
          }

          const comp = comparePlayers(targetPlayer, guess.player);
          const { flag, nationality, position } = guess.player;

          return (
            <li key={idx} className={s.guess}>
              <div className={s.guessHead}>
                <span className={s.no}>#{guess.attemptNumber}</span>
                <PlayerAvatar player={guess.player} />
                <b className={s.wrong}>
                  <X size={18} aria-hidden="true" />
                  {guess.player.name}
                </b>
                {!guess.player.deathYear && (
                  <span className={ui.small}>{t("({n} Yaş)", { n: comp.guessAge })}</span>
                )}
              </div>

              {difficulty === "EFSANE" ? (
                <p className={ui.small}>{t("Efsane Mod: Bu seviyede ipucu kapalıdır!")}</p>
              ) : (
                <ul className={s.clues}>
                  <Clue kind={comp.isPositionMatch ? "hit" : "miss"}>{t("Mevki: {position}", { position: d(position) })}</Clue>
                  {comp.ageDiff === "EQUAL" ? (
                    <Clue kind="hit">{t("Aynı Yaş ({year})", { year: guess.player.birthYear })}</Clue>
                  ) : comp.ageDiff === "OLDER" ? (
                    <Clue kind="near" icon={<ArrowUp size={16} aria-hidden="true" />}>{t("Hedef Daha Yaşlı")}</Clue>
                  ) : (
                    <Clue kind="near" icon={<ArrowDown size={16} aria-hidden="true" />}>{t("Hedef Daha Genç")}</Clue>
                  )}
                  {comp.isCountryMatch ? (
                    <Clue kind="hit">{flag} {t("Aynı Ülke ({country})", { country: d(nationality) })}</Clue>
                  ) : comp.isContinentMatch ? (
                    <Clue kind="near">{flag} {t("Aynı Kıta ({continent})", { continent: d(comp.guessContinent ?? "") })}</Clue>
                  ) : (
                    <Clue kind="miss">{flag} {d(nationality)}</Clue>
                  )}
                  {comp.commonClub && <Clue kind="hit">{t("Ortak Kulüp: {club}", { club: d(comp.commonClub) })}</Clue>}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
});

GuessHistory.displayName = "GuessHistory";
