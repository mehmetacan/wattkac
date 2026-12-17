import { defineConfig, devices } from "@playwright/test"

// E2E testler: canlı yerleşimin aynısı (e2e/sunucu.mjs) üzerinde, gerçek tarayıcı motorlarında.
//   Chromium  → Chrome, Edge, Android Chrome, Samsung Internet
//   WebKit    → Safari (macOS), iPhone/iPad'deki tüm tarayıcılar (iOS'ta Chrome da WebKit kullanır)
//   Firefox   → Firefox
// Yerelde yalnızca Chromium kuruluysa: PW_PROJELER=masaustu-chrome,android-chrome npx playwright test
const PORT = 4173
const tum = [
  { name: "masaustu-chrome", use: { ...devices["Desktop Chrome"] } },
  { name: "masaustu-firefox", use: { ...devices["Desktop Firefox"] } },
  { name: "masaustu-safari", use: { ...devices["Desktop Safari"] } },
  { name: "android-chrome", use: { ...devices["Pixel 7"] } },
  { name: "iphone-safari", use: { ...devices["iPhone 15"] } },
  { name: "ipad-safari", use: { ...devices["iPad (gen 11)"] } },
  // PWA: service worker ve çevrimdışı davranış (Playwright'ta service worker denetimi yalnızca Chromium'da)
  { name: "pwa-android", testMatch: /pwa\.spec\.ts/, use: { ...devices["Pixel 7"], serviceWorkers: "allow" as const } },
]
const sec = process.env.PW_PROJELER?.split(",")

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "tr-TR",
    timezoneId: "Europe/Istanbul",
    // Döşemealtı (Antalya); kaydedilmiş rota verisi bu başlangıç için
    geolocation: { latitude: 37.03, longitude: 30.6 },
    permissions: ["geolocation"],
    serviceWorkers: "block",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: tum
    .filter(p => !sec || sec.includes(p.name))
    .map(p => (p.name.startsWith("pwa") ? p : Object.assign({}, p, { testIgnore: /pwa\.spec\.ts/ }))),
  webServer: {
    command: "node e2e/sunucu.mjs",
    url: `http://localhost:${PORT}/rota/`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT) },
  },
})
