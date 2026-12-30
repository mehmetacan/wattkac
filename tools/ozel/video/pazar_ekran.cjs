// "Şarj Pazarı" videosu için uygulamanın gerçek ekranı (canlı site; saat WK_SAAT, varsayılan bugün 22:30; Garanti BBVA kartı seçili): Faz'a "Bana en uygun istasyonu bul" denir, önerisi açılır.
// Kullanım: node tools/ozel/video/pazar_ekran.cjs <klasör>   → <klasör>/ekran/faz, yanit, shell (.jpg) + yer.json (dokunma noktaları, yanıt metni)
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const dir = path.resolve(process.argv[2], "ekran"); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul", geolocation: { latitude: 41.043, longitude: 29.0 }, permissions: ["geolocation"], serviceWorkers: "block" });
  await c.route("**/api/olay**", r => r.abort());
  const p = await c.newPage(), cek = ad => p.screenshot({ path: path.join(dir, ad + ".jpg"), type: "jpeg", quality: 92 });
  await p.clock.install({ time: new Date(process.env.WK_SAAT || new Date().toISOString().slice(0, 10) + "T22:30:00+03:00") }); await p.clock.resume();
  await p.goto("https://wattkac.com/harita/", { waitUntil: "load" });
  await p.getByRole("button", { name: "Garanti BBVA", exact: true }).first().tap({ timeout: 12000 });
  for (let i = 0; i < 4; i++) { const n = p.locator("dialog[open] button").filter({ hasText: /^(İleri|Bitir|Tamam|Başla|Kaydet)$/ }); if (!await n.count()) break; await n.first().tap(); await p.waitForTimeout(700); }
  await p.waitForTimeout(1200);
  await p.getByRole("button", { name: /^Asistan/ }).first().tap(); await p.waitForTimeout(3500); await cek("faz");
  const orta = async l => { const k = await l.boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
  const o = p.getByRole("button", { name: "Bana en uygun istasyonu bul" }), komut = await orta(o); await o.tap(); const g = p.getByRole("button", { name: "Öneriyi göster" }); await g.waitFor(); await p.waitForTimeout(3500); await cek("yanit");
  const metin = await g.evaluate(e => e.parentElement.innerText), oneri = await orta(g); await g.tap(); await p.waitForTimeout(4500); await cek("shell");
  console.log(metin); fs.writeFileSync(path.join(dir, "yer.json"), JSON.stringify({ komut, oneri, metin })); await b.close();
})();
