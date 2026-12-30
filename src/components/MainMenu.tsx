"use client";

import React, { useState } from "react";
import { useLang, type TextKey } from "@/i18n";
import { LangButton } from "@/components/LangButton";
import { Difficulty, Category, GameStats } from "@/types/player";
import { DIFFICULTY_CONFIGS } from "@/data/difficulty";
import { getPool } from "@/utils/gameBalance";
import { ArrowRight, Flame, HelpCircle, Moon, Sun, Swords, Volume2, VolumeX, X } from "lucide-react";
import { EvidenceBoardHero } from "@/components/EvidenceBoardHero";
import bar from "./MenuBar.module.css";
import ui from "./ui.module.css";
import s from "./MainMenu.module.css";
import { ImageCredits } from "@/components/ImageCredits";
import { FEEDBACK_URL, FeedbackDialog } from "@/components/FeedbackDialog";
import { DialogShell } from "@/components/DialogShell";
import { soundManager } from "@/utils/sound";

interface MainMenuProps {
  onStartGame: (difficulty: Difficulty, category: Category) => void;
  onOpenMultiplayer?: () => void;
  onStartDaily: () => void;
  onOpenDailyResult: () => void;
  stats: GameStats;
  soundEnabled: boolean;
  onToggleSound: () => void;
  theme?: "light" | "dark";
  onToggleTheme?: () => void;
}

const DIFFICULTY_META: Record<Difficulty, { tier: TextKey; jokers: number; perk: TextKey; score: TextKey }> = {
  KOLAY: { tier: "BRONZ / ÇAYLAK", jokers: 3, perk: "1x Puan • Yıldız Oyuncular", score: "1x Skor" },
  ORTA: { tier: "GÜMÜŞ / STANDART", jokers: 2, perk: "2x Puan • Bilinen Oyuncular", score: "2x Skor" },
  ZOR: { tier: "ALTIN / USTA", jokers: 1, perk: "3x Puan • Yıllar Gizli", score: "3x Skor (Yıllar Gizli)" },
  EFSANE: { tier: "ELİT GURME", jokers: 0, perk: "8x Puan • Sıfır İpucu", score: "8x Skor (Sıfır İpucu)" },
};
const LEVELS: Difficulty[] = ["KOLAY", "ORTA", "ZOR", "EFSANE"];

const CATEGORIES: { id: Category; label: TextKey; tag: TextKey; subtitle: TextKey; count: TextKey }[] = [
  { id: "ALL", label: "Tüm Oyuncular", tag: "GLOBAL YILDIZLAR", subtitle: "Dünya Çapında Efsaneler", count: "{n} Yıldız" },
  { id: "SUPER_LIG", label: "Süper Lig", tag: "TÜRKİYE LİGİ", subtitle: "Süper Lig Yıldızları", count: "{n} Oyuncu" },
  { id: "WORLD", label: "Dünya & Avrupa", tag: "5 BÜYÜK LİG", subtitle: "Avrupa Devleri & Dünya", count: "{n} Dev" },
];

