"use client";

import React, { useEffect, useState } from "react";
import { useLang } from "@/i18n";
import { Player } from "@/types/player";
import { DailyGameResult, DailyStats } from "@/types/daily";
import {
  generateDailyShareText,
  formatTimeRemaining,
  getTurkeyDate,
} from "@/utils/dailyChallenge";
import { DialogShell } from "@/components/DialogShell";
import { PhotoCredit } from "@/components/ImageCredits";
import { Polaroid } from "@/components/Polaroid";
import confetti from "canvas-confetti";
import { X, Share2, Check } from "lucide-react";
import ui from "./ui.module.css";
import s from "./DailyResultModal.module.css";

interface DailyResultModalProps {
  isOpen: boolean;
  result: DailyGameResult;
  stats: DailyStats;
  player: Player;
  onClose: () => void;
  onGoMenu: () => void;
  onPlayRegularGame: () => void;
}

export const DailyResultModal: React.FC<DailyResultModalProps> = ({
  isOpen,
  result,
  stats,
  player,
  onClose,
  onGoMenu,
  onPlayRegularGame,
}) => {
  const { t, d, lang } = useLang();
  const [copied, setCopied] = useState(false);
  const [countdown, setCountdown] = useState<number>(0);

  // Konfeti efekti
  useEffect(() => {
    if (isOpen && result.isWon) {
      confetti({
        particleCount: 80,
        spread: 90,
        origin: { y: 0.55 },
        colors: ["#ffe469", "#e8392c", "#ffffff", "#1b1a17"],
      });
    }
  }, [isOpen, result.isWon]);

  // Gece yarısına canlı geri sayım
  useEffect(() => {
    if (!isOpen) return;

    const updateCountdown = () => {
      const { nextMidnightMs } = getTurkeyDate();
      setCountdown(nextMidnightMs);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleShare = async () => {
    const text = generateDailyShareText(result, stats, lang);

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: t("Kim Bu Adam? - Günün Futbolcusu"),
          text,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {}
    }
  };

  const winRate =
    stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
  const maxInDistribution = Math.max(
    1,
    ...Object.values(stats.guessDistribution)
  );

  return (
    <DialogShell label={t("Günün futbolcusu sonucu")} onClose={onClose} className={ui.overlay}>
      <div className={ui.dialog}>
        <button type="button" onClick={onClose} aria-label={t("Kapat")} className={ui.close}>
          <X size={22} />
        </button>

        <h2 className={ui.title}>{result.isWon ? t("Harika İş, Bildin!") : t("Bugün Olmadı!")}</h2>
        <p className={ui.small} style={{ margin: "6px 0 16px" }}>
          {t("GÜNÜN FUTBOLCUSU #{n}", { n: result.dayNumber })}
          <br />
          {result.isWon
            ? t("{n} denemede günün gizemli futbolcusunu çözdün!", { n: result.attemptsUsed })
            : t("6 hakkın bitti ama yarın yeni bir futbolcu seni bekliyor.")}
        </p>

        <div className={ui.person}>
          <Polaroid player={player} open />
          <div>
            <h3 className={ui.personName}>{player.name}</h3>
            <p>{d(player.position)} • {d(player.nationality)} {player.flag} ({player.birthYear})</p>
            <p>{d(player.currentStatus)} • {t("{n} Kulüp", { n: player.career.length })}</p>
            <PhotoCredit playerId={player.id} />
          </div>
        </div>

        <button type="button" onClick={handleShare} className={`${ui.btn} ${ui.wide}`}>
          {copied ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
          <span aria-live="polite">{copied ? t("SKOR KOPYALANDI!") : t("GÜNÜN SKORUNU PAYLAŞ")}</span>
        </button>

        <div className={s.record}>
          <div className={ui.head}>
            <h3 className={ui.title} style={{ fontSize: 22 }}>{t("GÜNLÜK KARNEN")}</h3>
            <span className={ui.small}>{t("{n} GÜN SERİ", { n: stats.currentStreak })}</span>
          </div>
          <dl className={ui.stats}>
            <div><dt>{t("Oynanan")}</dt><dd>{stats.played}</dd></div>
            <div><dt>{t("Kazanma")}</dt><dd>{t("%{n}", { n: winRate })}</dd></div>
            <div><dt>{t("Seri")}</dt><dd>{stats.currentStreak}</dd></div>
            <div><dt>{t("En İyi")}</dt><dd>{stats.maxStreak}</dd></div>
          </dl>

          <p className={ui.small}>{t("Tahmin Dağılımı (Hak):")}</p>
          <ol className={s.bars}>
            {([1, 2, 3, 4, 5, 6] as const).map((attempt) => {
              const count = stats.guessDistribution[attempt] || 0;
              return (
                <li key={attempt} data-current={result.isWon && result.attemptsUsed === attempt}>
                  <span>{attempt}</span>
                  <i style={{ width: `${Math.max(1, Math.round((count / maxInDistribution) * 78))}%` }} />
                  <b>{count}</b>
                </li>
              );
            })}
          </ol>
        </div>

        <p className={s.next}>
          {t("Sıradaki Günün Futbolcusu:")} <b>{formatTimeRemaining(countdown, lang)}</b>
        </p>

        <div className={ui.row}>
          <button type="button" onClick={onPlayRegularGame} className={`${ui.btn} ${ui.alt}`}>
            {t("Sınırsız Mod Oyna")}
          </button>
          <button type="button" onClick={onGoMenu} className={`${ui.btn} ${ui.alt}`}>
            {t("Ana Menüye Dön")}
          </button>
        </div>
      </div>
    </DialogShell>
  );
};
