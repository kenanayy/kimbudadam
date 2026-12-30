"use client";

import React from "react";
import { useLang } from "@/i18n";
import { LangButton } from "@/components/LangButton";
import { ArrowLeft, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import bar from "./MenuBar.module.css";

interface TopBarProps {
  backLabel: string;
  backTitle?: string;
  onBack: () => void;
  /** Sağdaki puan, seri veya oda bilgisi */
  children?: React.ReactNode;
  soundEnabled: boolean;
  onToggleSound: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

/** Oyun, günlük mod ve 1v1 ekranlarının ortak üst çubuğu */
export const TopBar: React.FC<TopBarProps> = ({
  backLabel,
  backTitle,
  onBack,
  children,
  soundEnabled,
  onToggleSound,
  theme,
  onToggleTheme,
}) => {
  const { t } = useLang();
  return (
  <header className={bar.bar}>
    <div className={bar.lead}>
      <button type="button" className={bar.tool} onClick={onBack} title={backTitle}>
        <ArrowLeft size={20} aria-hidden="true" />
        <span>{backLabel}</span>
      </button>
      <span className={bar.brand}>{t("KİM BU ADAM?")}</span>
    </div>
    <div className={bar.tools}>
      {children}
      <LangButton />
      {onToggleTheme && (
        <button
          type="button"
          className={bar.tool}
          onClick={onToggleTheme}
          title={theme === "dark" ? t("Aydınlık Moda Geç") : t("Karanlık Moda Geç")}
        >
          {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      )}
      <button
        type="button"
        className={bar.tool}
        onClick={onToggleSound}
        title={soundEnabled ? t("Sesi Kapat") : t("Sesi Aç")}
      >
        {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>
    </div>
  </header>
  );
};