const RULES: { head?: TextKey; text: TextKey }[] = [
  { text: "Oyun başladığında futbolcunun kariyerindeki ilk kulüp açılır. Sonraki kulüpler kilitlidir." },
  { text: "Arama kutusuna futbolcunun adını yazarak tahmin yap. Listeden seçimini onayla." },
  { text: "Her yanlış tahminde sıradaki kulüp açılır. Ayrıca sırasıyla Mevki, Uyruk ve Yaş ipuçları görünür." },
  { text: "Zorluk arttıkça daha az bilinen futbolcular sorulur. Zor modda transfer yılları da gizlidir ama kazandığında 3 katı puan kazanırsın!" },
  {
    head: "Kademeli Joker Dağılımı:",
    text: "Kolay modda 3 jokerin hepsi (+1 Kulüp, Forma No, Kupa & Başarı), Orta modda 2 joker (+1 Kulüp, Forma No), Zor modda sadece 1 joker (Forma No) yer alır. Kullandığın her joker puanını biraz düşürür.",
  },
  {
    head: "Efsane (Gurme) Modu:",
    text: "Sadece 3 hakkın vardır. Ligler, kademeli ipuçları ve jokerler tamamen kapalıdır. Kazanırsan tam 8 katı (8x) puan kazanırsın!",
  },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  onStartGame,
  onOpenMultiplayer,
  onStartDaily,
  onOpenDailyResult,
  stats,
  soundEnabled,
  onToggleSound,
  theme = "light",
  onToggleTheme,
}) => {
  const { t } = useLang();
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<Difficulty>("ORTA");
  const [selectedCategory, setSelectedCategory] = useState<Category>("ALL");
  const [showHowToPlay, setShowHowToPlay] = useState<boolean>(false);

  const [showCredits, setShowCredits] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
      : 0;

  // Oyuncu sayısı seçilen zorluğa göre değişir
  const counts: Record<Category, number> = {
    ALL: getPool("ALL", selectedDifficulty).length,
    SUPER_LIG: getPool("SUPER_LIG", selectedDifficulty).length,
    WORLD: getPool("WORLD", selectedDifficulty).length,
  };

  return (
    <div className={ui.page}>
      <header className={bar.bar}>
        <span className={bar.name}>{t("Kariyer & Transfer Bulmaca")}</span>
        <div className={bar.tools}>
          <span className={bar.score}>
            {t("{n} p", { n: stats.totalScore })}
            <span className={bar.streak}>
              <Flame size={16} aria-hidden="true" />
              {stats.streak}
            </span>
          </span>
          <button
            type="button"
            aria-label={t("Nasıl oynanır?")}
            className={bar.tool}
            onClick={() => {
              soundManager.playClick();
              setShowHowToPlay(true);
            }}
          >
            <HelpCircle size={20} />
            <span className={bar.label}>{t("Nasıl Oynanır?")}</span>
          </button>
          <LangButton />
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className={bar.tool}
              title={theme === "dark" ? t("Aydınlık Moda Geç") : t("Karanlık Moda Geç")}
            >
              {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            className={bar.tool}
            title={soundEnabled ? t("Sesi Kapat") : t("Sesi Aç")}
          >
            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
        </div>
      </header>

      {/* Ana Gövde */}
      <main>
        <EvidenceBoardHero onStartDaily={onStartDaily} onOpenDailyResult={onOpenDailyResult} />

        <div className={s.desk}>
          <section className={`${ui.sheet} ${s.leagues}`} aria-labelledby="lig-baslik">
            <div className={ui.head}>
              <h2 id="lig-baslik" className={ui.title}>{t("Lig & Kart Paketi Filtresi")}</h2>
              <span className={ui.small}>{t("{n} oyuncu hazır", { n: counts[selectedCategory] })}</span>
            </div>
            <div className={s.options}>
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={s.option}
                    aria-pressed={isSelected}
                    onClick={() => {
                      soundManager.playClick();
                      setSelectedCategory(cat.id);
                    }}
                  >
                    <span className={s.main}>
                      <b>{t(cat.label)}</b>
                      <span className={s.sub}>{t(cat.subtitle)}</span>
                      <span className={s.sub}>{t(cat.tag)}</span>
                    </span>
                    <span className={s.side}>
                      <b>{t(cat.count, { n: counts[cat.id] })}</b>
                      <span className={s.sub}>{isSelected ? t("Aktif") : t("Seç")}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className={`${ui.sheet} ${s.levels}`} aria-labelledby="zorluk-baslik">
            <div className={ui.head}>
              <h2 id="zorluk-baslik" className={ui.title}>{t("Zorluk & Kart Kademesi")}</h2>
              <span className={ui.small}>{t(DIFFICULTY_META[selectedDifficulty].score)}</span>
            </div>
            <div className={s.options}>
              {LEVELS.map((level) => {
                const cfg = DIFFICULTY_CONFIGS[level];
                const meta = DIFFICULTY_META[level];
                return (
                  <button
                    key={level}
                    type="button"
                    className={s.option}
                    aria-pressed={selectedDifficulty === level}
                    onClick={() => {
                      soundManager.playClick();
                      setSelectedDifficulty(level);
                    }}
                  >
                    <span className={s.main}>
                      <b>{t(cfg.label)}</b>
                      <span className={s.sub}>{t(meta.tier)}</span>
                    </span>
                    <span className={s.side}>
                      <b>
                        {meta.jokers === 1
                          ? t("{n} Hak, 1 Joker", { n: cfg.maxAttempts })
                          : t("{n} Hak, {jokers} Joker", { n: cfg.maxAttempts, jokers: meta.jokers })}
                      </b>
                      <span className={s.sub}>{t(meta.perk)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className={s.actions}>
            <button
              type="button"
              className={s.start}
              onClick={() => onStartGame(selectedDifficulty, selectedCategory)}
            >
              <span>{t("OYUNU BAŞLAT")}</span>
              <ArrowRight aria-hidden="true" />
            </button>

            {onOpenMultiplayer && (
              <button
                type="button"
                className={s.versus}
                onClick={() => {
                  soundManager.playClick();
                  onOpenMultiplayer();
                }}
              >
                <Swords size={26} aria-hidden="true" />
                <span>
                  <b>{t("CANLI 1v1 DERBİ")}</b>
                  <span>{t("(ARKADAŞINA MEYDAN OKU)")}</span>
                </span>
              </button>
            )}
          </div>

          <section className={s.record} aria-labelledby="karne-baslik">
            <h2 id="karne-baslik" className={ui.title}>{t("Kariyer Karnen")}</h2>
            <p>{t("{n} Maç Oynandı", { n: stats.gamesPlayed })}</p>
            <dl>
              <div><dt>{t("Toplam")}</dt><dd>{stats.totalScore}</dd></div>
              <div><dt>{t("Seri")}</dt><dd>{stats.streak}</dd></div>
              <div><dt>{t("En İyi")}</dt><dd>{stats.bestStreak}</dd></div>
              <div><dt>{t("Başarı")}</dt><dd>{t("%{n}", { n: winRate })}</dd></div>
            </dl>
          </section>
        </div>
      </main>

      <footer className={s.footer}>
        <span>{t("Kim Bu Adam? • Transfer ve Kariyer Tahmin Oyunu")}</span>
        {FEEDBACK_URL && (
          <button type="button" onClick={() => setShowFeedback(true)}>{t("Şikayet & Öneri")}</button>
        )}
        <button type="button" onClick={() => setShowCredits(true)}>{t("Görsel kaynakları")}</button>
      </footer>

      {showFeedback && <FeedbackDialog onClose={() => setShowFeedback(false)} />}
      {showCredits && <ImageCredits onClose={() => setShowCredits(false)} />}

      {showHowToPlay && (
        <DialogShell label={t("Nasıl oynanır?")} onClose={() => setShowHowToPlay(false)} className={ui.overlay}>
          <div className={ui.dialog}>
            <button
              type="button"
              className={ui.close}
              onClick={() => setShowHowToPlay(false)}
              aria-label={t("Kapat")}
            >
              <X size={22} />
            </button>
            <h2 className={ui.title}>{t("Nasıl Oynanır?")}</h2>
            <ol className={s.rules}>
              {RULES.map((rule, i) => (
                <li key={i}>
                  <p>
                    {rule.head && <strong>{t(rule.head)} </strong>}
                    {t(rule.text)}
                  </p>
                </li>
              ))}
            </ol>
            <button type="button" className={`${ui.btn} ${ui.wide}`} onClick={() => setShowHowToPlay(false)}>
              {t("Anladım")}
            </button>
          </div>
        </DialogShell>
      )}
    </div>
  );
};
