"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useDocumentLang, useLang } from "@/i18n";
import { DIFFICULTY_CONFIGS } from "@/data/difficulty";
import { Player, GuessResult, Difficulty, Category, GameStats } from "@/types/player";
import { CareerTimeline } from "@/components/CareerTimeline";
import { PlayerSearch } from "@/components/PlayerSearch";
import { HintCard } from "@/components/HintCard";
import { GuessHistory } from "@/components/GuessHistory";
import { ResultModal } from "@/components/ResultModal";
import { MainMenu } from "@/components/MainMenu";
import { TopBar } from "@/components/TopBar";
import { Polaroid } from "@/components/Polaroid";
import { JokerConsole } from "@/components/JokerConsole";
import { MultiplayerModal } from "@/components/MultiplayerModal";
import { MultiplayerMatch } from "@/components/MultiplayerMatch";
import { DailyGameView } from "@/components/DailyGameView";
import { DailyResultModal } from "@/components/DailyResultModal";
import { MultiplayerRoom } from "@/types/multiplayer";
import { DailyGameResult, DailyStats } from "@/types/daily";
import {
  getDailyChallengeInfo,
  getDailyStorage,
  getDailyStats,
} from "@/utils/dailyChallenge";
import { getPlayerJerseyNumber } from "@/data/playerJerseys";
import { getJokerCost, getPool, getRoundScore } from "@/utils/gameBalance";
import { soundManager } from "@/utils/sound";
import { Flame, RotateCcw, ArrowRight } from "lucide-react";
import ui from "@/components/ui.module.css";
import s from "@/components/game.module.css";
import bar from "@/components/MenuBar.module.css";

// next.config.ts içinde ayarlanır; itch.io paketinde kapalıdır
const MULTIPLAYER_ENABLED = process.env.NEXT_PUBLIC_MULTIPLAYER === "1";

// Tahmin veya joker kullanılmış, henüz bitmemiş tur varsa "1" olur
const OPEN_ROUND_KEY = "football_guess_open_round";

