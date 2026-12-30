import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("şikayet formu Netlify'ın tanıdığı alanlarla gönderilir", async ({ page }) => {
  let body = new URLSearchParams();
  await page.route("**/__forms.html", async (route) => {
    body = new URLSearchParams(route.request().postData() ?? "");
    await route.fulfill({ status: 200, body: "ok" });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Şikayet & Öneri" }).click();
  const dialog = page.getByRole("dialog", { name: "Şikayet & Öneri" });

  await dialog.getByRole("button", { name: "Gönder" }).click();
  expect([...body]).toEqual([]); // boş mesaj gitmez

  await dialog.getByLabel("Konu").selectOption("Yanlış futbolcu bilgisi");
  await dialog.getByLabel("Mesajın").fill("Kulüp sırası yanlış & eksik");
  await dialog.getByRole("button", { name: "Gönder" }).click();
  await expect(dialog.getByRole("status")).toHaveText("Mesajın ulaştı, teşekkürler!");

  expect(body.get("form-name")).toBe("feedback");
  expect(body.get("topic")).toBe("Yanlış futbolcu bilgisi");
  expect(body.get("message")).toBe("Kulüp sırası yanlış & eksik");
  const known = [...readFileSync("public/__forms.html", "utf8").matchAll(/ name="([^"]+)"/g)].map((m) => m[1]);
  for (const field of body.keys()) expect(known).toContain(field);
});

test("şikayet gönderilemezse mesaj silinmez", async ({ page }) => {
  await page.route("**/__forms.html", (route) => route.fulfill({ status: 404 }));
  await page.goto("/?lang=en");
  await page.getByRole("button", { name: "Feedback" }).click();
  await page.getByLabel("Your Message").fill("Hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "wasn't sent" })).toBeVisible();
  await expect(page.getByLabel("Your Message")).toHaveValue("Hello");
});
