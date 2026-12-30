import { DIFFICULTY_CONFIGS } from "@/data/difficulty";
import { getFame } from "@/data/fame";
import { GUESSABLE_PLAYERS, SUPER_LIG_PLAYERS, WORLD_PLAYERS } from "@/data/players";
import { Category, Difficulty, Player } from "@/types/player";

const CATEGORY_POOLS: Record<Category, Player[]> = {
  ALL: GUESSABLE_PLAYERS,
  SUPER_LIG: SUPER_LIG_PLAYERS,
  WORLD: WORLD_PLAYERS,
};

const cache = new Map<string, Player[]>();

/** Seçilen lig ve zorlukta sorulabilecek futbolcular */
export function getPool(category: Category, difficulty: Difficulty): Player[] {
  const key = `${category}:${difficulty}`;
  let pool = cache.get(key);
  if (!pool) {
    const { fameLevels } = DIFFICULTY_CONFIGS[difficulty];
    pool = CATEGORY_POOLS[category].filter((p) => fameLevels.includes(getFame(p.id)));
    cache.set(key, pool);
  }
  return pool;
}

/** Bir jokerin puan bedeli: yarım hak */
export const getJokerCost = (difficulty: Difficulty) =>
  50 * DIFFICULTY_CONFIGS[difficulty].scoreMultiplier;

/** Doğru tahminin puanı. Joker puanı düşürür ama sıfırlamaz. */
export function getRoundScore(difficulty: Difficulty, attemptsUsed: number, jokersUsed: number) {
  const { maxAttempts, scoreMultiplier } = DIFFICULTY_CONFIGS[difficulty];
  const base = (maxAttempts - attemptsUsed + 1) * 100 * scoreMultiplier;
  return Math.max(50 * scoreMultiplier, base - jokersUsed * getJokerCost(difficulty));
}
