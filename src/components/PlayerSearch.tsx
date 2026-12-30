"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { useLang } from "@/i18n";
import { Player } from "@/types/player";
import { INDEXED_SEARCH_PLAYERS, normalizeForSearch } from "@/data/players";
import { X, SkipForward, Flag } from "lucide-react";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import ui from "./ui.module.css";
import s from "./game.module.css";

interface PlayerSearchProps {
  guessedPlayerIds: string[];
  disabled: boolean;
  onGuess: (player: Player) => void;
  onSkip?: () => void;
  canSkip?: boolean;
  onGiveUp?: () => void;
  isLastChance?: boolean;
}

export const PlayerSearch: React.FC<PlayerSearchProps> = ({
  guessedPlayerIds,
  disabled,
  onGuess,
  onSkip,
  canSkip = true,
  onGiveUp,
  isLastChance = false,
}) => {
  const { t, d } = useLang();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const guessedSet = useMemo(() => new Set(guessedPlayerIds), [guessedPlayerIds]);

  const filteredPlayers = useMemo(() => {
    const q = normalizeForSearch(query);
    if (!q) return [];

    const results: Player[] = [];
    const len = INDEXED_SEARCH_PLAYERS.length;

    for (let i = 0; i < len; i++) {
      const item = INDEXED_SEARCH_PLAYERS[i];
      if (!guessedSet.has(item.player.id) && item.searchKey.includes(q)) {
        results.push(item.player);
        if (results.length >= 6) break; // 🚀 Erken çıkış: 6 oyuncu bulunca döngüyü anında sonlandır
      }
    }

    return results;
  }, [guessedSet, query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (player: Player) => {
    onGuess(player);
    setQuery("");
    setSelectedIndex(0);
    setIsOpen(false);
    // Odak zaten arama kutusunda: liste öğeleri odağı almaz (onMouseDown)
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsOpen(true);
      setSelectedIndex((prev) =>
        prev < filteredPlayers.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredPlayers.length > 0) {
        const safeIdx =
          selectedIndex >= 0 && selectedIndex < filteredPlayers.length
            ? selectedIndex
            : 0;
        handleSelect(filteredPlayers[safeIdx]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className={s.search}>
      <div className={s.inputWrap}>
        <input
          ref={inputRef}
          type="text"
          className={ui.field}
          aria-label={t("Futbolcu ara")}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (query.trim().length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            disabled
              ? t("Tur tamamlandı")
              : isLastChance
              ? t("Son tahmininizi yapın...")
              : t("Futbolcu ara...")
          }
        />
        {query && !disabled && (
          <button
            type="button"
            className={s.clear}
            aria-label={t("Aramayı temizle")}
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            <X size={20} />
          </button>
        )}

        {isOpen && query.trim().length > 0 && !disabled && (
          <div ref={dropdownRef} className={s.results}>
            {filteredPlayers.length > 0 ? (
              filteredPlayers.map((player, idx) => (
                <button
                  key={player.id}
                  type="button"
                  className={s.result}
                  data-active={idx === selectedIndex}
                  // Odak arama kutusunda kalsın. Seçim yalnızca onClick ile yapılır:
                  // parmakla listeyi kaydırmak yanlışlıkla tahmin saymaz.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(player)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <PlayerAvatar player={player} />
                  <span className={s.resultText}>
                    <b>{player.name}</b>
                    {player.fullName && player.fullName !== player.name && <span> ({player.fullName})</span>}
                    <small>
                      {d(player.position)} • {d(player.currentStatus)}
                    </small>
                  </span>
                  <span className={s.pick}>{t("Seç")}</span>
                </button>
              ))
            ) : (
              <p className={s.empty}>{t("Eşleşen futbolcu bulunamadı")}</p>
            )}
          </div>
        )}
      </div>

      {!disabled && (canSkip || onGiveUp) && (
        <div className={ui.row}>
          {canSkip && (
            <button
              type="button"
              onClick={onSkip}
              className={ui.btn}
              title={t("1 hak kullanarak sıradaki kulübü veya ipucunu aç")}
              aria-label={t("Pas geç")}
            >
              <SkipForward size={18} aria-hidden="true" />
              {t("Pas")}
            </button>
          )}
          {onGiveUp && (
            <button
              type="button"
              onClick={onGiveUp}
              className={`${ui.btn} ${ui.alt}`}
              title={t("Turu sonlandır ve gizemli futbolcuyu gör")}
              aria-label={t("Pes et")}
            >
              <Flag size={18} aria-hidden="true" />
              {t("Pes Et")}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
