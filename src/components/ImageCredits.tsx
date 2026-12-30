"use client";

import React from "react";
import { useLang } from "@/i18n";
import { X } from "lucide-react";
import { DialogShell } from "@/components/DialogShell";
import { COMMONS_LOGOS } from "@/data/commonsLogos";
import { getPlayerImageUrl } from "@/data/playerImages";
import { getCommonsPage } from "@/utils/imageSource";
import ui from "./ui.module.css";
import s from "./ImageCredits.module.css";

/** Açılan futbolcu fotoğrafının kaynağı */
export const PhotoCredit: React.FC<{ playerId: string }> = ({ playerId }) => {
  const { t } = useLang();
  const url = getPlayerImageUrl(playerId);
  if (!url || url.startsWith("/")) return null;
  const page = getCommonsPage(url);
  return (
    <p className={s.credit}>
      {t("Fotoğraf:")}{" "}
      <a href={page ?? "https://www.thesportsdb.com"} target="_blank" rel="noreferrer">
        {page ? "Wikimedia Commons" : "TheSportsDB"}
      </a>
    </p>
  );
};

const LOGOS = Object.entries(COMMONS_LOGOS)
  .map(([club, url]) => ({ club, page: getCommonsPage(url) }))
  .filter((x): x is { club: string; page: string } => x.page !== null)
  .sort((a, b) => a.club.localeCompare(b.club, "tr"));

export const ImageCredits: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t, d } = useLang();
  return (
  <DialogShell label={t("Görsel kaynakları")} onClose={onClose} className={ui.overlay}>
    <div className={ui.dialog}>
      <button type="button" onClick={onClose} aria-label={t("Kapat")} className={ui.close}>
        <X size={22} />
      </button>
      <h2 className={ui.title}>{t("Görsel kaynakları")}</h2>
      <div className={s.text}>
        <p>
          {t("Futbolcu fotoğraflarının çoğu Wikimedia Commons'tan, bir kısmı TheSportsDB'den gelir. Tur sonunda fotoğrafın yanındaki bağlantı, fotoğrafı çekeni ve lisansını gösterir.")}
        </p>
        <p>
          {t("Kulüp adları ve armaları ilgili kulüplerin markasıdır. Bu oyunun kulüplerle resmî bir bağı yoktur.")}
        </p>
      </div>
      <details className={s.list}>
        <summary>{t("Commons'tan alınan {n} kulüp logosu", { n: LOGOS.length })}</summary>
        <ul>
          {LOGOS.map(({ club, page }) => (
            <li key={club}>
              <a href={page} target="_blank" rel="noreferrer">{d(club)}</a>
            </li>
          ))}
        </ul>
      </details>
    </div>
  </DialogShell>
  );
};
