// "Şarj Pazarı" videosu için uygulamanın gerçek ekranı (canlı site, saat 10 Ocak 2027 pazar 12:30'a kurulu): Faz açılır, "Bana en uygun istasyonu bul" denir, yanıtı alınır.
// Kullanım: node tools/ozel/video/pazar_ekran.cjs <klasör>   → <klasör>/ekran/faz, bakiyor, yanit (.jpg) + yer.json (dokunma noktası, yanıt metni)
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const dir = path.resolve(process.argv[2], "ekran"); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul", geolocation: { latitude: 41.043, longitude: 29.0 }, permissions: ["geolocation"], serviceWorkers: "block" });
  await c.route("**/api/olay**", r => r.abort());
  const p = await c.newPage(), cek = ad => p.screenshot({ path: path.join(dir, ad + ".jpg"), type: "jpeg", quality: 92 });
  await p.clock.install({ time: new Date("2027-01-10T12:30:00+03:00") }); await p.clock.resume();
  await p.goto("https://wattkac.com/harita/", { waitUntil: "load" });
  await p.getByRole("button", { name: "Atla" }).first().tap({ timeout: 12000 }).catch(() => console.log("tanıtım penceresi çıkmadı")); await p.waitForTimeout(2500);
  await p.getByRole("button", { name: /^Asistan/ }).first().tap(); await p.waitForTimeout(3500); await cek("faz");
  const o = p.getByRole("button", { name: "Bana en uygun istasyonu bul" }), k = await o.boundingBox(); await o.tap(); await p.waitForTimeout(120); await cek("bakiyor"); await p.waitForTimeout(5000); await cek("yanit");
  const metin = (await p.locator("dialog[open]").allInnerTexts()).join("\n"); console.log(metin.slice(0, 900)); fs.writeFileSync(path.join(dir, "yer.json"), JSON.stringify({ komut: [k.x + k.width / 2, k.y + k.height / 2], metin })); await b.close();
})();
