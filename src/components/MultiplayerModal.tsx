"use client";

import React, { useState, useEffect } from "react";
import { useLang } from "@/i18n";
import { X, Copy, Check, ArrowRight, Share2, Loader2 } from "lucide-react";
import { MultiplayerRoom } from "@/types/multiplayer";
import { DialogShell } from "@/components/DialogShell";
import { soundManager } from "@/utils/sound";
import ui from "./ui.module.css";
import s from "./MultiplayerModal.module.css";

// Yalnızca açıkken çizilmelidir: {isOpen && <MultiplayerModal ... />}
interface MultiplayerModalProps {
  onClose: () => void;
  onStartMatch: (room: MultiplayerRoom, myPlayerId: string) => void;
  initialCode?: string;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  onClose,
  onStartMatch,
  initialCode = "",
}) => {
  const { t, server, lang } = useLang();
  const [activeTab, setActiveTab] = useState<"CREATE" | "JOIN">(
    initialCode ? "JOIN" : "CREATE"
  );
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem("mp_player_name") || t("Oyuncu");
    } catch {
      return t("Oyuncu");
    }
  });
  const [joinCode, setJoinCode] = useState<string>(initialCode.toUpperCase());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Oluşturulan odanın bekleme durumu
  const [createdRoom, setCreatedRoom] = useState<MultiplayerRoom | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);

  // Oda kurucusu için 2. oyuncuyu bekleme döngüsü (Polling)
  useEffect(() => {
    if (!createdRoom || !myPlayerId) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/room?code=${createdRoom.code}&playerId=${myPlayerId}&_t=${Date.now()}`,
          {
            cache: "no-store",
            headers: { "Cache-Control": "no-cache" },
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.room) {
          // Eğer 2. oyuncu katıldıysa maçı başlat!
          if (data.room.guest && data.room.status !== "WAITING") {
            soundManager.playGameStart();
            onStartMatch(data.room, myPlayerId);
            clearInterval(interval);
          }
        }
      } catch {}
    }, 800);

    return () => clearInterval(interval);
  }, [createdRoom, myPlayerId, onStartMatch]);

  // Kurulan odadan vazgeçilirse oda silinsin
  const handleClose = () => {
    if (createdRoom && myPlayerId) {
      fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "leave", code: createdRoom.code, playerId: myPlayerId }),
        keepalive: true,
      }).catch(() => {});
    }
    onClose();
  };

  const savePlayerName = (name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem("mp_player_name", name);
    } catch {}
  };

  // 1. Oda Oluştur
  const handleCreateRoom = async () => {
    setError(null);
    setLoading(true);
    soundManager.playClick();

    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          hostName: playerName.trim() || t("1. Oyuncu"),
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error ? server(data.error) : t("Oda oluşturulamadı"));
        setLoading(false);
        return;
      }

      setCreatedRoom(data.room);
      setMyPlayerId(data.playerId);
      setLoading(false);
    } catch {
      setError(t("Bağlantı hatası oluştu!"));
      setLoading(false);
    }
  };

  // 2. Odaya Katıl
  const handleJoinRoom = async () => {
    if (!joinCode.trim()) {
      setError(t("Lütfen 4 haneli oda kodunu girin!"));
      return;
    }

    setError(null);
    setLoading(true);
    soundManager.playClick();

    try {
      const res = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "join",
          code: joinCode.trim().toUpperCase(),
          guestName: playerName.trim() || t("2. Oyuncu"),
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error ? server(data.error) : t("Odaya katılınamadı"));
        setLoading(false);
        return;
      }

      soundManager.playGameStart();
      onStartMatch(data.room, data.playerId);
    } catch {
      setError(t("Odaya bağlanırken hata oluştu!"));
      setLoading(false);
    }
  };

  const copyRoomCode = () => {
    if (!createdRoom) return;
    navigator.clipboard.writeText(createdRoom.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyInviteLink = () => {
    if (!createdRoom) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/?oda=${createdRoom.code}${lang === "en" ? "&lang=en" : ""}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const shareOnWhatsApp = () => {
    if (!createdRoom) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/?oda=${createdRoom.code}${lang === "en" ? "&lang=en" : ""}`;
    const text = encodeURIComponent(
      t("⚽ Kim Bu Adam? 1v1 Canlı Derbi maçına davet edildin!\nOda Kodu: {code}\nKatılmak için tıkla: {url}", {
        code: createdRoom.code,
        url,
      })
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  return (
    <DialogShell label={t("1v1 Hızlı Derbi")} onClose={handleClose} className={ui.overlay}>
      <div className={ui.dialog}>
        <button type="button" onClick={handleClose} aria-label={t("Kapat")} className={ui.close}>
          <X size={22} />
        </button>

        <h2 className={ui.title}>{t("1v1 Hızlı Derbi")}</h2>
        <p className={ui.small} style={{ margin: "4px 0 18px" }}>{t("CANLI MULTIPLAYER")}</p>

        {error && <p role="alert" className={ui.alert} style={{ marginBottom: 16 }}>{error}</p>}

        {createdRoom ? (
          <div className={ui.stack}>
            <div className={s.ticket}>
              <span>{t("Oda Kodun")}</span>
              <strong>{createdRoom.code}</strong>
              <p>{t("Arkadaşına bu kodu ver veya davet linkini paylaş!")}</p>
            </div>

            <div className={ui.row}>
              <button type="button" onClick={copyRoomCode} className={`${ui.btn} ${ui.alt}`}>
                {copiedCode ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                <span aria-live="polite">{copiedCode ? t("Kopyalandı!") : t("Kodu Kopyala")}</span>
              </button>
              <button type="button" onClick={copyInviteLink} className={`${ui.btn} ${ui.alt}`}>
                {copiedLink ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
                <span aria-live="polite">{copiedLink ? t("Link Alındı!") : t("Linki Kopyala")}</span>
              </button>
            </div>

            <button type="button" onClick={shareOnWhatsApp} className={`${ui.btn} ${ui.wide}`}>
              {t("WhatsApp ile Arkadaşını Çağır")}
              <ArrowRight size={18} aria-hidden="true" />
            </button>

            <p className={s.waiting}>
              <Loader2 size={18} className={s.spin} aria-hidden="true" />
              {t("Arkadaşının katılması bekleniyor...")}
            </p>
          </div>
        ) : (
          <div className={ui.stack}>
            <div>
              <label htmlFor="mp-player-name" className={ui.label}>{t("Oyuncu Adın / Lakabın")}</label>
              <input
                type="text"
                id="mp-player-name"
                className={ui.field}
                value={playerName}
                onChange={(e) => savePlayerName(e.target.value)}
                placeholder={t("Örn: Kenan")}
                maxLength={18}
              />
            </div>

            <div className={s.tabs}>
              <button
                type="button"
                aria-pressed={activeTab === "CREATE"}
                onClick={() => {
                  setError(null);
                  setActiveTab("CREATE");
                }}
              >
                {t("Oda Kur")}
              </button>
              <button
                type="button"
                aria-pressed={activeTab === "JOIN"}
                onClick={() => {
                  setError(null);
                  setActiveTab("JOIN");
                }}
              >
                {t("Odaya Katıl")}
              </button>
            </div>

            {activeTab === "CREATE" ? (
              <>
                <div className={ui.fact}>
                  <b>{t("5 Turluk Canlı Hızlı Maç")}</b>
                  <p>
                    {t("Futbolcunun tüm kariyer kulüpleri baştan sona tam açık gelir! En hızlı tahmin edip golleri atan maçı kazanır!")}
                  </p>
                </div>
                <button type="button" onClick={handleCreateRoom} disabled={loading} className={`${ui.btn} ${ui.wide}`}>
                  {loading ? t("Oda Kuruluyor...") : t("Odayı Oluştur")}
                  {loading ? <Loader2 size={18} className={s.spin} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
                </button>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="mp-room-code" className={ui.label}>{t("4 Haneli Oda Kodu")}</label>
                  <input
                    type="text"
                    id="mp-room-code"
                    className={`${ui.field} ${s.code}`}
                    autoCapitalize="characters"
                    autoComplete="off"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder={t("Örn: 1905 veya GOL1")}
                    maxLength={6}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleJoinRoom}
                  disabled={loading || !joinCode.trim()}
                  className={`${ui.btn} ${ui.wide}`}
                >
                  {loading ? t("Odaya Bağlanılıyor...") : t("Maça Katıl")}
                  {loading ? <Loader2 size={18} className={s.spin} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </DialogShell>
  );
};
