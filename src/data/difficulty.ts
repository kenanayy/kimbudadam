import { Difficulty, DifficultyConfig } from "@/types/player";

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  KOLAY: {
    name: "KOLAY",
    label: "Kolay",
    maxAttempts: 5,
    initialRevealedClubs: 2,
    showLeague: true,
    showYears: true,
    fameLevels: [1],
    scoreMultiplier: 1,
    description: "5 Hak • 3 Joker • İlk 2 Kulüp Açık",
  },
  ORTA: {
    name: "ORTA",
    label: "Orta",
    maxAttempts: 4,
    initialRevealedClubs: 1,
    showLeague: true,
    showYears: true,
    fameLevels: [1, 2],
    scoreMultiplier: 2,
    description: "4 Hak • 2 Joker (+1 Kulüp, Forma No / Doğum Yılı) • İlk Kulüp Açık",
  },
  ZOR: {
    name: "ZOR",
    label: "Zor",
    maxAttempts: 4,
    initialRevealedClubs: 1,
    showLeague: true,
    showYears: false,
    fameLevels: [2, 3],
    scoreMultiplier: 3,
    description: "4 Hak • 1 Joker (Yalnızca Forma No / Doğum Yılı) • Yıllar Gizli",
  },
  EFSANE: {
    name: "EFSANE",
    label: "Efsane",
    maxAttempts: 3,
    initialRevealedClubs: 1,
    showLeague: false,
    showYears: true,
    fameLevels: [2, 3, 4],
    scoreMultiplier: 8,
    description: "3 Hak • Sıfır Joker • Sıfır İpucu (Futbol Gurmesi Modu)",
  },
};

