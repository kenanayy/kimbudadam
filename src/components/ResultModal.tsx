"use client";

import React, { useEffect, useState } from "react";
import { useLang } from "@/i18n";
import { Player, Difficulty } from "@/types/player";
import confetti from "canvas-confetti";
import { X, ArrowRight, Share2, Check } from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import { PhotoCredit } from "@/components/ImageCredits";
import { Polaroid } from "@/components/Polaroid";
import ui from "./ui.module.css";

interface ResultModalProps {
  isOpen: boolean;
  isWon: boolean;
  player: Player;
  attemptsUsed: number;
  maxAttempts: number;
  streak: number;
  score: number;
  difficulty: Difficulty;
  onNextRound: () => void;
  onClose: () => void;
  onGoMenu?: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  isOpen,
  isWon,
  player,
  attemptsUsed,
  maxAttempts,
  streak,
  score,
  difficulty,
  onNextRound,
  onClose,
  onGoMenu,
}) => {
  const { t, d, hint } = useLang();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen && isWon) {
      confetti({
        particleCount: 70,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#ffe469", "#e8392c", "#ffffff", "#1b1a17"],
      });
    }
  }, [isOpen, isWon]);

  if (!isOpen) return null;

  const handleShare = () => {
    const text = [
      t("⚽ Kim Bu Adam? // {mode}", { mode: t(difficulty) }),
      `${isWon ? "✓" : "✗"} ${t(isWon ? "Doğru Tahmin Ettim!" : "Bilemedim")} (${attemptsUsed}/${maxAttempts})`,
      t("Seri: {streak} • Puan: +{score}", { streak, score }),
    ].join("\n");
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <DialogShell label={t("Tur sonucu")} onClose={onClose} className={ui.overlay}>
      <div className={ui.dialog}>
        <button type="button" onClick={onClose} aria-label={t("Kapat")} className={ui.close}>
          <X size={22} />
        </button>

        <h2 className={ui.title}>{isWon ? t("Tebrikler, Bildin!") : t("Şansına Küstün!")}</h2>
        <p className={ui.small} style={{ margin: "6px 0 16px" }}>
          {isWon ? t("{n}. tahminde süperstarı buldun.", { n: attemptsUsed }) : t("Gizemli futbolcunun kimliği:")}
        </p>

        <div className={ui.person}>
          <Polaroid player={player} open />
          <div>
            <h3 className={ui.personName}>{player.name}</h3>
            <p>{d(player.position)} • {d(player.nationality)} {player.flag}</p>
            <p>{player.deathYear ? d(player.currentStatus) : t("Kulüp: {club}", { club: d(player.currentStatus) })}</p>
            <PhotoCredit playerId={player.id} />
          </div>
        </div>

        {player.hint && <p className={ui.fact} style={{ marginBottom: 18 }}>{hint(player)}</p>}

        <dl className={ui.stats}>
          <div><dt>{t("Tahmin")}</dt><dd>{attemptsUsed} / {maxAttempts}</dd></div>
          <div><dt>{t("Puan")}</dt><dd>+{score}</dd></div>
          <div><dt>{t("Seri")}</dt><dd>{streak}</dd></div>
          <div><dt>{t("Mod")}</dt><dd>{t(difficulty)}</dd></div>
        </dl>

        <div className={ui.stack}>
          <button type="button" onClick={onNextRound} className={`${ui.btn} ${ui.wide}`}>
            {t("Sıradaki Futbolcu")}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
          <div className={ui.row}>
            <button type="button" onClick={handleShare} className={`${ui.btn} ${ui.alt}`}>
              {copied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
              <span aria-live="polite">{copied ? t("Kopyalandı!") : t("Paylaş")}</span>
            </button>
            {onGoMenu && (
              <button type="button" onClick={onGoMenu} className={`${ui.btn} ${ui.alt}`}>
                {t("Menüye Dön")}
              </button>
            )}
          </div>
        </div>
      </div>
    </DialogShell>
  );
};
