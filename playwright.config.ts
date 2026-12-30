import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  // 1v1 testi gerçek zamanlı bekler; testler aynı sunucuyu paylaşır
  workers: 2,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Site İngilizce açılır; testler Türkçe seçilmiş gibi başlar (İngilizcesi: tests/dil.spec.ts)
    storageState: {
      cookies: [],
      origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: "football_guess_lang", value: "tr" }] }],
    },
  },
  webServer: {
    command: `npm run build && npm start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "bilgisayar", use: { ...devices["Desktop Chrome"] } },
    { name: "telefon", use: { ...devices["Pixel 7"] } },
  ],
});
