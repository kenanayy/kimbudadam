"use client";

import React, { useState, useEffect } from "react";
import { useLang } from "@/i18n";
import {
  getTurkeyDate,
  getDailyStorage,
  getDailyStats,
  formatTimeRemaining,
} from "@/utils/dailyChallenge";
import { DailyGameResult, DailyStats } from "@/types/daily";
import { soundManager } from "@/utils/sound";
import { ArrowRight, Share2 } from "lucide-react";
import s from "./DailyChallengeCard.module.css";

interface DailyChallengeCardProps {
  onStartDaily: () => void;
  onOpenDailyResult: () => void;
}

export const DailyChallengeCard: React.FC<DailyChallengeCardProps> = ({
  onStartDaily,
  onOpenDailyResult,
}) => {
  const { t, day, lang } = useLang();
  const [dailyInfo, setDailyInfo] = useState<{
    dateStr: string;
    dayNumber: number;
    nextMidnightMs: number;
  } | null>(null);

  const [todayResult, setTodayResult] = useState<DailyGameResult | null>(null);
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

  useEffect(() => {
    let shownDate = "";

    const updateTimer = () => {
      const current = getTurkeyDate();
      setTimeRemaining(current.nextMidnightMs);

      // İlk açılışta ve gece yarısı yeni güne geçince kartı yenile
      if (current.dateStr !== shownDate) {
        shownDate = current.dateStr;
        setDailyInfo(current);
        setTodayResult(getDailyStorage(current.dateStr));
        setStats(getDailyStats());
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, []);

  const isCompleted = Boolean(todayResult);

  // Tarih yalnızca tarayıcıda belli olur; o ana dek not yerini boş tutar, sayfa zıplamaz
  return (
    <div className={s.card} data-ready={Boolean(dailyInfo)}>
      <h2 className={s.title}>{t("Günün Futbolcusu")}</h2>
      <div className={s.meta}>
        <span>{t("GÜNLÜK MOD")}</span>
        <span>#{dailyInfo?.dayNumber}</span>
        <span>{dailyInfo && day(dailyInfo.dateStr)}</span>
        {stats && stats.currentStreak > 0 && <span>{t("{n} Gün Seri", { n: stats.currentStreak })}</span>}
      </div>

      <p className={`${s.text} ${isCompleted ? s.done : ""}`}>
        {!todayResult
          ? t("Her gün tüm dünyada aynı gizemli futbolcu aranıyor. Tek şansın var, kariyer adımlarını çöz ve skorunu paylaş!")
          : todayResult.isWon
            ? t("Tebrikler! Bugünün futbolcusunu {n}/{max} denemede çözdün.", {
                n: todayResult.attemptsUsed,
                max: todayResult.maxAttempts,
              })
            : t("Bugünkü 6 hakkın bitti. Yarınki yeni futbolcuyu bekle!")}
      </p>

      <div className={s.foot}>
        <button
          type="button"
          className={s.cta}
          onClick={() => {
            soundManager.playClick();
            if (isCompleted) onOpenDailyResult();
            else onStartDaily();
          }}
        >
          <span>{isCompleted ? t("Sonucunu Gör & Paylaş") : t("Günün Futbolcusunu Çöz")}</span>
          {isCompleted ? <Share2 size={18} /> : <ArrowRight size={18} />}
        </button>
        <span className={s.timer}>
          {t("Yenilenmeye:")} <b>{timeRemaining !== null && formatTimeRemaining(timeRemaining, lang)}</b>
        </span>
      </div>
    </div>
  );
};
