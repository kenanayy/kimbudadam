import { expect, test, type Page } from "@playwright/test";

const guess = async (page: Page, name: string) => {
  const input = page.getByLabel("Futbolcu ara");
  await input.fill(name);
  await input.press("Enter");
};

test("menü yana taşmaz ve ip kulüpleri açar", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBe(0);
  for (let i = 0; i < 6; i++) {
    await page.locator("[data-next]").click();
    await page.waitForTimeout(500);
  }
  await expect(page.locator('[data-card][data-open="true"]')).toHaveCount(7);
});

test("klasik oyunda yanlış tahmin yeni kulüp açar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "OYUNU BAŞLAT" }).click();
  await expect(page.getByText(/^1 \/ \d+ kulüp açık$/)).toBeVisible();
  await guess(page, "messi");
  await expect(page.getByText(/^2 \/ \d+ kulüp açık$/)).toBeVisible();
  await expect(page.getByText("1 / 4 deneme")).toBeVisible();
});

test("Zor modda yıllar tur bitene kadar gizlidir ve joker puan düşürür", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Zor / }).click();
  await page.getByRole("button", { name: "OYUNU BAŞLAT" }).click();
  const firstClub = page.locator("ol > li").first();
  await expect(firstClub).toContainText("???? - ????");
  await expect(page.getByText("Her biri -150 puan")).toBeVisible();
  await page.getByRole("button", { name: "Pes et" }).click();
  await expect(firstClub).toContainText(/\d{4}/);
});

test("arama Türkçe harf ve aksan olmadan da bulur", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "OYUNU BAŞLAT" }).click();
  await page.getByLabel("Futbolcu ara").fill("odegaard");
  await expect(page.getByRole("button", { name: /Martin Ødegaard/ })).toBeVisible();
});

test("günlük modda kullanılan haklar yenileyince geri gelmez", async ({ page }) => {
  await page.goto("/");
  const start = page.getByRole("button", { name: "Günün Futbolcusunu Çöz" });
  await start.click();
  await page.getByRole("button", { name: "Pas geç" }).click();
  await expect(page.getByText("5 tahmin hakkın kaldı")).toBeVisible();
  await page.reload();
  await start.click();
  await expect(page.getByText("5 tahmin hakkın kaldı")).toBeVisible();
});

test("seri varken yeni futbolcu önce onay ister", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("football_guess_streak", "7");
    localStorage.setItem("football_guess_played", "9");
  });
  await page.goto("/");
  await page.getByRole("button", { name: "OYUNU BAŞLAT" }).click();
  await guess(page, "messi");
  await page.getByRole("button", { name: "Yeni Futbolcu" }).click();
  await expect(page.getByRole("button", { name: "Serin sıfırlanır, geç?" })).toBeVisible();
});

test("1v1: iki oyuncu eşleşir, ayrılan kaybeder", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /CANLI 1v1 DERBİ/ }).click();
  await page.getByLabel("Oyuncu Adın / Lakabın").fill("Ev Sahibi");
  await page.getByRole("button", { name: "Odayı Oluştur" }).click();
  const code = await page.getByRole("dialog").locator("strong").innerText();

  const rival = await browser.newPage();
  await rival.goto(`/?oda=${code}`);
  await rival.getByLabel("Oyuncu Adın / Lakabın").fill("Misafir");
  await rival.getByRole("button", { name: "Maça Katıl" }).click();
  await expect(page.getByText("TUR 1/5")).toBeVisible();
  await expect(page.getByLabel("Futbolcu ara")).toBeVisible({ timeout: 15_000 });

  await rival.getByRole("button", { name: "Ayrıl" }).click();
  await expect(page.getByRole("heading", { name: /Kazanan: Ev Sahibi/ })).toBeVisible();
  await rival.close();
});

test("bilinmeyen adres Türkçe 404 sayfası gösterir", async ({ page }) => {
  const response = await page.goto("/boyle-bir-sayfa-yok");
  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "Ana Menüye Dön" }).click();
  await expect(page.getByRole("button", { name: "OYUNU BAŞLAT" })).toBeVisible();
});

test("görsel kaynakları penceresi açılır ve Esc ile kapanır", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Görsel kaynakları" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
