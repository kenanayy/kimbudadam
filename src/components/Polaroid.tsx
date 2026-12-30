"use client";

import React, { useState } from "react";
import { Player } from "@/types/player";
import { getPlayerImageUrl } from "@/data/playerImages";
import s from "./Polaroid.module.css";

interface PolaroidProps {
  /** Cevap gizliyken null verilebilir */
  player: Player | null;
  open: boolean;
  className?: string;
}

/** Aranan adamın fotoğrafı: cevap açılınca üstündeki "?" kâğıdı düşer */
export const Polaroid: React.FC<PolaroidProps> = ({ player, open, className = "" }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const shown = open ? player : null;
  const raw = shown ? getPlayerImageUrl(shown.id) || shown.image : undefined;
  const url = raw?.startsWith("/") ? `.${raw}` : raw;

  return (
    <div className={`${s.frame} ${className}`} data-open={Boolean(shown)}>
      <i className={s.pin} />
      <div className={s.photo}>
        {shown &&
          (url && url !== failedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- görseller Wikimedia'dan gelir
            <img
              src={url}
              alt={shown.name}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setFailedUrl(url)}
            />
          ) : (
            <span className={s.initials}>
              {shown.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
            </span>
          ))}
        <span className={s.cover} aria-hidden="true">?</span>
      </div>
    </div>
  );
};