export default function FootballerGuessPage() {
  const { t, d, hint } = useLang();
  useDocumentLang("Kim Bu Adam? - Futbolcu Tahmin Oyunu");
  const [view, setView] = useState<"MENU" | "GAME" | "MULTIPLAYER" | "DAILY">("MENU");
  const [difficulty, setDifficulty] = useState<Difficulty>("ORTA");
  const [category, setCategory] = useState<Category>("ALL");
  const [targetPlayer, setTargetPlayer] = useState<Player | null>(null);
  const [playedIds, setPlayedIds] = useState<string[]>([]);
  const [guesses, setGuesses] = useState<GuessResult[]>([]);
  const [revealedClubCount, setRevealedClubCount] = useState<number>(1);
  const [gameState, setGameState] = useState<"PLAYING" | "WON" | "LOST">(
    "PLAYING"
  );
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // 🌟 Tema Yükleme ve Değiştirme
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("football_guess_theme") as "light" | "dark" | null;
      if (savedTheme === "dark" || savedTheme === "light") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- kayıtlı tercih yalnızca tarayıcıda okunabilir
        setTheme(savedTheme);
        if (savedTheme === "dark") {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      } else {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        if (prefersDark) {
          setTheme("dark");
          document.documentElement.classList.add("dark");
        }
      }
    } catch {}
  }, []);

  const toggleTheme = useCallback(() => {
    soundManager.playClick();
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("football_guess_theme", next);
      } catch {}
      if (next === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      return next;
    });
  }, []);

  // 🌟 Günün Futbolcusu Modal Durumları
  const [isDailyResultModalOpen, setIsDailyResultModalOpen] = useState<boolean>(false);
  const [dailyModalData, setDailyModalData] = useState<{
    result: DailyGameResult;
    stats: DailyStats;
    player: Player;
  } | null>(null);

  // ⚡ Canlı Multiplayer Durumları
  const [isMultiplayerOpen, setIsMultiplayerOpen] = useState<boolean>(false);
  const [multiplayerRoom, setMultiplayerRoom] = useState<MultiplayerRoom | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [urlRoomCode, setUrlRoomCode] = useState<string>("");

  // ⚡ Joker (Can Simidi) Durumları
  const [extraClubUsed, setExtraClubUsed] = useState<boolean>(false);
  const [jerseyUsed, setJerseyUsed] = useState<boolean>(false);
  const [trophyUsed, setTrophyUsed] = useState<boolean>(false);

  // İstatistikler
  const [stats, setStats] = useState<GameStats>({
    gamesPlayed: 0,
    gamesWon: 0,
    streak: 0,
    bestStreak: 0,
    totalScore: 0,
  });

  const activeConfig = DIFFICULTY_CONFIGS[difficulty];
  const jokersUsed = [extraClubUsed, jerseyUsed, trophyUsed].filter(Boolean).length;

  // Sonuç penceresini geciktiren zamanlayıcı. Yeni tura geçince iptal edilir;
  // yoksa pencere yeni turda açılıp yeni futbolcunun cevabını gösterir.
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openResultAfter = (ms: number) => {
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    resultTimerRef.current = setTimeout(() => setIsModalOpen(true), ms);
  };

  const hasOpenRound =
    gameState === "PLAYING" &&
    targetPlayer !== null &&
    (guesses.length > 0 || extraClubUsed || jerseyUsed || trophyUsed);

  useEffect(() => {
    if (!targetPlayer) return;
    try {
      if (hasOpenRound) localStorage.setItem(OPEN_ROUND_KEY, "1");
      else localStorage.removeItem(OPEN_ROUND_KEY);
    } catch {}
  }, [hasOpenRound, targetPlayer]);

  // Başlanmış turu yarıda bırakmak kayıp sayılır (seri korunarak kaçılamaz)
  const abandonOpenRound = () => {
    if (!hasOpenRound) return;
    const gamesPlayed = stats.gamesPlayed + 1;
    setStats({ ...stats, gamesPlayed, streak: 0 });
    try {
      localStorage.setItem("football_guess_streak", "0");
      localStorage.setItem("football_guess_played", gamesPlayed.toString());
    } catch {}
  };

  const [confirmSkipFor, setConfirmSkipFor] = useState<string | null>(null);
  const isConfirmingSkip = hasOpenRound && confirmSkipFor === targetPlayer?.id;

  const handleNewPlayer = () => {
    if (hasOpenRound && stats.streak > 0 && !isConfirmingSkip) {
      setConfirmSkipFor(targetPlayer!.id);
      return;
    }
    abandonOpenRound();
    pickNewPlayer(playedIds, difficulty, category);
  };

  // Local storage'dan verileri yükle
  useEffect(() => {
    try {
      const savedDiff = localStorage.getItem("football_guess_diff") as Difficulty;
      if (savedDiff && DIFFICULTY_CONFIGS[savedDiff]) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- kayıtlı tercih yalnızca tarayıcıda okunabilir
        setDifficulty(savedDiff);
      }
      const savedCat = localStorage.getItem("football_guess_cat") as Category;
      if (savedCat) {
        setCategory(savedCat);
      }
      const savedSound = localStorage.getItem("football_guess_sound");
      if (savedSound !== null) {
        const isEnabled = savedSound === "1";
        setSoundEnabled(isEnabled);
        soundManager.enabled = isEnabled;
      }
      // Sayfa, başlanmış bir turun ortasında yenilendiyse o tur kayıptır
      if (localStorage.getItem(OPEN_ROUND_KEY) === "1") {
        const played = parseInt(localStorage.getItem("football_guess_played") || "0", 10);
        localStorage.setItem("football_guess_played", (played + 1).toString());
        localStorage.setItem("football_guess_streak", "0");
        localStorage.removeItem(OPEN_ROUND_KEY);
      }
      const savedStreak = parseInt(localStorage.getItem("football_guess_streak") || "0", 10);
      const savedBest = parseInt(localStorage.getItem("football_guess_best_streak") || "0", 10);
      const savedScore = parseInt(localStorage.getItem("football_guess_total_score") || "0", 10);
      const savedPlayed = parseInt(localStorage.getItem("football_guess_played") || "0", 10);
      const savedWon = parseInt(localStorage.getItem("football_guess_won") || "0", 10);

      setStats({
        gamesPlayed: savedPlayed,
        gamesWon: savedWon,
        streak: savedStreak,
        bestStreak: savedBest,
        totalScore: savedScore,
      });
    } catch {}
  }, []);

  // Davet linki (?oda=AB12) veya yarım kalan 1v1 maç varsa aç
  useEffect(() => {
    if (!MULTIPLAYER_ENABLED) return;

    const oda = new URLSearchParams(window.location.search).get("oda");
    if (oda) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- adres yalnızca tarayıcıda okunabilir
      setUrlRoomCode(oda.toUpperCase());
      setIsMultiplayerOpen(true);
      // Sayfa yenilenince davet penceresi tekrar açılmasın
      window.history.replaceState(null, "", window.location.pathname);
      return;
    }

    const restoreMatch = async () => {
      try {
        const saved = JSON.parse(localStorage.getItem("mp_active_session") || "null");
        if (!saved?.code || !saved?.playerId) return;
        const res = await fetch(
          `/api/room?code=${encodeURIComponent(saved.code)}&playerId=${encodeURIComponent(saved.playerId)}`,
          { cache: "no-store" }
        );
        const room: MultiplayerRoom | undefined = res.ok ? (await res.json()).room : undefined;
        if (room && room.status !== "GAME_OVER") {
          setMultiplayerRoom(room);
          setMyPlayerId(saved.playerId);
          setView("MULTIPLAYER");
        } else {
          localStorage.removeItem("mp_active_session");
        }
      } catch {}
    };
    restoreMatch();
  }, []);

  // Yeni futbolcu seçimi
  const pickNewPlayer = useCallback(
    (
      currentPlayed: string[],
      diff: Difficulty = difficulty,
      cat: Category = category
    ) => {
      const config = DIFFICULTY_CONFIGS[diff];
      const categoryPool = getPool(cat, diff);
      let pool = categoryPool.filter((p) => !currentPlayed.includes(p.id));

      if (pool.length === 0) {
        pool = categoryPool;
        currentPlayed = [];
      }
      const randomIndex = Math.floor(Math.random() * pool.length);
      const chosen = pool[randomIndex];

      if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
      setTargetPlayer(chosen);
      setPlayedIds([...currentPlayed, chosen.id]);
      setGuesses([]);
      setRevealedClubCount(config.initialRevealedClubs);
      setGameState("PLAYING");
      setIsModalOpen(false);

      // Jokerleri Sıfırla
      setExtraClubUsed(false);
      setJerseyUsed(false);
      setTrophyUsed(false);
    },
    [difficulty, category]
  );

  // Ana Menüden Oyunu Başlatma
  const handleStartGame = (diff: Difficulty, cat: Category) => {
    soundManager.unlock();
    soundManager.startMusic();
    soundManager.playGameStart();
    setDifficulty(diff);
    setCategory(cat);
    try {
      localStorage.setItem("football_guess_diff", diff);
      localStorage.setItem("football_guess_cat", cat);
    } catch {}
    abandonOpenRound();
    pickNewPlayer([], diff, cat);
    setView("GAME");
  };

  // Canlı 1v1 Maç Başlatma / Ayrılma
  const handleStartMultiplayerMatch = (room: MultiplayerRoom, playerId: string) => {
    soundManager.unlock();
    soundManager.startMusic();
    setMultiplayerRoom(room);
    setMyPlayerId(playerId);
    setIsMultiplayerOpen(false);
    setView("MULTIPLAYER");
  };

  const handleLeaveMultiplayerMatch = () => {
    setMultiplayerRoom(null);
    setMyPlayerId(null);
    setUrlRoomCode("");
    setView("MENU");
  };

  const toggleSound = () => {
    soundManager.unlock();
    const nextVal = !soundEnabled;
    setSoundEnabled(nextVal);
    soundManager.enabled = nextVal;
    try {
      localStorage.setItem("football_guess_sound", nextVal ? "1" : "0");
    } catch {}
    if (nextVal) {
      soundManager.startMusic();
      soundManager.playReveal(); // Ses açıldığında anında test sesi çalar
    } else {
      soundManager.stopMusic();
    }
  };

  const handleGuess = (guessedPlayer: Player) => {
    if (!targetPlayer || gameState !== "PLAYING") return;

    const isCorrect = guessedPlayer.id === targetPlayer.id;
    const newAttemptNumber = guesses.length + 1;

    const newGuess: GuessResult = {
      player: guessedPlayer,
      isCorrect,
      attemptNumber: newAttemptNumber,
    };

    const nextGuesses = [...guesses, newGuess];
    setGuesses(nextGuesses);

    if (isCorrect) {
      soundManager.playCorrect();
      setGameState("WON");

      const earned = getRoundScore(difficulty, newAttemptNumber, jokersUsed);
      const newScore = stats.totalScore + earned;
      const newStreak = stats.streak + 1;
      const newBest = Math.max(stats.bestStreak, newStreak);
      const newPlayed = stats.gamesPlayed + 1;
      const newWon = stats.gamesWon + 1;

      const newStats = {
        gamesPlayed: newPlayed,
        gamesWon: newWon,
        streak: newStreak,
        bestStreak: newBest,
        totalScore: newScore,
      };
      setStats(newStats);

      try {
        localStorage.setItem("football_guess_streak", newStreak.toString());
        localStorage.setItem("football_guess_best_streak", newBest.toString());
        localStorage.setItem("football_guess_total_score", newScore.toString());
        localStorage.setItem("football_guess_played", newPlayed.toString());
        localStorage.setItem("football_guess_won", newWon.toString());
      } catch {}

      setRevealedClubCount(targetPlayer.career.length);
      openResultAfter(500);
    } else {
      soundManager.playWrong();
      setRevealedClubCount((prev) =>
        Math.min(prev + 1, targetPlayer.career.length)
      );

      if (newAttemptNumber >= activeConfig.maxAttempts) {
        soundManager.playGameOver();
        setGameState("LOST");
        const newPlayed = stats.gamesPlayed + 1;
        const newStats = {
          ...stats,
          gamesPlayed: newPlayed,
          streak: 0,
        };
        setStats(newStats);

        try {
          localStorage.setItem("football_guess_streak", "0");
          localStorage.setItem("football_guess_played", newPlayed.toString());
        } catch {}

        setRevealedClubCount(targetPlayer.career.length);
        openResultAfter(600);
      }
    }
  };

  const handleSkip = () => {
    if (!targetPlayer || gameState !== "PLAYING") return;

    soundManager.playReveal();
    const newAttemptNumber = guesses.length + 1;

    setRevealedClubCount((prev) =>
      Math.min(prev + 1, targetPlayer.career.length)
    );

    const dummyPlayer: Player = {
      id: `pas-${newAttemptNumber}`,
      name: "Pas Geçildi",
      nationality: "İpucu",
      flag: "▫️",
      position: "Orta Saha",
      birthYear: 2000,
      currentStatus: "İpucu",
      career: [],
    };

    const nextGuesses = [
      ...guesses,
      {
        player: dummyPlayer,
        isCorrect: false,
        attemptNumber: newAttemptNumber,
      },
    ];
    setGuesses(nextGuesses);
    // Not: Pas butonuna basıldığında oyun doğrudan bitmez; kullanıcı açılan son ipucuyla
    // son tahmin hakkını kullanabilir. Oyun sadece o tahmin de yanlış olursa sonlanır.
  };

  // Pes Et / Cevabı Göster
  const handleGiveUp = () => {
    if (!targetPlayer || gameState !== "PLAYING") return;

    soundManager.playGameOver();
    setGameState("LOST");
    const newPlayed = stats.gamesPlayed + 1;
    const newStats = {
      ...stats,
      gamesPlayed: newPlayed,
      streak: 0,
    };
    setStats(newStats);

    try {
      localStorage.setItem("football_guess_streak", "0");
      localStorage.setItem("football_guess_played", newPlayed.toString());
    } catch {}

    setRevealedClubCount(targetPlayer.career.length);
    setIsModalOpen(true);
  };

  // ⚡ Joker 1: Ekstra Kulüp Aç (Hak Harcamadan)
  const handleUseExtraClub = () => {
    if (!targetPlayer || gameState !== "PLAYING" || extraClubUsed) return;
    if (revealedClubCount >= targetPlayer.career.length) return;
    soundManager.playJoker();
    setRevealedClubCount((prev) => Math.min(prev + 1, targetPlayer.career.length));
    setExtraClubUsed(true);
  };

  // ⚡ Joker 2: Forma Numarası Öğren
  const handleUseJerseyNumber = () => {
    if (!targetPlayer || gameState !== "PLAYING" || jerseyUsed) return;
    soundManager.playJoker();
    setJerseyUsed(true);
  };

  // ⚡ Joker 3: Kupa & Kariyer İpucu Aç
  const handleUseTrophyHint = () => {
    if (!targetPlayer || gameState !== "PLAYING" || trophyUsed) return;
    soundManager.playJoker();
    setTrophyUsed(true);
  };

  const guessedPlayerIds = useMemo(
    () => guesses.map((g) => g.player.id),
    [guesses]
  );

  const remainingAttempts = Math.max(0, activeConfig.maxAttempts - guesses.length);
  const isLastChance = gameState === "PLAYING" && remainingAttempts === 0;

  // 0. CANLI 1v1 MULTIPLAYER GÖRÜNÜMÜ
  if (view === "MULTIPLAYER" && multiplayerRoom && myPlayerId) {
    return (
      <main className={ui.page}>
        <MultiplayerMatch
          initialRoom={multiplayerRoom}
          myPlayerId={myPlayerId}
          onLeaveMatch={handleLeaveMultiplayerMatch}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
        />
      </main>
    );
  }

  // 1. ANA MENÜ GÖRÜNÜMÜ
  if (view === "MENU") {
    return (
      <>
        <MainMenu
          onStartGame={handleStartGame}
          onOpenMultiplayer={MULTIPLAYER_ENABLED ? () => setIsMultiplayerOpen(true) : undefined}
          onStartDaily={() => {
            soundManager.unlock();
            soundManager.startMusic();
            setView("DAILY");
          }}
          onOpenDailyResult={() => {
            const info = getDailyChallengeInfo();
            const result = getDailyStorage(info.dateStr);
            const dailyStats = getDailyStats();
            if (result) {
              setDailyModalData({ result, stats: dailyStats, player: info.player });
              setIsDailyResultModalOpen(true);
            } else {
              setView("DAILY");
            }
          }}
          stats={stats}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        {isMultiplayerOpen && (
          <MultiplayerModal
            onClose={() => setIsMultiplayerOpen(false)}
            onStartMatch={handleStartMultiplayerMatch}
            initialCode={urlRoomCode}
          />
        )}
        {dailyModalData && (
          <DailyResultModal
            isOpen={isDailyResultModalOpen}
            result={dailyModalData.result}
            stats={dailyModalData.stats}
            player={dailyModalData.player}
            onClose={() => setIsDailyResultModalOpen(false)}
            onGoMenu={() => {
              setIsDailyResultModalOpen(false);
              setView("MENU");
            }}
            onPlayRegularGame={() => {
              setIsDailyResultModalOpen(false);
              handleStartGame(difficulty, category);
            }}
          />
        )}
      </>
    );
  }

  // 2. GÜNÜN FUTBOLCUSU (DAILY CHALLENGE) GÖRÜNÜMÜ
  if (view === "DAILY") {
    return (
      <DailyGameView
        onBackToMenu={() => setView("MENU")}
        onPlayRegularGame={() => handleStartGame(difficulty, category)}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  // 2. OYUN GÖRÜNÜMÜ
  if (!targetPlayer) {
    return (
      <div className={s.loading}>
        {t("yükleniyor...")}
      </div>
    );
  }

  return (
    <main className={ui.page}>
      <TopBar
        backLabel={t("Menü")}
        onBack={() => setView("MENU")}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        theme={theme}
        onToggleTheme={toggleTheme}
      >
        <span className={bar.score}>
          {t("{n} p", { n: stats.totalScore })}
          <span className={bar.streak}>
            <Flame size={16} aria-hidden="true" />
            {stats.streak}
          </span>
        </span>
      </TopBar>

      <div className={ui.desk}>
        <section className={s.status}>
          <Polaroid
            key={targetPlayer.id}
            player={targetPlayer}
            open={gameState !== "PLAYING"}
            className={s.mugshot}
          />
          <div className={s.statusText}>
            <h2 className={s.name}>
              {gameState === "PLAYING" ? t("Gizemli Futbolcu") : targetPlayer.name}
            </h2>
            <p className={s.meta}>
              <span>{t(difficulty)}</span>
              <span>
                {category === "SUPER_LIG"
                  ? t("Süper Lig")
                  : category === "WORLD"
                  ? t("Dünya & Avrupa")
                  : t("Tüm Oyuncular")}
              </span>
            </p>
            <button
              type="button"
              className={s.skip}
              onClick={handleNewPlayer}
              title={
                hasOpenRound
                  ? t("Bu tur kayıp sayılır ve serin sıfırlanır")
                  : t("Farklı bir gizemli futbolcuya geç")
              }
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span aria-live="polite">{isConfirmingSkip ? t("Serin sıfırlanır, geç?") : t("Yeni Futbolcu")}</span>
            </button>
          </div>
        </section>

        <section>
          <CareerTimeline
            career={targetPlayer.career}
            revealedCount={revealedClubCount}
            isGameOver={gameState !== "PLAYING"}
            showLeague={activeConfig.showLeague}
            showYears={activeConfig.showYears}
          />
        </section>

        <div className={ui.aside}>
          <section className={`${ui.note} ${ui.raised}`}>
            <div className={s.tries}>
              <p>
                {gameState === "PLAYING"
                  ? isLastChance
                    ? t("Son tahmin hakkınız!")
                    : t("{n} tahmin hakkı kaldı", { n: remainingAttempts })
                  : gameState === "WON"
                  ? t("✓ Tebrikler, Doğru Tahmin!")
                  : t("✗ Bu tur tamamlandı")}
              </p>
              {isLastChance ? (
                <b className={s.last}>{t("SON HAK")}</b>
              ) : (
                <span className={s.dots}>
                  <span>{t("Hak:")}</span>
                  {Array.from({ length: activeConfig.maxAttempts }, (_, i) => (
                    <i key={i} data-used={i >= remainingAttempts} title={t("{n}. Hak", { n: i + 1 })} />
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
                isLastChance={isLastChance}
                canSkip={
                  gameState === "PLAYING" &&
                  guesses.length < activeConfig.maxAttempts
                }
              />
            ) : (
              <>
                <h3 className={ui.title}>{targetPlayer.name}</h3>
                <p className={s.about}>
                  {d(targetPlayer.position)} • {d(targetPlayer.nationality)} {targetPlayer.flag} ({d(targetPlayer.currentStatus)})
                </p>
                <div className={ui.row}>
                  <button
                    type="button"
                    className={ui.btn}
                    onClick={() => pickNewPlayer(playedIds, difficulty, category)}
                  >
                    {t("Sıradaki")}
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`${ui.btn} ${ui.alt}`}
                    onClick={() => setIsModalOpen(true)}
                    title={t("Detaylı sonuç kartını aç")}
                  >
                    {t("Detay")}
                  </button>
                </div>
              </>
            )}
          </section>

          {gameState === "PLAYING" &&
            (difficulty === "EFSANE" ? (
              <p className={s.banner}>
                {t("Efsane Mod: Bu seviyede taktiksel jokerler ve ipuçları kapalıdır!")}
              </p>
            ) : (
              <JokerConsole
                difficulty={difficulty}
                cost={getJokerCost(difficulty)}
                disabled={gameState !== "PLAYING"}
                canRevealClub={revealedClubCount < targetPlayer.career.length}
                onUseExtraClub={handleUseExtraClub}
                onUseJerseyNumber={handleUseJerseyNumber}
                onUseTrophyHint={handleUseTrophyHint}
                extraClubUsed={extraClubUsed}
                jerseyUsed={jerseyUsed}
                trophyUsed={trophyUsed}
                hasJerseyNumber={getPlayerJerseyNumber(targetPlayer) !== null}
                jerseyNumber={getPlayerJerseyNumber(targetPlayer)}
                birthYear={targetPlayer.birthYear}
                revealedTrophyHint={
                  trophyUsed
                    ? hint(targetPlayer) ||
                      t("Kariyerinde {n} farklı kulüpte forma giydi ve {country} milli takımında oynadı.", {
                        n: targetPlayer.career.length,
                        country: d(targetPlayer.nationality),
                      })
                    : null
                }
              />
            ))}

          <HintCard
            player={targetPlayer}
            attemptCount={guesses.length}
            isGameOver={gameState !== "PLAYING"}
            difficulty={difficulty}
          />
        </div>

        <GuessHistory
          guesses={guesses}
          maxAttempts={activeConfig.maxAttempts}
          targetPlayer={targetPlayer}
          difficulty={difficulty}
        />
      </div>

      <ResultModal
        isOpen={isModalOpen}
        isWon={gameState === "WON"}
        player={targetPlayer}
        attemptsUsed={guesses.length}
        maxAttempts={activeConfig.maxAttempts}
        streak={stats.streak}
        score={gameState === "WON" ? getRoundScore(difficulty, guesses.length, jokersUsed) : 0}
        difficulty={difficulty}
        onNextRound={() => pickNewPlayer(playedIds, difficulty, category)}
        onClose={() => setIsModalOpen(false)}
        onGoMenu={() => {
          setIsModalOpen(false);
          setView("MENU");
        }}
      />
    </main>
  );
}
