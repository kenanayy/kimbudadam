"use client";

import React, { useState } from "react";
import { useLang } from "@/i18n";
import { Player } from "@/types/player";
import { getPlayerImageUrl } from "@/data/playerImages";
import s from "./PlayerAvatar.module.css";

interface PlayerAvatarProps {
  player: Player;
}

/** Listelerdeki küçük vesikalık */
export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({ player }) => {
  const { d } = useLang();
  // Yüklenemeyen adres saklanır; oyuncu değişince hata kendiliğinden geçersiz olur
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const raw = getPlayerImageUrl(player.id) || player.image;
  const url = raw?.startsWith("/") ? `.${raw}` : raw;

  return (
    <span className={s.box}>
      {url && failedUrl !== url ? (
        // eslint-disable-next-line @next/next/no-img-element -- görseller Wikimedia'dan gelir
        <img
          src={url}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span>{player.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
      )}
      {player.flag && (
        <span className={s.flag} title={d(player.nationality)}>{player.flag}</span>
      )}
    </span>
  );
};
