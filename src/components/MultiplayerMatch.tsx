"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useLang, type TextKey } from "@/i18n";
import { MultiplayerRoom } from "@/types/multiplayer";
import { Player } from "@/types/player";
import { CareerTimeline } from "@/components/CareerTimeline";
import { PlayerSearch } from "@/components/PlayerSearch";
import { Polaroid } from "@/components/Polaroid";
import { TopBar } from "@/components/TopBar";
import { soundManager } from "@/utils/sound";
import confetti from "canvas-confetti";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import ui from "./ui.module.css";
import g from "./game.module.css";
import bar from "./MenuBar.module.css";
import s from "./MultiplayerMatch.module.css";

// Sunucudan gelen duyurulardaki süs emojileri ekranda gösterilmez
const plain = (text: string) => text.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, "");

const REACTIONS: { emoji: string; label: TextKey }[] = [
  { emoji: "😂", label: "Kahkaha" },
  { emoji: "🤫", label: "Sus" },
  { emoji: "🔥", label: "Alev" },
  { emoji: "👀", label: "Gözler" },
  { emoji: "🤦‍♂️", label: "Eyvah" },
  { emoji: "🥶", label: "Buz" },
  { emoji: "⚽", label: "Gol" },
  { emoji: "👏", label: "Alkış" },
];

