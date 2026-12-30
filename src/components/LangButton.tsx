"use client";

import React from "react";
import { setLang, useLang } from "@/i18n";
import { soundManager } from "@/utils/sound";
import bar from "./MenuBar.module.css";

/** Diğer dilin kısaltmasını gösterir; basınca o dile geçer */
export const LangButton: React.FC = () => {
  const { lang } = useLang();
  const next = lang === "tr" ? "en" : "tr";
  return (
    <button
      type="button"
      className={bar.tool}
      lang={next}
      title={next === "en" ? "English" : "Türkçe"}
      onClick={() => {
        soundManager.playClick();
        setLang(next);
      }}
    >
      {next.toUpperCase()}
    </button>
  );
};
