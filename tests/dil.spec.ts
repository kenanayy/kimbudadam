import { expect, test, type Page } from "@playwright/test";
import { PLAYERS, normalizeForSearch } from "@/data/players";
import { HINTS_EN } from "@/data/hints.en";
import { tData } from "@/i18n/data";
import { EN } from "@/i18n/en";

const TURKISH = Object.entries(EN)
  .filter(([tr, en]) => (Array.isArray(en) ? en[1] : en) !== tr && !tr.includes("{") && tr !== "Pas")
  .map(([tr]) => tr);

/** Ekranda ve düğme adlarında kalan Türkçe arayüz metinleri */
const leftovers = async (page: Page) => {
  const texts = await page.evaluate(() => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (!walker.currentNode.parentElement?.closest("script, style")) found.push(walker.currentNode.textContent ?? "");
    }
    document.querySelectorAll("[title], [aria-label], [placeholder]").forEach((el) =>
      ["title", "aria-label", "placeholder"].forEach((name) => found.push(el.getAttribute(name) ?? ""))
    );
    return found.map((s) => s.trim());
  });
  return texts.filter(
    (s) => TURKISH.includes(s) || /\b(kulüp|kulübü|hak|hakkı|deneme|futbolcu|oyuncu|puan|yaş|mevki|günümüz|emekli)\b/i.test(s)
  );
};

const startEnglish = async (page: Page, level: string) => {
  await page.goto("/?lang=en");
  await page.getByRole("button", { name: new RegExp(`^${level} `) }).click();
  await page.getByRole("button", { name: "START GAME" }).click();
};

test.describe("ilk ziyaret", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("site İngilizce açılır, Türkçe seçimi yenileyince kalır", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "WHO IS THIS?" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/^Who Is This\?/);
    expect(await leftovers(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    await page.getByRole("button", { name: "TR", exact: true }).click();
    await expect(page.getByRole("button", { name: "OYUNU BAŞLAT" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "OYUNU BAŞLAT" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page).toHaveTitle(/^Kim Bu Adam\?/);
  });

  test("Türkçe link doğrudan Türkçe açılır", async ({ page }) => {
    await page.goto("/?lang=tr");
    await expect(page.getByRole("heading", { level: 1, name: "KİM BU ADAM?" })).toBeVisible();
  });
});

test("İngilizce oyunda Türkçe metin kalmaz", async ({ page }) => {
  await startEnglish(page, "Easy");
  // İki kulüplük kariyerde bu joker kapalıdır
  const extraClub = page.getByRole("button", { name: /^\+1 Club/ });
  if (await extraClub.isEnabled()) await extraClub.click();
  await page.getByRole("button", { name: /^Trophy Hint/ }).click();
  const input = page.getByLabel("Search for a player");
  await input.fill("messi");
  expect(await leftovers(page)).toEqual([]);
  await input.press("Enter");
  await expect(page.getByText("1 / 5 tries")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  expect(await leftovers(page)).toEqual([]);
  await page.getByRole("button", { name: "Give up" }).click();
  await expect(page.getByRole("dialog", { name: "Round result" })).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
});

test("İngilizce günlük mod ve pencereler", async ({ page }) => {
  await page.goto("/?lang=en");
  await page.getByRole("button", { name: "How to play" }).click();
  expect(await leftovers(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Image credits" }).click();
  expect(await leftovers(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Solve Today's Player" }).click();
  await page.getByRole("button", { name: "Give up" }).click();
  await expect(page.getByRole("dialog", { name: "Player of the day result" })).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
});

test("1v1: biri İngilizce biri Türkçe oynayabilir", async ({ page, browser }) => {
  await page.goto("/?lang=en");
  await page.getByRole("button", { name: /LIVE 1v1 DERBY/ }).click();
  await page.locator("#mp-player-name").fill("Alex");
  expect(await leftovers(page)).toEqual([]);
  await page.getByRole("button", { name: "Create the Room" }).click();
  const code = await page.getByRole("dialog").locator("strong").innerText();
  const other = await (await browser.newContext()).newPage();
  await other.goto(`/?oda=${code}`);
  await other.locator("#mp-player-name").fill("Kenan");
  await other.getByRole("button", { name: "Maça Katıl" }).click();
  await expect(page.getByText("Round 1 is on! Who is this?")).toBeVisible({ timeout: 15000 });
  await expect(other.getByText("1. Tur Başladı! Kim Bu Adam?")).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
  await other.getByRole("button", { name: "Pes et" }).click();
  await expect(page.getByText(/^Kenan gave up! Goal to Alex\. The answer: /)).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
  await other.getByRole("button", { name: "Ayrıl" }).click();
  await expect(page.getByRole("heading", { name: "Kenan left the match. Winner: Alex" })).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
});

test("veri: her oyuncunun İngilizce ipucu var ve adını ele vermiyor", () => {
  const particles = new Set(["van", "der", "den", "del", "dos", "santos", "silva"]);
  const problems = PLAYERS.filter((p) => {
    const hint = HINTS_EN[p.id];
    if (!hint) return true;
    const words = new Set(normalizeForSearch(hint).split(/[^a-z0-9]+/));
    return normalizeForSearch(p.name)
      .split(" ")
      .some((w) => w.length > 2 && !particles.has(w) && words.has(w));
  }).map((p) => p.name);
  expect(problems).toEqual([]);
});

test("veri: ülke ve mevkilerin hepsinin İngilizcesi var", () => {
  const same = new Set(["Burkina Faso", "Gabon", "Libya", "Mali", "Paraguay", "Peru", "Senegal", "Togo", "Türkiye", "Uruguay", "Venezuela"]);
  const values = new Set(PLAYERS.flatMap((p) => [p.nationality, p.position, ...p.career.map((c) => c.league)]));
  expect([...values].filter((v) => v && !same.has(v) && tData(v, "en") === v)).toEqual([]);
});
