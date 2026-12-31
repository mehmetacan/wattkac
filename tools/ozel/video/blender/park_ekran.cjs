const { chromium } = require("playwright");
(async () => { const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul", geolocation: { latitude: 41.0082, longitude: 29.0184 }, permissions: ["geolocation"], serviceWorkers: "block" });
  await c.route("**/api/olay**", r => r.abort()); const p = await c.newPage(), cek = a => p.screenshot({ path: `${process.env.KLASOR}/ekran/${a}.jpg`, type: "jpeg", quality: 92 });
  await p.goto("https://wattkac.com/harita/", { waitUntil: "load" }); await p.getByRole("button", { name: "Atla" }).first().tap({ timeout: 12000 }).catch(() => {}); await p.waitForTimeout(2500); await cek("d0");
  await p.getByRole("button", { name: /^Asistan/ }).first().tap(); await p.waitForTimeout(2500);
  const g = p.locator("dialog[open] input, dialog[open] textarea").first(); await g.fill("Yakınımda şu an boş olan hızlı şarj istasyonlarını göster"); await cek("d1"); await g.press("Enter"); await p.waitForTimeout(9000); await cek("d2");
  console.log((await p.locator("body").innerText()).slice(-900)); await p.waitForTimeout(3000);
  const l = p.getByRole("button", { name: /istasyonu listele/ }); if (await l.count()) { await l.first().tap(); await p.waitForTimeout(2500); await cek("d3"); console.log("LISTE", (await p.locator("body").innerText()).slice(-1500)); } await b.close(); })();