interface MultiplayerMatchProps {
  initialRoom: MultiplayerRoom;
  myPlayerId: string;
  onLeaveMatch: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

interface FloatingReaction {
  id: string;
  emoji: string;
  senderName: string;
  isMe: boolean;
  xPercent: number;
}

export const MultiplayerMatch: React.FC<MultiplayerMatchProps> = ({
  initialRoom,
  myPlayerId,
  onLeaveMatch,
  soundEnabled,
  onToggleSound,
}) => {
  const { t, d, server } = useLang();
  const [room, setRoom] = useState<MultiplayerRoom>(initialRoom);
  const [timeLeft, setTimeLeft] = useState<number>(45);
  const [serverTimeOffset, setServerTimeOffset] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  // Tahminler tura bağlı tutulur; yeni tura geçince liste kendiliğinden boşalır
  const [roundGuesses, setRoundGuesses] = useState<{ round: number; ids: string[] }>({
    round: 0,
    ids: [],
  });
  const guesses = roundGuesses.round === room.roundStartTime ? roundGuesses.ids : [];
  const [rematchRequested, setRematchRequested] = useState<boolean>(false);
  const [guessError, setGuessError] = useState<string | null>(null);
  const [dismissedGuessId, setDismissedGuessId] = useState<string | null>(null);

  // Canlı emoji reaksiyonları state ve ref'leri
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [reactionCooldown, setReactionCooldown] = useState<boolean>(false);

  const isHost = room.host.id === myPlayerId;
  const hasOpponentLeft = Boolean(room.leftRole && room.leftRole !== (isHost ? "host" : "guest"));
  const me = isHost ? room.host : room.guest;
  const opponent = isHost ? room.guest : room.host;

  // 🛡️ Hile korumalı: O anki gizemli futbolcunun kariyeri sunucudan anonim olarak gelir
  const currentCareer = useMemo(() => {
    return room.currentCareer || [];
  }, [room.currentCareer]);

  // Tur veya maç bittiğinde açılan resmi futbolcu bilgisi
  const revealedPlayer: Player | null = room.revealedPlayer || null;

  // Aktif oturumu sakla
  useEffect(() => {
    try {
      localStorage.setItem(
        "mp_active_session",
        JSON.stringify({ code: room.code, playerId: myPlayerId })
      );
    } catch {}
  }, [room.code, myPlayerId]);

  // Canlı polling döngüsü (700ms - Odayı sürekli senkronize eder)
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/room?code=${room.code}&playerId=${myPlayerId}&_t=${Date.now()}`,
          {
            cache: "no-store",
            headers: { "Cache-Control": "no-cache" },
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.serverTime) {
          setServerTimeOffset(data.serverTime - Date.now());
        }
        if (data.room) {
          setRoom(data.room);
          if (data.room.status === "PLAYING") {
            setRematchRequested(false);
          }
        }
      } catch {}
    }, 700);

    return () => clearInterval(interval);
  }, [room.code, myPlayerId]);

  // Rakip yanlış tahmin yaptığında canlı uyarı göster ve ses çal (Mind Games)
  const latestOpponentGuess = room.recentGuesses?.find((g) => g.playerId !== myPlayerId);
  const wrongGuess = latestOpponentGuess?.isCorrect === false ? latestOpponentGuess : null;
  const wrongGuessId = wrongGuess?.id;
  const opponentGuessFlash =
    wrongGuess && wrongGuess.id !== dismissedGuessId
      ? t('{name}: "{guess}" dedi', { name: wrongGuess.playerName, guess: wrongGuess.guessedPlayerName })
      : null;

  // Oda her sorguda yeniden geldiği için nesneye değil id'ye bağlanır; aksi halde
  // her sorgu zamanlayıcıyı iptal eder ve uyarı ekranda takılı kalır.
  useEffect(() => {
    if (!wrongGuessId) return;
    soundManager.playOpponentGuess();
    const timer = setTimeout(() => setDismissedGuessId(wrongGuessId), 4000);
    return () => clearTimeout(timer);
  }, [wrongGuessId]);

  // Rakipten canlı emoji geldiğinde ekranda uçur ve ses çal
  // (kendi emojimiz gönderirken zaten gösterilir)
  const reactionRef = React.useRef(room.latestReaction);
  useEffect(() => {
    reactionRef.current = room.latestReaction;
  }, [room.latestReaction]);

  const reactionId = room.latestReaction?.id;
  useEffect(() => {
    const reaction = reactionRef.current;
    if (!reactionId || !reaction || reaction.senderId === myPlayerId) return;

    soundManager.playReaction();
    const newReaction: FloatingReaction = {
      id: reaction.id,
      emoji: reaction.emoji,
      senderName: reaction.senderName,
      isMe: false,
      xPercent: 55 + Math.random() * 25,
    };
    setFloatingReactions((prev) => [
      ...prev.filter((r) => r.id !== newReaction.id).slice(-8),
      newReaction,
    ]);
    // Yeni emoji gelse de eskisi süresi dolunca kalksın diye iptal edilmez
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== newReaction.id));
    }, 2400);
  }, [reactionId, myPlayerId]);

  // Tur arası geri sayımı için saat
  useEffect(() => {
    if (!room.transitionAt) return;
    const interval = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(interval);
  }, [room.transitionAt]);

  // Canlı geri sayım sayacı (Sunucu zaman farkı senkronizasyonlu)
  useEffect(() => {
    if (room.status !== "PLAYING") return;

    const updateTimer = () => {
      const currentServerTime = Date.now() + serverTimeOffset;
      const elapsed = Math.floor((currentServerTime - room.roundStartTime) / 1000);
      const remaining = Math.max(0, room.roundDurationSeconds - elapsed);
      setTimeLeft(remaining);

      // Süre sıfırlandıysa sunucuyu hemen tetikle (senkronize et)
      if (remaining <= 0) {
        fetch(`/api/room?code=${room.code}&playerId=${myPlayerId}&_t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.room) setRoom(data.room);
          })
          .catch(() => {});
      }
    };

    updateTimer();
    const timerInterval = setInterval(updateTimer, 500);
    return () => clearInterval(timerInterval);
  }, [room.status, room.roundStartTime, room.roundDurationSeconds, room.code, myPlayerId, serverTimeOffset]);

  // Gol olduğunda veya maç bittiğinde konfeti patlat
  useEffect(() => {
    if (room.status === "ROUND_OVER" && room.roundWinnerId === myPlayerId) {
      soundManager.playCorrect();
      confetti({
        particleCount: 80,
        spread: 90,
        origin: { y: 0.6 },
        colors: ["#ffe469", "#e8392c", "#ffffff", "#1b1a17"],
      });
    } else if (room.status === "GAME_OVER") {
      soundManager.playGameOver();
      const myScore = me?.score || 0;
      const opScore = opponent?.score || 0;
      if (myScore >= opScore) {
        confetti({
          particleCount: 120,
          spread: 100,
          origin: { y: 0.5 },
          colors: ["#ffe469", "#e8392c", "#ffffff", "#1b1a17"],
        });
      }
    }
  }, [room.status, room.roundWinnerId, myPlayerId, me?.score, opponent?.score]);

  // 1. TAHMİN YAP
  const handleGuess = useCallback(
    async (player: Player) => {
      if (room.status !== "PLAYING") return;
      setGuessError(null);

      setRoundGuesses((prev) => ({
        round: room.roundStartTime,
        ids: prev.round === room.roundStartTime ? [...prev.ids, player.id] : [player.id],
      }));

      try {
        const res = await fetch("/api/room", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "guess",
            code: room.code,
            playerId: myPlayerId,
            guessedPlayerId: player.id,
          }),
        });

        const data = await res.json();
        if (data.room) {
          setRoom(data.room);
          if (!data.isCorrect) {
            soundManager.playWrong();
          }
        } else if (data.error) {
          // Serverless konteyner senkronizasyonunda 1 kez sessizce yeniden dene
          if (data.error.includes("Oda bulunamadı")) {
            try {
              await new Promise((r) => setTimeout(r, 350));
              const retryRes = await fetch("/api/room", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "guess",
                  code: room.code,
                  playerId: myPlayerId,
                  guessedPlayerId: player.id,
                }),
              });
              const retryData = await retryRes.json();
              if (retryData.room) {
                setRoom(retryData.room);
                if (!retryData.isCorrect) soundManager.playWrong();
                return;
              }
            } catch {}
          }
          setGuessError(server(data.error));
          setTimeout(() => setGuessError(null), 3500);
        }
      } catch {
        setGuessError(t("Bağlantı hatası oluştu, lütfen tekrar deneyin."));
        setTimeout(() => setGuessError(null), 3500);
      }
    },
    [room.code, room.status, room.roundStartTime, myPlayerId, t, server]
  );

  // 2. PAS GEÇ (+1 KULÜP AÇ)
  const handleSkip = useCallback(async () => {
    if (room.status !== "PLAYING") return;
    soundManager.playReveal();

    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "skip",
          code: room.code,
          playerId: myPlayerId,
        }),
      });

      const data = await res.json();
      if (data.room) {
        setRoom(data.room);
      }
    } catch {}
  }, [room.code, room.status, myPlayerId]);

  // 3. PES ET (TURU RAKİBİNE DEVRET)
  const handleGiveUp = useCallback(async () => {
    if (room.status !== "PLAYING") return;

    soundManager.playGameOver();

    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "forfeit",
          code: room.code,
          playerId: myPlayerId,
        }),
      });

      const data = await res.json();
      if (data.room) {
        setRoom(data.room);
      } else if (data.error) {
        if (data.error.includes("Oda bulunamadı")) {
          try {
            await new Promise((r) => setTimeout(r, 350));
            const retryRes = await fetch("/api/room", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "forfeit",
                code: room.code,
                playerId: myPlayerId,
              }),
            });
            const retryData = await retryRes.json();
            if (retryData.room) {
              setRoom(retryData.room);
              return;
            }
          } catch {}
        }
        setGuessError(server(data.error));
        setTimeout(() => setGuessError(null), 3000);
      }
    } catch {
      setGuessError(t("Pes etme işlemi gerçekleştirilemedi."));
      setTimeout(() => setGuessError(null), 3000);
    }
  }, [room.code, room.status, myPlayerId, t, server]);

  const handleExitMatch = () => {
    try {
      localStorage.removeItem("mp_active_session");
    } catch {}
    // keepalive: sayfa kapansa bile rakibe haber gitsin
    fetch("/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "leave", code: room.code, playerId: myPlayerId }),
      keepalive: true,
    }).catch(() => {});
    onLeaveMatch();
  };

  // 4. RÖVANŞ İSTE
  const handleRematch = async () => {
    setRematchRequested(true);
    soundManager.playClick();

    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rematch",
          code: room.code,
          playerId: myPlayerId,
        }),
      });

      const data = await res.json();
      if (data.room) {
        setRoom(data.room);
        if (data.room.status === "PLAYING") {
          setRematchRequested(false);
        }
      }
    } catch {}
  };

  // 4. CANLI EMOJİ REAKSİYONU GÖNDER
  const handleSendReaction = useCallback(
    async (emoji: string) => {
      if (reactionCooldown) return;
      setReactionCooldown(true);
      setTimeout(() => setReactionCooldown(false), 350);

      // Kendi ekranında anında parçacık uçur
      const localReaction: FloatingReaction = {
        id: "local_" + Math.random().toString(36).substring(2, 8),
        emoji,
        senderName: me?.name || t("Sen"),
        isMe: true,
        xPercent: 20 + Math.random() * 25,
      };
      soundManager.playReaction();
      setFloatingReactions((prev) => [...prev.slice(-8), localReaction]);
      setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((r) => r.id !== localReaction.id));
      }, 2400);

      try {
        const res = await fetch("/api/room", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reaction",
            code: room.code,
            playerId: myPlayerId,
            emoji,
          }),
        });
        const data = await res.json();
        if (data.room) {
          setRoom(data.room);
        }
      } catch {}
    },
    [reactionCooldown, room.code, myPlayerId, me?.name, t]
  );

  const isRoundWinner = room.roundWinnerId === myPlayerId;
  const isOpponentWinner = room.roundWinnerId && room.roundWinnerId !== myPlayerId;

  const transitionRemaining = room.transitionAt
    ? Math.max(1, Math.ceil((room.transitionAt - (nowMs + serverTimeOffset)) / 1000))
    : 1;

  const isPlaying = room.status === "PLAYING";
  const notice = opponentGuessFlash ?? (room.actionNotice ? server(plain(room.actionNotice)) : null);

  return (
    <>
      <TopBar
        backLabel={t("Ayrıl")}
        backTitle={t("Maçtan Çık")}
        onBack={handleExitMatch}
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
      >
        <span className={bar.score}>{t("Oda: {code}", { code: room.code })}</span>
      </TopBar>

      <div className={ui.desk}>
        <section className={`${s.board} ${ui.full}`} aria-label={t("CANLI 1v1 DERBİ")}>
          <div className={s.side}>
            <span className={s.score}>{me?.score || 0}</span>
            <div className={s.who}>
              <span>{t("Sen")}</span>
              <b>{me?.name || t("Sen")}</b>
              {me?.lastGuess && (
                <span className={s.said} title={me.lastGuess}>
                  {me.isCorrect ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                  &ldquo;{me.lastGuess}&rdquo;
                </span>
              )}
            </div>
          </div>

          <div className={s.clock} data-late={timeLeft <= 10}>
            <strong>{timeLeft}s</strong>
            <span>{t("TUR {n}/{total}", { n: room.currentRoundIndex + 1, total: room.roundsCount })}</span>
          </div>

          <div className={`${s.side} ${s.rival}`}>
            <span className={s.score}>{opponent?.score || 0}</span>
            <div className={s.who}>
              <span>{t("Rakip")}</span>
              <b>{opponent?.name || t("Rakip Bekleniyor")}</b>
              {opponent?.lastGuess && (
                <span className={s.said} title={opponent.lastGuess}>
                  {opponent.isCorrect ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                  &ldquo;{opponent.lastGuess}&rdquo;
                </span>
              )}
            </div>
          </div>

          <p className={s.ticker} data-flash={Boolean(opponentGuessFlash)} aria-live="polite">
            {opponentGuessFlash && <b>{t("Rakip Tahmini")}</b>}
            <span>{notice}</span>
            {opponentGuessFlash && <b>{t("Fırsat Sende")}</b>}
          </p>

          {!hasOpponentLeft && room.isOpponentAway && room.status !== "GAME_OVER" && (
            <p role="status" className={`${ui.alert} ${s.away}`}>
              {t("Rakibin bağlantısı koptu. Dönmesini bekleyebilir veya maçtan ayrılabilirsin.")}
            </p>
          )}
        </section>

        <div className={s.left}>
          <section className={`${g.status} ${isPlaying ? s.racing : ""}`}>
            <Polaroid
              key={room.roundStartTime}
              player={revealedPlayer}
              open={!isPlaying && Boolean(revealedPlayer)}
              className={g.mugshot}
            />
            <div className={g.statusText}>
              <h2 className={g.name}>
                {isPlaying || !revealedPlayer ? t("Gizemli Futbolcu") : revealedPlayer.name}
              </h2>
              <p className={g.meta}>{t("İlk doğru tahmin eden golü atar!")}</p>
              <p className={`${g.meta} ${s.mode}`}>{t("Maç Modu: Hızlı Tahmin")}</p>
            </div>
          </section>

          {/* 1v1'de tüm kulüpler baştan açık */}
          <CareerTimeline
            career={currentCareer}
            revealedCount={currentCareer.length}
            isGameOver={!isPlaying}
            showLeague={true}
          />
        </div>

        <div className={ui.aside}>
          <section className={`${ui.note} ${ui.raised}`}>
            {room.status === "STARTING" && (
              <>
                <p>{t("RAKİP BAĞLANDI")}</p>
                <h3 className={ui.title}>{t("1v1 Canlı Derbi Başlıyor!")}</h3>
                <p className={g.about}>
                  {room.actionNotice ? server(plain(room.actionNotice)) : t("Hazır ol! 1. tur birazdan başlıyor...")}
                </p>
                <p className={s.wait}>
                  <Loader2 size={18} className={s.spin} aria-hidden="true" /> {t("KULÜPLER AÇILIYOR...")}
                </p>
              </>
            )}

            {room.status === "ROUND_OVER" && (
              <>
                <h3 className={ui.title}>
                  {isRoundWinner
                    ? t("HARİKA GOL! GOLÜ SEN ATTIN!")
                    : isOpponentWinner
                    ? t("{name} GOLÜ ATTI!", { name: opponent?.name || t("Rakip") })
                    : t("SÜRE DOLDU! Bu turda gol çıkmadı.")}
                </h3>
                {revealedPlayer && (
                  <p className={g.about}>
                    <b>{revealedPlayer.name}</b>
                    <br />
                    {d(revealedPlayer.position)} • {d(revealedPlayer.nationality)} {revealedPlayer.flag} ({d(revealedPlayer.currentStatus)})
                  </p>
                )}
                <p className={s.wait}>
                  <Loader2 size={18} className={s.spin} aria-hidden="true" /> {t("Sıradaki tura geçiliyor ({n} sn)...", { n: transitionRemaining })}
                </p>
              </>
            )}

            {room.status === "GAME_OVER" && (
              <>
                <p>{t("MAÇ SONA ERDİ")}</p>
                <h3 className={ui.title}>{room.actionNotice ? server(plain(room.actionNotice)) : t("Maç Tamamlandı!")}</h3>
                <p className={g.about}>
                  {t("Final Skoru: {a} ({x}) - ({y}) {b}", {
                    a: room.host.name,
                    x: room.host.score,
                    y: room.guest?.score || 0,
                    b: room.guest?.name || t("Misafir"),
                  })}
                </p>
                <div className={ui.row}>
                  <button
                    type="button"
                    className={ui.btn}
                    onClick={handleRematch}
                    disabled={rematchRequested || hasOpponentLeft}
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    {hasOpponentLeft
                      ? t("Rakip Ayrıldı")
                      : rematchRequested
                      ? t("Rövanş İsteği Gönderildi ({n}/2)", { n: room.rematchVotes.length })
                      : t("Rövanş İste")}
                  </button>
                  <button type="button" className={`${ui.btn} ${ui.alt}`} onClick={handleExitMatch}>
                    {t("Menüye Dön")}
                  </button>
                </div>
              </>
            )}

            {isPlaying && (
              <>
                <p className={s.rule}>
                  <b>{t("En Hızlı Tahmin Eden Golü Atar")}</b>
                  <span>{t("Tüm kulüpler baştan açık!")}</span>
                </p>
                {guessError && <p role="alert" className={ui.alert} style={{ marginBottom: 12 }}>{guessError}</p>}
                <PlayerSearch
                  guessedPlayerIds={guesses}
                  disabled={!isPlaying}
                  onGuess={handleGuess}
                  onSkip={handleSkip}
                  onGiveUp={handleGiveUp}
                  canSkip={false}
                  isLastChance={false}
                />
              </>
            )}
          </section>

          {isPlaying && (
            <section className={ui.sheet}>
              <div className={ui.head}>
                <h3 className={ui.title}>{t("CANLI TAHMİN AKIŞI")}</h3>
                <span className={ui.small}>{t("Bu Tur: {n} deneme", { n: room.recentGuesses?.length || 0 })}</span>
              </div>
              {!room.recentGuesses || room.recentGuesses.length === 0 ? (
                <p className={ui.small}>
                  {t("Bu turda henüz kimse tahminde bulunmadı. Rakibinin yanlışlarını burada canlı göreceksin!")}
                </p>
              ) : (
                <ul className={s.feed}>
                  {room.recentGuesses.map((guess) => (
                    <li key={guess.id}>
                      {guess.isCorrect ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                      <span>
                        {guess.playerId === myPlayerId ? t("Sen") : guess.playerName}: <b>&ldquo;{guess.guessedPlayerName}&rdquo;</b>
                        {guess.isCorrect && ` ${t("Gol!")}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <section>
            <h3 className={s.reactTitle}>{t("Canlı Reaksiyon & Emoji Fırlat:")}</h3>
            <div className={s.reactions}>
              {REACTIONS.map(({ emoji, label }) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleSendReaction(emoji)}
                  disabled={reactionCooldown}
                  aria-label={t(label)}
                  title={t(label)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      <div className={s.air} aria-hidden="true">
        {floatingReactions.map((r) => (
          <div key={r.id} style={{ left: `${r.xPercent}%` }} className="animate-emoji-float">
            <span>{r.isMe ? t("Sen") : r.senderName}</span>
            {r.emoji}
          </div>
        ))}
      </div>
    </>
  );
};
