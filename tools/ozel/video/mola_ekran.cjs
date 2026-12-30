// "Sen de doy" (yemek molası) videosu için uygulamanın gerçek ekranı (canlı site, konum Antalya): Faz'a yol üstünde restoranı ve kafesi olan istasyonlar sorulur, bir istasyon açılır.
// Kullanım: node tools/ozel/video/mola_ekran.cjs <klasör>   → <klasör>/ekran/faz, komut, yol, detay (.jpg) + yer.json (dokunma noktası, istasyon sayısı, istasyon metni)
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const dir = path.resolve(process.argv[2], "ekran"); fs.mkdirSync(dir, { recursive: true });
const KOMUT = "Ankara'ya gidiyorum, yol üstünde restoranı ve kafesi olan hızlı şarj istasyonlarını göster", IST = process.env.WK_IST || "Demirkapı Dinlenme Tesisleri";
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul", geolocation: { latitude: 36.8969, longitude: 30.7133 }, permissions: ["geolocation"], serviceWorkers: "block" });
  await c.route("**/api/olay**", r => r.abort());
  const p = await c.newPage(), cek = ad => p.screenshot({ path: path.join(dir, ad + ".jpg"), type: "jpeg", quality: 92 });
  await p.goto("https://wattkac.com/harita/", { waitUntil: "load" });
  await p.getByRole("button", { name: "Atla" }).first().tap({ timeout: 12000 }); await p.waitForTimeout(1200);
  await p.getByRole("button", { name: /^Asistan/ }).first().tap(); await p.waitForTimeout(3000); await cek("faz");
  const g = p.locator("dialog[open] input, dialog[open] textarea").first(); await g.fill(KOMUT); await p.waitForTimeout(400); await cek("komut");
  const k = await p.locator("dialog[open] button").last().boundingBox(); await g.press("Enter");
  const l = p.getByRole("button", { name: /istasyonu listele/ }); await p.getByText(/Ankara yolu/).first().waitFor({ timeout: 30000 }); await p.waitForTimeout(6000); await cek("yol");
  const sayi = (await p.locator("body").innerText()).match(/(\d+) istasyon · Ankara yolunda/)?.[1];
  await p.touchscreen.tap(355, 625); await p.waitForTimeout(1200); await l.first().tap(); await p.waitForTimeout(1500); await cek("liste");
  await p.getByText(IST, { exact: true }).first().tap(); await p.waitForTimeout(5000); await cek("detay");
  const metin = (await p.locator("body").innerText()).slice(-700); console.log(sayi, metin); fs.writeFileSync(path.join(dir, "yer.json"), JSON.stringify({ komut: [k.x + k.width / 2, k.y + k.height / 2], sayi, metin })); await b.close();
})();
