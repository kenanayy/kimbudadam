"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useLang } from "@/i18n";
import { PLAYERS } from "@/data/players";
import { Player, GuessResult } from "@/types/player";
import { DailyGameResult, DailyStats, DailyChallengeInfo } from "@/types/daily";
import {
  getDailyChallengeInfo,
  getDailyStorage,
  saveDailyStorage,
  getDailyStats,
  recordDailyGame,
  getDailyProgress,
  saveDailyProgress,
} from "@/utils/dailyChallenge";
import { CareerTimeline } from "@/components/CareerTimeline";
import { PlayerSearch } from "@/components/PlayerSearch";
import { HintCard } from "@/components/HintCard";
import { GuessHistory } from "@/components/GuessHistory";
import { Polaroid } from "@/components/Polaroid";
import { TopBar } from "@/components/TopBar";
import { DailyResultModal } from "@/components/DailyResultModal";
import { soundManager } from "@/utils/sound";
import { Flame, Share2 } from "lucide-react";
import ui from "./ui.module.css";
import s from "./game.module.css";
import bar from "./MenuBar.module.css";

interface DailyGameViewProps {
  onBackToMenu: () => void;
  onPlayRegularGame: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

const DAILY_MAX_ATTEMPTS = 6;

// Kayıtlı sonuçtaki tahminleri ekranda gösterilecek hale getirir
function restoreGuesses(saved: DailyGameResult["guesses"]): GuessResult[] {
  return saved.map((g) => ({
    player: PLAYERS.find((p) => p.id === g.playerId) || {
      id: g.playerId,
      name: g.playerName,
      nationality: "Bilinmiyor",
      flag: g.playerId.startsWith("pas-") ? "▫️" : "🏳️",
      position: "Orta Saha",
      birthYear: 2000,
      currentStatus: "Bilinmiyor",
      career: [],
    },
    isCorrect: g.isCorrect,
    attemptNumber: g.attemptNumber,
  }));
}

export const DailyGameView: React.FC<DailyGameViewProps> = ({
  onBackToMenu,
  onPlayRegularGame,
  soundEnabled,
  onToggleSound,
  theme = "light",
  onToggleTheme,
}) => {
  const { t, d, day } = useLang();
  // Bu ekran yalnızca menüden tıklanınca açılır (sunucuda çizilmez); bu yüzden
  // günün oyunu ve kayıtlı sonuç doğrudan başlangıç değeri olarak okunabilir.
  const [initial] = useState(() => {
    const info = getDailyChallengeInfo();
    const result = getDailyStorage(info.dateStr);
    const progress = result ? null : getDailyProgress(info.dateStr);
    return { info, result, progress, stats: getDailyStats() };
  });
  const dailyInfo: DailyChallengeInfo = initial.info;
  const targetPlayer: Player = dailyInfo.player;

  const [guesses, setGuesses] = useState<GuessResult[]>(() =>
    restoreGuesses((initial.result ?? initial.progress)?.guesses ?? [])
  );
  const [revealedClubCount, setRevealedClubCount] = useState<number>(
    initial.result ? targetPlayer.career.length : initial.progress?.revealedClubCount ?? 1
  );
  const [gameState, setGameState] = useState<"PLAYING" | "WON" | "LOST">(
    initial.result ? (initial.result.isWon ? "WON" : "LOST") : "PLAYING"
  );
  const [isResultModalOpen, setIsResultModalOpen] = useState<boolean>(Boolean(initial.result));
  const [savedResult, setSavedResult] = useState<DailyGameResult | null>(initial.result);
  const [stats, setStats] = useState<DailyStats | null>(initial.stats);

  // Her tahminden sonra durumu sakla
  useEffect(() => {
    if (gameState !== "PLAYING" || guesses.length === 0) return;
    saveDailyProgress({
      dateStr: dailyInfo.dateStr,
      revealedClubCount,
      guesses: guesses.map((g) => ({
        playerId: g.player.id,
        playerName: g.player.name,
        isCorrect: g.isCorrect,
        attemptNumber: g.attemptNumber,
      })),
    });
  }, [guesses, revealedClubCount, gameState, dailyInfo.dateStr]);

  const remainingAttempts = DAILY_MAX_ATTEMPTS - guesses.length;
  const isLastChance = remainingAttempts === 1 && gameState === "PLAYING";

  // Tahmin yapıldığında
  const handleGuess = useCallback(
    (guessedPlayer: Player) => {
      if (gameState !== "PLAYING") return;

      const isCorrect = guessedPlayer.id === targetPlayer.id;
      const attemptNumber = guesses.length + 1;

      const newGuess: GuessResult = {
        player: guessedPlayer,
        isCorrect,
        attemptNumber,
      };

      const nextGuesses = [...guesses, newGuess];
      setGuesses(nextGuesses);

      if (isCorrect) {
        soundManager.playCorrect();
        setGameState("WON");
        setRevealedClubCount(targetPlayer.career.length);

        const resultObj: DailyGameResult = {
          dateStr: dailyInfo.dateStr,
          dayNumber: dailyInfo.dayNumber,
          targetPlayerId: targetPlayer.id,
          isWon: true,
          attemptsUsed: attemptNumber,
          maxAttempts: DAILY_MAX_ATTEMPTS,
          guesses: nextGuesses.map((g) => ({
            playerId: g.player.id,
            playerName: g.player.name,
            isCorrect: g.isCorrect,
            attemptNumber: g.attemptNumber,
          })),
          revealedClubCount: targetPlayer.career.length,
          completedAt: Date.now(),
        };

        saveDailyStorage(resultObj);
        const updatedStats = recordDailyGame(true, attemptNumber, dailyInfo.dateStr);
        setSavedResult(resultObj);
        setStats(updatedStats);

        setTimeout(() => setIsResultModalOpen(true), 600);
      } else {
        soundManager.playWrong();
        const nextClubCount = Math.min(
          revealedClubCount + 1,
          targetPlayer.career.length
        );
        setRevealedClubCount(nextClubCount);

        if (attemptNumber >= DAILY_MAX_ATTEMPTS) {
          soundManager.playGameOver();
          setGameState("LOST");
          setRevealedClubCount(targetPlayer.career.length);

          const resultObj: DailyGameResult = {
            dateStr: dailyInfo.dateStr,
            dayNumber: dailyInfo.dayNumber,
            targetPlayerId: targetPlayer.id,
            isWon: false,
            attemptsUsed: attemptNumber,
            maxAttempts: DAILY_MAX_ATTEMPTS,
            guesses: nextGuesses.map((g) => ({
              playerId: g.player.id,
              playerName: g.player.name,
              isCorrect: g.isCorrect,
              attemptNumber: g.attemptNumber,
            })),
            revealedClubCount: targetPlayer.career.length,
            completedAt: Date.now(),
          };

          saveDailyStorage(resultObj);
          const updatedStats = recordDailyGame(false, DAILY_MAX_ATTEMPTS, dailyInfo.dateStr);
          setSavedResult(resultObj);
          setStats(updatedStats);

          setTimeout(() => setIsResultModalOpen(true), 700);
        }
      }
    },
    [targetPlayer, gameState, dailyInfo, guesses, revealedClubCount]
  );

  // Pas / İpucu Aç
  const handleSkip = useCallback(() => {
    if (gameState !== "PLAYING") return;

    soundManager.playReveal();
    const attemptNumber = guesses.length + 1;
    const nextClubCount = Math.min(
      revealedClubCount + 1,
      targetPlayer.career.length
    );
    setRevealedClubCount(nextClubCount);

    const dummyPlayer: Player = {
      id: `pas-${attemptNumber}`,
      name: "Pas Geçildi (İpucu Açıldı)",
      nationality: "İpucu",
      flag: "▫️",
      position: "Orta Saha",
      birthYear: 2000,
      currentStatus: "İpucu",
      career: [],
    };

    const nextGuesses: GuessResult[] = [
      ...guesses,
      {
        player: dummyPlayer,
        isCorrect: false,
        attemptNumber,
      },
    ];

    setGuesses(nextGuesses);

    if (attemptNumber >= DAILY_MAX_ATTEMPTS) {
      soundManager.playGameOver();
      setGameState("LOST");
      setRevealedClubCount(targetPlayer.career.length);

      const resultObj: DailyGameResult = {
        dateStr: dailyInfo.dateStr,
        dayNumber: dailyInfo.dayNumber,
        targetPlayerId: targetPlayer.id,
        isWon: false,
        attemptsUsed: attemptNumber,
        maxAttempts: DAILY_MAX_ATTEMPTS,
        guesses: nextGuesses.map((g) => ({
          playerId: g.player.id,
          playerName: g.player.name,
          isCorrect: g.isCorrect,
          attemptNumber: g.attemptNumber,
        })),
        revealedClubCount: targetPlayer.career.length,
        completedAt: Date.now(),
      };

      saveDailyStorage(resultObj);
      const updatedStats = recordDailyGame(false, DAILY_MAX_ATTEMPTS, dailyInfo.dateStr);
      setSavedResult(resultObj);
      setStats(updatedStats);

      setTimeout(() => setIsResultModalOpen(true), 700);
    }
  }, [targetPlayer, gameState, dailyInfo, guesses, revealedClubCount]);

  // Pes Et / Turu Sonlandır & Cevabı Gör
  const handleGiveUp = useCallback(() => {
    if (gameState !== "PLAYING") return;

    soundManager.playGameOver();
    setGameState("LOST");
    setRevealedClubCount(targetPlayer.career.length);

    const attemptNumber = guesses.length + 1;
    const dummyPlayer: Player = {
      id: `pes-${attemptNumber}`,
      name: "Pes Edildi",
      nationality: targetPlayer.nationality,
      flag: "🏳️",
      position: targetPlayer.position,
      birthYear: targetPlayer.birthYear,
      currentStatus: "Cevap Açıldı",
      career: [],
    };

    const nextGuesses: GuessResult[] = [
      ...guesses,
      {
        player: dummyPlayer,
        isCorrect: false,
        attemptNumber,
      },
    ];

    setGuesses(nextGuesses);

    const resultObj: DailyGameResult = {
      dateStr: dailyInfo.dateStr,
      dayNumber: dailyInfo.dayNumber,
      targetPlayerId: targetPlayer.id,
      isWon: false,
      attemptsUsed: Math.min(nextGuesses.length, DAILY_MAX_ATTEMPTS),
      maxAttempts: DAILY_MAX_ATTEMPTS,
      guesses: nextGuesses.map((g) => ({
        playerId: g.player.id,
        playerName: g.player.name,
        isCorrect: g.isCorrect,
        attemptNumber: g.attemptNumber,
      })),
      revealedClubCount: targetPlayer.career.length,
      completedAt: Date.now(),
    };

    saveDailyStorage(resultObj);
    const updatedStats = recordDailyGame(false, DAILY_MAX_ATTEMPTS, dailyInfo.dateStr);
    setSavedResult(resultObj);
    setStats(updatedStats);

    setTimeout(() => setIsResultModalOpen(true), 600);
  }, [targetPlayer, gameState, dailyInfo, guesses]);

  // Tahmin edilmiş oyuncu ID'leri
  const guessedPlayerIds = guesses.map((g) => g.player.id);

  return (
    <main className={ui.page}>
      <TopBar
        backLabel={t("Menü")}
        onBack={onBackToMenu}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        theme={theme}
        onToggleTheme={onToggleTheme}
      >
        {stats && (
          <span className={bar.score}>
            <span className={bar.label}>{t("Günlük Seri:")}</span>
            <span className={bar.streak}>
              <Flame size={16} aria-hidden="true" />
              {t("{n} Gün", { n: stats.currentStreak })}
            </span>
          </span>
        )}
      </TopBar>

      <div className={ui.desk}>
        <section className={s.status}>
          <Polaroid player={targetPlayer} open={gameState !== "PLAYING"} className={s.mugshot} />
          <div className={s.statusText}>
            <h2 className={s.name}>
              {gameState === "PLAYING" ? t("Günün Gizemli Futbolcusu") : targetPlayer.name}
            </h2>
            <p className={s.meta}>
              <span>{t("GÜN #{n}", { n: dailyInfo.dayNumber })}</span>
              <span>{day(dailyInfo.dateStr)}</span>
            </p>
          </div>
        </section>

        <section>
          <CareerTimeline
            career={targetPlayer.career}
            revealedCount={revealedClubCount}
            isGameOver={gameState !== "PLAYING"}
            showLeague={true}
          />
        </section>

        <div className={ui.aside}>
          <section className={`${ui.note} ${ui.raised}`}>
            <div className={s.tries}>
              <p>
                {gameState === "PLAYING"
                  ? isLastChance
                    ? t("Dikkat! Son tahmin hakkın!")
                    : t("{n} tahmin hakkın kaldı", { n: remainingAttempts })
                  : gameState === "WON"
                  ? t("✓ Tebrikler! Bugünün oyuncusunu bildin.")
                  : t("✗ Bugünkü hakların tükendi.")}
              </p>
              {isLastChance ? (
                <b className={s.last}>{t("SON HAK")}</b>
              ) : (
                <span className={s.dots}>
                  <span>{t("Hak:")}</span>
                  {Array.from({ length: DAILY_MAX_ATTEMPTS }, (_, i) => (
                    <i
                      key={i}
                      data-used={i < guesses.length && !guesses[i].isCorrect}
                      data-hit={i < guesses.length && guesses[i].isCorrect}
                      title={t("{n}. Hak", { n: i + 1 })}
                    />
                  ))}
                </span>
              )}
            </div>

            {gameState === "PLAYING" ? (
              <PlayerSearch
                guessedPlayerIds={guessedPlayerIds}
                disabled={gameState !== "PLAYING"}
                onGuess={handleGuess}
                onSkip={handleSkip}
                onGiveUp={handleGiveUp}
                canSkip={revealedClubCount < targetPlayer.career.length}
                isLastChance={isLastChance}
              />
            ) : (
              <>
                <h3 className={ui.title}>{targetPlayer.name}</h3>
                <p className={s.about}>
                  {d(targetPlayer.position)} • {d(targetPlayer.nationality)} {targetPlayer.flag} ({d(targetPlayer.currentStatus)})
                </p>
                <div className={ui.row}>
                  <button type="button" className={ui.btn} onClick={() => setIsResultModalOpen(true)}>
                    <Share2 size={18} aria-hidden="true" />
                    {t("Skorunu Paylaş")}
                  </button>
                  <button type="button" className={`${ui.btn} ${ui.alt}`} onClick={onPlayRegularGame}>
                    {t("Sınırsız Mod")}
                  </button>
                </div>
              </>
            )}
          </section>

          <HintCard
            player={targetPlayer}
            attemptCount={guesses.length}
            isGameOver={gameState !== "PLAYING"}
            difficulty="ORTA"
          />
        </div>

        <GuessHistory
          guesses={guesses}
          maxAttempts={DAILY_MAX_ATTEMPTS}
          targetPlayer={targetPlayer}
          difficulty="ORTA"
        />
      </div>

      {savedResult && stats && (
        <DailyResultModal
          isOpen={isResultModalOpen}
          result={savedResult}
          stats={stats}
          player={targetPlayer}
          onClose={() => setIsResultModalOpen(false)}
          onGoMenu={onBackToMenu}
          onPlayRegularGame={onPlayRegularGame}
        />
      )}
    </main>
  );
};
