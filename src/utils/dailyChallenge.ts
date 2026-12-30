import { SITE_URL } from "@/utils/siteUrl";
import { translate, type Lang } from "@/i18n";
import { getFame } from "@/data/fame";
import { PLAYERS, GUESSABLE_PLAYERS } from "@/data/players";
import { Player } from "@/types/player";
import { DailyGameResult, DailyStats, DailyChallengeInfo, DailyProgress } from "@/types/daily";

const DAILY_STORAGE_PREFIX = "football_guess_daily_";
const DAILY_STATS_KEY = "football_guess_daily_stats";

// Türkiye saati (UTC+3) ve gün hesaplaması
export function getTurkeyDate(customNow?: Date): {
  dateStr: string;
  dayNumber: number;
  nextMidnightMs: number;
} {
  const now = customNow || new Date();

  // YYYY-MM-DD biçimi (Türkiye zaman diliminde)
  const trFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const dateStr = trFormatter.format(now);

  // Gün Sayısı (#675 vb. - Başlangıç 1 Ocak 2025)
  const epoch = new Date("2025-01-01T00:00:00Z");
  const current = new Date(`${dateStr}T00:00:00Z`);
  const dayNumber = Math.max(
    1,
    Math.floor((current.getTime() - epoch.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  // Bir sonraki gece yarısına (00:00 TR) kalan milisaniye
  // Türkiye UTC+3 sabit saatindedir (DST yoktur)
  const nowUtc = now.getTime() + now.getTimezoneOffset() * 60000;
  const turkeyNow = new Date(nowUtc + 3 * 3600000);
  const turkeyTomorrow = new Date(turkeyNow);
  turkeyTomorrow.setHours(24, 0, 0, 0);
  const nextMidnightMs = Math.max(0, turkeyTomorrow.getTime() - turkeyNow.getTime());

  return {
    dateStr,
    dayNumber,
    nextMidnightMs,
  };
}

// Eski seçim yönteminin son 60 günü (28 Ekim - 27 Aralık 2026). Yeni takvim bu
// oyuncuları hemen tekrar sormasın ve 27 Aralık'ın oyuncusu değişmesin diye sabittir.
const LEGACY_LAST_DAY = 726;
const LEGACY_RECENT_IDS = [
  "jackson-muleka", "thierry-henry", "harvey-barnes", "stefan-posch",
  "jannik-vestergaard", "oscar-mingueza", "simon-banza", "marcelo-guedes",
  "federico-valverde", "jeffrey-gouweleeuw", "franck-honorat", "emmanuel-adebayor",
  "harry-winks", "artem-dovbyk", "marcelo-vieira", "sokol-cikalleshi",
  "raul-jimenez", "merih-demiral", "yankuba-minteh", "luis-suarez",
  "suat-kaya", "victor-osimhen", "nico-elvedi", "mehmet-topal",
  "vanja-milinkovic-savic", "fred-rodrigues", "tijjani-reijnders", "christian-norgaard",
  "enner-valencia", "facundo-buonanotte", "marco-carnesecchi", "pedro-porro",
  "ze-roberto", "francisco-trincao", "lewis-cook", "victor-nelsson",
  "lincoln-henrique", "lionel-messi", "rick-van-drongelen", "bernardo-silva",
  "nicolas-seiwald", "alexander-isak", "alassane-plea", "artem-dovbyk",
  "dani-vivian", "tim-kleindienst", "arthur-theate", "marcus-thuram",
  "duvan-zapata", "jason-denayer", "bradley-barcola", "dal-varesanovic",
  "rafa-silva", "roberto-gagliardini", "francisco-trincao", "roberto-baggio",
  "antonio-nusa", "alex-de-souza", "iago-aspas", "vitor-roque",
];

// Bir futbolcu bu kadar gün geçmeden yeniden günün futbolcusu olmaz
const NO_REPEAT_DAYS = 600;

// Hesaplanan günler: 0. eleman LEGACY_LAST_DAY + 1. gündür
const dailySchedule: number[] = [];
let playerHashes: number[] | null = null;
let dailyPool: Player[] | null = null;

function mixBits(value: number): number {
  let h = Math.imul(value ^ (value >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function hashText(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/**
 * Belirli bir günün futbolcusu (herkes için aynıdır).
 *
 * Her gün, son NO_REPEAT_DAYS günde sorulmamış oyuncular arasında o güne ait en
 * yüksek puanı alan seçilir. Puan listedeki sıraya değil oyuncunun id'sine bağlı
 * olduğundan listeye oyuncu eklemek takvimi baştan aşağı değiştirmez.
 */
export function getDailyPlayer(dayNumber: number): Player {
  if (dayNumber <= LEGACY_LAST_DAY) {
    const index = LEGACY_RECENT_IDS.length - 1 - (LEGACY_LAST_DAY - dayNumber);
    const legacyPlayer = PLAYERS.find((p) => p.id === LEGACY_RECENT_IDS[index]);
    return legacyPlayer ?? GUESSABLE_PLAYERS[mixBits(dayNumber) % GUESSABLE_PLAYERS.length];
  }

  // Yalnızca meraklısının bildiği futbolcular günlük modda sorulmaz
  const pool = (dailyPool ??= GUESSABLE_PLAYERS.filter((p) => getFame(p.id) <= 3));

  const hashes = (playerHashes ??= pool.map((p) => hashText(p.id)));
  const legacyIds = LEGACY_RECENT_IDS.map((id) => pool.findIndex((p) => p.id === id));
  const window = Math.min(NO_REPEAT_DAYS, Math.floor(pool.length * 0.75));

  while (dailySchedule.length < dayNumber - LEGACY_LAST_DAY) {
    const day = LEGACY_LAST_DAY + 1 + dailySchedule.length;
    const recent = new Set([...legacyIds, ...dailySchedule].slice(-window));
    const daySeed = mixBits(day);

    let best = -1;
    let bestScore = -1;
    for (let i = 0; i < pool.length; i++) {
      if (recent.has(i)) continue;
      const score = mixBits(hashes[i] ^ daySeed);
      if (score > bestScore) {
        best = i;
        bestScore = score;
      }
    }
    dailySchedule.push(best);
  }

  return pool[dailySchedule[dayNumber - LEGACY_LAST_DAY - 1]];
}

// Günün meydan okuması temel bilgilerini getir
export function getDailyChallengeInfo(): DailyChallengeInfo {
  const { dateStr, dayNumber, nextMidnightMs } = getTurkeyDate();
  const player = getDailyPlayer(dayNumber);
  return {
    dateStr,
    dayNumber,
    player,
    nextMidnightMs,
  };
}

// Bugünün kayıtlı sonucunu LocalStorage'dan al
export function getDailyStorage(dateStr: string): DailyGameResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${DAILY_STORAGE_PREFIX}${dateStr}`);
    if (!raw) return null;
    return JSON.parse(raw) as DailyGameResult;
  } catch {
    return null;
  }
}

// Bugünün sonucunu LocalStorage'a kaydet
export function saveDailyStorage(result: DailyGameResult): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      `${DAILY_STORAGE_PREFIX}${result.dateStr}`,
      JSON.stringify(result)
    );
  } catch {}
}

// Bitmemiş günlük oyun: sayfa yenilense de kullanılan haklar geri gelmez
const DAILY_PROGRESS_KEY = "football_guess_daily_progress";

export function getDailyProgress(dateStr: string): DailyProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const progress = JSON.parse(localStorage.getItem(DAILY_PROGRESS_KEY) || "null");
    return progress?.dateStr === dateStr && Array.isArray(progress.guesses) ? progress : null;
  } catch {
    return null;
  }
}

export function saveDailyProgress(progress: DailyProgress): void {
  try {
    localStorage.setItem(DAILY_PROGRESS_KEY, JSON.stringify(progress));
  } catch {}
}

// Günlük Mod İstatistiklerini getir
export function getDailyStats(): DailyStats {
  const defaultStats: DailyStats = {
    played: 0,
    won: 0,
    currentStreak: 0,
    maxStreak: 0,
    lastPlayedDate: "",
    guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
  };

  if (typeof window === "undefined") return defaultStats;
  try {
    const raw = localStorage.getItem(DAILY_STATS_KEY);
    if (!raw) return defaultStats;
    const parsed = JSON.parse(raw);
    return {
      ...defaultStats,
      ...parsed,
      guessDistribution: {
        ...defaultStats.guessDistribution,
        ...(parsed.guessDistribution || {}),
      },
    };
  } catch {
    return defaultStats;
  }
}

// Günlük Mod İstatistiklerini güncelle ve kaydet
export function recordDailyGame(
  isWon: boolean,
  attemptsUsed: number,
  dateStr: string
): DailyStats {
  const current = getDailyStats();
  if (current.lastPlayedDate === dateStr) {
    // Bugün zaten istatistiğe işlenmiş
    return current;
  }

  const played = current.played + 1;
  const won = isWon ? current.won + 1 : current.won;

  // Seri kontrolü (dün oynandıysa devam eder, oynanmadıysa sıfırlanır)
  let currentStreak = 0;
  if (isWon) {
    if (current.lastPlayedDate) {
      const yesterday = new Date(new Date(`${dateStr}T00:00:00Z`).getTime() - 86400000)
        .toISOString()
        .slice(0, 10);
      if (current.lastPlayedDate === yesterday) {
        currentStreak = current.currentStreak + 1;
      } else {
        currentStreak = 1;
      }
    } else {
      currentStreak = 1;
    }
  } else {
    currentStreak = 0;
  }

  const maxStreak = Math.max(current.maxStreak, currentStreak);

  // Tahmin dağılımı
  const distribution = { ...current.guessDistribution };
  if (isWon && attemptsUsed >= 1 && attemptsUsed <= 6) {
    const key = attemptsUsed as 1 | 2 | 3 | 4 | 5 | 6;
    distribution[key] = (distribution[key] || 0) + 1;
  }

  const updated: DailyStats = {
    played,
    won,
    currentStreak,
    maxStreak,
    lastPlayedDate: dateStr,
    guessDistribution: distribution,
  };

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(updated));
    } catch {}
  }

  return updated;
}

// Kalan milisaniyeyi "13s 45dk 20sn" formatına çevir
export function formatTimeRemaining(ms: number, lang: Lang): string {
  if (ms <= 0) return "00s 00dk 00sn";
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);

  const pad = (n: number) => n.toString().padStart(2, "0");
  return translate(lang, "{h}s {m}dk {s}sn", { h: pad(hours), m: pad(minutes), s: pad(seconds) });
}

// 🟩 Spoiler İçermeyen Emoji Paylaşım Metni Oluşturucu
export function generateDailyShareText(
  result: DailyGameResult,
  stats: DailyStats,
  lang: Lang = "tr",
  siteUrl: string = typeof window !== "undefined" ? window.location.origin : SITE_URL
): string {
  const statusLine = result.isWon
    ? translate(lang, "🎯 {n}/{max} Tahminde Bildim!", { n: result.attemptsUsed, max: result.maxAttempts })
    : translate(lang, "❌ {max}/{max} - Bugün Bulamadım!", { max: result.maxAttempts });

  // Her tahmin için açılan kulüp ve tahmin kutucukları
  const gridRows: string[] = [];
  const maxClubs = Math.max(1, result.revealedClubCount);

  result.guesses.forEach((g, idx) => {
    const revealedAtStep = Math.min(idx + 1, maxClubs);
    if (g.isCorrect) {
      // Doğru bildiği satır: Yeşil kutucuklar
      const greenBoxes = "🟩".repeat(revealedAtStep);
      gridRows.push(`${greenBoxes} ⚽`);
    } else {
      // Yanlış tahmin satırı: Kırmızı kutucuklar
      const redBoxes = "🟥".repeat(revealedAtStep);
      gridRows.push(`${redBoxes} ❌`);
    }
  });

  const gridText = gridRows.join("\n");
  const streakLine = stats.currentStreak > 1 ? `${translate(lang, "🔥 Günlük Seri: {n} Gün", { n: stats.currentStreak })}\n` : "";

  return `${translate(lang, "⚽ Kim Bu Adam? // Günün Futbolcusu #{n}", { n: result.dayNumber })}
📅 ${result.dateStr}
${statusLine}

${gridText}

${streakLine}${translate(lang, "👉 Sen de dene: {url}", { url: lang === "tr" ? `${siteUrl}/?lang=tr` : siteUrl })}`;
}

