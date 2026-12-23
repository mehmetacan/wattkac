// Kancalı kısa tanıtım videoları: ilk saniyede soru ya da şaka (çizgi film), ortada uygulamanın gerçek ekran kaydı, sonda yoruma çağrı.
// 1080×1920, 30 fps, açık tema, sessiz (seslendirme ayrı eklenir). Çizimler: kanca_cizim.js, kayıt motoru: tanitim_20sn.cjs.
// Önce: cd app && npm run build && PORT=4173 node e2e/sunucu.mjs
// Kullanım: node tools/ozel/video/kancali.cjs <çıktı-klasörü> <video>   → <video>.mp4 + <video>_kapak.png
// WK_KAYIT=1: varsa eski ekran kaydı kullanılır · WK_YALNIZ_KAYIT=1: yalnızca kayıt · WK_KARE=1,2.6: yalnızca o saniyelerin karesi
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const { chromium, kaydet, kareSirasi, bekle, STIL, LOGO, ANTALYA, FPS } = require("./tanitim_20sn.cjs");
const cikti = path.resolve(process.argv[2] || "."), AD = process.argv[3], dir = path.join(cikti, "_" + AD);

const KADIKOY = { latitude: 40.9906, longitude: 29.029 }, ESKISEHIR = { latitude: 39.77, longitude: 30.52 }, ANKARA = { latitude: 39.95, longitude: 32.75 }, CANKAYA = { latitude: 39.905, longitude: 32.86 }, SISLI = { latitude: 41.0605, longitude: 28.9872 };
const KIS = "2027-01-16T08:58:00+03:00";   // Yıl sonunda biten kampanyalar plana girmesin: kış cumartesisi

/* ---------- Ağ: anlık durum canlı siteden okunur; yer arama ve asistan yanıtı sabittir (asistan yanıtı canlıdan alındı, 23 Aralık 2026) ---------- */
const canli = ctx => ctx.route("**/api/durum/**", async r => { const u = new URL(r.request().url()); try { await r.fulfill({ response: await r.fetch({ url: "https://wattkac.com" + u.pathname + u.search }) }); } catch { await r.abort(); } });
const burdur = ctx => ctx.route("**/photon.komoot.io/**", r => r.fulfill({ json: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [30.2887, 37.7248] }, properties: { name: "Burdur", state: "Burdur", country: "Türkiye", countrycode: "TR", osm_key: "place", osm_value: "city", type: "city" } }] } }));
const asistan = ctx => ctx.route("**/api/asistan", r => r.fulfill({ json: r.request().method() === "GET" ? { ok: true, acik: true } : { ok: true, istek: { tur: "yolustu", baslangic: null, varis: "İstanbul", sarj: 60, varisSarj: null, menzilKm: null, birDurakta: ["kofteciyusuf"], herDurakta: [], tercih: null, yapilamayan: [] } } }));

/* ---------- Kayıtta tekrarlanan adımlar; okunan değerler (süre, tutar) çizimlere V ile gider ---------- */
const olc = {};
const listeAc = async k => { await k.dugme(/^Çok hızlı DC/).click(); await bekle(300); await k.p.locator("#handle .lst-ac").click(); await bekle(2500); };
const nereye = async (k, yer) => { await k.dokun(k.p.getByRole("button", { name: /^Nereye\?/ }).last()); await bekle(250); if (!yer) return; const d = k.p.getByRole("dialog", { name: "Nereye?" });
  await k.p.keyboard.type(yer, { delay: 60 }); await bekle(300); await k.dokun(d.getByRole("option", { name: new RegExp("^" + yer) }).first()); await bekle(300); };
const planBekle = k => k.kes(async () => { await k.p.getByText("Şarj maliyeti").first().waitFor(); await bekle(2800); });
const oku = async k => { const m = (await k.p.locator("body").innerText()).replace(/\s+/g, " "), a = r => m.match(r)?.[1];
  return { sure: a(/Mesafe ((?:\d+ sa )?\d+ dk) Varış/), varis: a(/Varış (?:yarın )?(\d\d:\d\d)/), tl: a(/([\d.]+) TL Şarj maliyeti/), ort: a(/Ortalama ([\d,]+) kWh/) }; };
const dk = s => { const [, h, m] = s.match(/(?:(\d+) sa )?(\d+) dk/); return +(h || 0) * 60 + +m; };
const kabBul = k => k.p.evaluate(() => { let e = document.querySelector("[data-durak]"); while (e && !(e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; e?.setAttribute("data-kay", ""); });
const sirala = async (k, d) => { const s = k.p.getByRole("combobox", { name: "Sırala" }); await k.isaretle(s); await s.selectOption(d); };

/* ---------- Videolar: akis satırı [tür, sn, başlık, çizim ya da kayıt adı, ek] ---------- */
const VIDEO = {
  fiyat: { veri: { ucuz: "12,90", pahali: "16,49", fark: "3,59", cep: "180" }, kapak: 2.2,
    kayit: { konum: ESKISEHIR, yol: "/harita/", profil: null, ag: canli, hazir: listeAc, akis: async (k, s) => {
      await s("yakin", 3.4, async () => { await bekle(900); await k.kaydir("#sh-b", 0, 120, 900); await bekle(1300); });
      await s("ucuz", 2.8, async () => { await bekle(200); await sirala(k, "ucuz"); await k.p.locator("#sh-b").evaluate(e => e.scrollTo({ top: 0, behavior: "smooth" })); await bekle(1600); });
      await s("detay", 3.2, async () => { await k.dokun(".stn >> nth=0"); await bekle(2400); }); } },
    akis: [["cizim", 3.2, "Aynı şehir, aynı elektrik.<br><i>Fiyat niye farklı?</i>", "ikiFiyat"], ["tel", 3.4, "İkisi de <i>1,5 km</i> içinde,<br>fiyatlar bambaşka", "yakin"], ["tel", 2.8, "Sırala:<br><i>En ucuz</i>", "ucuz"], ["tel", 3.2, "Fiyatı da belli,<br><i>boş mu</i> o da", "detay"],
      ["cizim", 2.8, "50 kWh'lik<br>tek şarjda", "cepte"], ["son", 2.8, "Fişi takmadan önce<br><i>bir bak.</i>", "son", { yer: "Harita → Sırala: En ucuz" }]] },
  quiz: { veri: { sayi: 13437 }, kapak: 1,
    kayit: { konum: ANKARA, yol: "/harita/", profil: null, ag: canli, hazir: async k => { await k.p.mouse.move(195, 330); for (let i = 0; i < 9; i++) { await k.p.mouse.wheel(0, 240); await bekle(380); } await bekle(1800); }, akis: async (k, s) => {
      await s("turkiye", 3.4, async () => { await bekle(300); for (const [x0, x1, n] of [[120, 300, 26], [300, 90, 34]]) { await k.p.mouse.move(x0, 330); await k.p.mouse.down(); for (let i = 1; i <= n; i++) { await k.p.mouse.move(x0 + (x1 - x0) * i / n, 330); await bekle(28); } await bekle(120); await k.p.mouse.up(); await bekle(350); } });
      await s("yakin", 3.8, async () => { await k.dokun(k.dugme("Konumuma git")); await k.kes(() => bekle(2200)); await bekle(900); await k.dokun(k.dugme(/^Çok hızlı DC/)); await bekle(500); await k.dokun("#handle .lst-ac"); await bekle(1300); }); } },
    akis: [["cizim", 5.1, "Türkiye'de kaç<br><i>şarj istasyonu</i> var?", "quiz"], ["cizim", 2.7, "WattKaç haritasında<br><i>şu an</i>", "sayac"], ["tel", 3.4, "Edirne'den Kars'a<br><i>hepsi tek haritada</i>", "turkiye"], ["tel", 3.8, "Kendi mahallene in,<br><i>fiyatını gör</i>", "yakin"],
      ["son", 3.0, "En yakını sana<br><i>kaç km?</i>", "son", { yer: "Yoruma yaz" }]] },
  uygulama: { veri: {}, kapak: 2.8,
    kayit: { konum: KADIKOY, yol: "/harita/", profil: null, ag: canli, akis: async (k, s) => {
      await s("harita", 3.6, async () => { await bekle(300); await k.p.mouse.move(250, 380); await k.p.mouse.down(); for (let i = 1; i <= 34; i++) { await k.p.mouse.move(250 - 130 * i / 34, 380 - 110 * i / 34); await bekle(30); } await bekle(120); await k.p.mouse.up(); await bekle(1000); });
      await s("liste", 3.2, async () => { await k.dokun(k.dugme(/^Çok hızlı DC/)); await bekle(300); await k.dokun("#handle .lst-ac"); await bekle(700); await k.kaydir("#sh-b", 0, 260, 1100); await bekle(500); });
      await s("detay", 3.2, async () => { await k.dokun(k.p.locator(".stn", { hasText: "WAT Mobilite" }).first()); await bekle(2400); }); } },
    akis: [["cizim", 3.2, "Telefonunda kaç tane<br><i>şarj uygulaması</i> var?", "yigin"], ["tel", 3.6, "Ağ ağ gezme,<br><i>hepsi tek haritada</i>", "harita"], ["tel", 3.2, "Kaç TL, kaç kW,<br><i>kaç km ötede?</i>", "liste"], ["tel", 3.6, "Boş mu, yanında<br><i>kahve var mı?</i>", "detay"],
      ["cizim", 2.4, "İstasyon ararken<br><i>tek yer yeter</i>", "cop"], ["son", 2.8, "Önce buraya bak,<br><i>sonra şarja git.</i>", "son", { yer: "Yoruma yaz: sende kaç tane?" }]] },
  cuzdan: { veri: {}, kapak: 2.4,
    kayit: { konum: SISLI, yol: "/profil/", profil: null, akis: async (k, s) => {
      await s("kart", 4.2, async () => { await bekle(300); await k.dokun(k.dugme(/^Kartlarım/)); await bekle(500); const b = ad => k.p.locator("dialog[open], [role=dialog]").getByText(ad, { exact: true }).first(); for (const ad of ["Halkbank", "VakıfBank", "Ziraat Bankası"]) { await k.dokun(b(ad)); await bekle(200); } await k.dokun(k.dugme("Tamam")); await bekle(500); });
      await s("sana", 4.2, async () => { await k.kes(async () => { await k.git("/kampanya/"); await bekle(2200); }); await bekle(300); await k.dokun(k.dugme(/^Banka kartı/)); await bekle(1100); await k.kaydir("", 0, 330, 1300); await bekle(900); }); } },
    akis: [["cizim", 3.4, "Cüzdanın sana<br><i>bir şey diyor.</i>", "cuzdan"], ["tel", 4.2, "Bankanı işaretle,<br><i>kart numarası yok</i>", "kart"], ["tel", 4.2, "Sana uyan<br><i>kampanyalar burada</i>", "sana"], ["cizim", 2.6, "Cüzdan <i>haklıymış</i>", "soylemistim"],
      ["son", 2.8, "Kartını seç,<br><i>indirimi kaçırma.</i>", "son", { yer: "Profil → Kartlarım" }]] },
  yeter: { veri: {}, kapak: 1.4,
    kayit: { konum: ANTALYA, yol: "/rota/", saat: KIS, akis: async (k, s) => {
      await s("yaz", 4.4, async () => { await nereye(k, "Burdur"); await k.surgu(k.p.getByRole("slider", { name: "Başlangıçta şarjım" }), .13, 900); await bekle(300); await k.dokun(k.dugme("Planla")); });
      await s("plan", 4.2, async () => { await planBekle(k); Object.assign(olc, await oku(k)); await bekle(1100); await kabBul(k); await k.kaydir("[data-kay]", 0, 300, 1300); await bekle(1500); }); } },
    akis: [["cizim", 5.0, "Her elektrikli araçta<br>geçen <i>o konuşma</i>", "yeter"], ["tel", 4.4, "Tartışma yok:<br><i>yaz, baksın</i>", "yaz"], ["tel", 4.2, "Nerede durulacak,<br><i>varınca ne kalacak</i>", "plan"], ["cizim", 2.6, "Bir mola,<br><i>konu kapandı</i>", "yetti"],
      ["son", 3.5, "Sizde “yeter yeter”<br><i>diyen kim?</i>", "son", { yer: "Etiketle, görsün" }]] },
  dolu: { veri: {}, kapak: 2.2,
    kayit: { konum: CANKAYA, yol: "/harita/", profil: null, ag: canli, hazir: listeAc, akis: async (k, s) => {
      await s("liste", 4.0, async () => { await bekle(900); const d = k.p.locator(".stn", { has: k.p.locator(".sdot.dolu") }).first(); if (await d.count()) await k.getir("#sh-b", d, 150, 1300); else await k.kaydir("#sh-b", 0, 300, 1300); await bekle(1700); });
      await s("detay", 3.4, async () => { await k.dokun(k.p.locator(".stn", { has: k.p.locator(".sdot.bos") }).nth(1)); await bekle(2600); }); } },
    akis: [["cizim", 3.4, "Vardın…<br><i>İkisi de dolu.</i>", "dolu"], ["tel", 4.0, "<b class=ye>Yeşil</b> boş,<br><b class=sa>sarı</b> dolu", "liste"], ["tel", 3.4, "Boş olanı<br><i>gitmeden gör</i>", "detay"], ["cizim", 2.9, "Al sana<br><i>boş yer</i>", "bosVar"],
      ["son", 2.8, "Yola çıkmadan<br><i>noktaya bak.</i>", "son", { yer: "Harita → Listele" }]] },
  tipler: { veri: {}, kapak: 7.6,
    kayit: { konum: KADIKOY, yol: "/harita/", profil: null, ag: canli, hazir: async k => { await k.p.locator("#handle .sh-y").click(); await bekle(1500); }, akis: async (k, s) => {
      const cip = ad => k.p.locator(".sbcevre .chip", { hasText: ad }).first();
      await s("secim", 3.6, async () => { await bekle(300); await k.dokun(cip("Restoran")); await bekle(500); await k.dokun(cip("Kafe")); await bekle(500); await k.dokun(k.dugme(/istasyonu listele$/)); await bekle(900); });
      await s("yakin", 3.6, async () => { await k.dokun(k.p.locator(".stn").nth(1)); await bekle(900); await k.dokun(k.p.getByText(/^Yakındaki restoran ve kafeler/)); await bekle(700); await k.getir("#sh-b", k.p.getByText(/^Yakındaki restoran ve kafeler/), 20, 700); await bekle(900); }); } },
    akis: [["cizim", 4.5, "Şarjda 3 tip insan vardır<br><i>1. Kaydırmacı</i>", "tip1"], ["cizim", 2.0, "Şarjda 3 tip insan vardır<br><i>2. Uykucu</i>", "tip2"], ["cizim", 4.4, "Şarjda 3 tip insan vardır<br><i>3. “Şarj bahane” diyen</i>", "tip3"], ["tel", 3.6, "Üçüne de uyar:<br><i>mola yerini seç</i>", "secim"], ["tel", 3.6, "Yanında ne var,<br><i>tek tek gör</i>", "yakin"],
      ["son", 3.0, "Sen<br><i>hangisisin?</i>", "son", { yer: "Yoruma yaz: 1, 2, 3" }]] },
  anne: { veri: {}, kapak: 5.7,
    kayit: { konum: ANTALYA, yol: "/profil/", saat: KIS, ag: burdur, akis: async (k, s) => {
      const alan = () => k.p.getByPlaceholder("Başka yer: ad (ör. Annem)");
      await s("kaydet", 4.0, async () => { await k.kes(async () => { await alan().waitFor(); await alan().evaluate(e => e.scrollIntoView({ block: "center" })); await bekle(500); }); await k.dokun(alan()); await k.p.keyboard.type("Annem", { delay: 70 }); await bekle(250); await k.dokun(k.p.getByText("Yerini seç", { exact: true })); await bekle(300);
        await k.p.keyboard.type("Burdur", { delay: 60 }); await k.kes(() => bekle(900)); await bekle(200); await k.dokun(k.p.locator("dialog[open], [role=dialog]").getByText("Burdur", { exact: true }).first()); await bekle(900); });
      await s("nereye", 2.8, async () => { await k.kes(async () => { await k.git("/rota/"); await bekle(2500); }); await nereye(k); await bekle(500); await k.dokun(k.p.getByRole("dialog", { name: "Nereye?" }).getByText("Annem").first()); await bekle(500); await k.dokun(k.dugme("Planla")); });
      await s("plan", 3.2, async () => { await planBekle(k); Object.assign(olc, await oku(k)); await bekle(3000); }); } },
    akis: [["cizim", 6.2, "Yola çıkınca<br><i>o mesaj gelir</i>", "anne"], ["tel", 4.0, "“Annem”i<br><i>bir kez kaydet</i>", "kaydet"], ["tel", 2.8, "Nereye?<br><i>Anneme.</i>", "nereye"], ["tel", 2.6, "Kaçta varacağın<br><i>belli</i>", "plan"], ["cizim", 3.2, "Net cevap,<br><i>net sarma</i>", "anne2"],
      ["son", 2.8, "Annene gönder,<br><i>içi rahat etsin.</i>", "son", { yer: "Rota planla" }]],
    son: V => { V.sohbet = [[[-.3, 0, "Yola çıktın mı kuzum?"], [1.55, 1, "Çıktım anne"], [2.45, 0, "Şarjın var mı?"], [3.5, 0, "Kaçta buradasın?"], [4.8, 1, "Eee… şey…"]], [[-.3, 1, V.varis + "'" + ek(V.varis) + " oradayım"], [.3, 0, "Sarmayı koyuyorum!"], [1.75, 0, "Yavaş gel ama"]]]; } },
  asistan: { veri: {}, kapak: 4.3,
    kayit: { konum: ANTALYA, yol: "/harita/", saat: KIS, ag: asistan, akis: async (k, s) => {
      await s("yaz", 3.8, async () => { await k.dokun(k.dugme(/^Asistan/)); await bekle(350); await k.dokun(k.p.locator("dialog[open] textarea")); await k.p.keyboard.type("İstanbul'a gidiyorum, şarjım %60, yolda Köfteci Yusuf'ta yemek istiyorum", { delay: 26 }); await bekle(250); await k.dokun(k.dugme("Gönder")); });
      await s("anladi", 2.8, async () => { await k.kes(async () => { await k.p.getByText("Rotayı planla").waitFor(); await bekle(500); }); await bekle(1700); await k.dokun(k.p.getByText("Rotayı planla")); });
      await s("plan", 4.0, async () => { await planBekle(k); Object.assign(olc, await oku(k)); await bekle(800); await kabBul(k); await k.getir("[data-kay]", k.p.locator("[data-kay]").getByText("Yakınında Köfteci Yusuf").first(), 190, 1000); await bekle(2100); }); } },
    akis: [["cizim", 4.7, "Rota planı yapmıyorum,<br><i>söylüyorum.</i>", "soyle"], ["tel", 3.8, "Yaz ya da söyle,<br><i>nasıl konuşuyorsan</i>", "yaz"], ["tel", 2.8, "Ne dediğini<br><i>anladı</i>", "anladi"], ["tel", 4.0, "Duraklar hazır,<br><i>köfte dahil</i>", "plan"], ["cizim", 2.6, "Sana kalan iş:", "tamam"],
      ["son", 2.8, "Sen söyle,<br><i>o planlasın.</i>", "son", { yer: "Harita → Asistan" }]] },
  hizli: { veri: {}, kapak: 2.4,
    kayit: { konum: ANTALYA, yol: "/rota/", saat: KIS, akis: async (k, s) => {
      await s("hizli", 3.6, async () => { await k.kes(async () => { await nereye(k, "İstanbul"); await k.p.getByRole("slider", { name: "Başlangıçta şarjım" }).fill("100"); await k.dugme("Planla").click(); await k.p.locator(".wk-durak").first().waitFor(); await bekle(2800); olc.u = await oku(k); }); await bekle(300); await k.dokun(k.p.getByRole("radio", { name: "En hızlı" })); await k.kes(async () => { await bekle(2500); olc.h = await oku(k); }); await bekle(2300); });
      await s("ucuz", 3.6, async () => { await bekle(200); await k.dokun(k.p.getByRole("radio", { name: "En ucuz" })); await k.kes(() => bekle(2000)); await bekle(2500); }); } },
    son: V => { V.farkDk = Math.abs(dk(V.u.sure) - dk(V.h.sure)); V.farkTl = +V.h.tl.replace(".", "") - +V.u.tl.replace(".", ""); V.uSure = V.u.sure; V.hSure = V.h.sure; },
    akis: [["cizim", 4.6, V => `${V.farkDk} dakika erken varmaya<br><i>${V.farkTl} TL</i> verir misin?`, "yaris"], ["tel", 3.6, V => `En hızlı:<br><i>${V.h.tl} TL</i>`, "hizli"], ["tel", 3.6, V => `En ucuz:<br><i>${V.u.tl} TL</i>`, "ucuz"],
      ["son", 3.4, "Sen hangisini<br><i>seçerdin?</i>", "son", { yer: "Yoruma yaz: hızlı mı, ucuz mu?" }]] },
  priz: { veri: {}, kapak: 2.6,
    kayit: { konum: KADIKOY, yol: "/harita/", profil: null, ag: canli, akis: async (k, s) => {
      await s("tur", 3.6, async () => { await bekle(300); await k.dokun(k.dugme(/^AC:/)); await bekle(900); await k.dokun(k.dugme(/^AC:/)); await bekle(200); await k.dokun(k.dugme(/^Çok hızlı DC/)); await bekle(1100); });
      await s("guc", 3.4, async () => { await k.dokun("#handle .lst-ac"); await bekle(500); await sirala(k, "guc"); await bekle(1900); }); } },
    akis: [["cizim", 4.8, "Aynı araba, aynı şarj.<br><i>Fark: takılan priz</i>", "prizler"], ["cizim", 3.5, "“Beş dakikaya<br><i>dolar bu”</i>", "sabah", { koyu: 1 }], ["tel", 3.6, "Acelen varsa<br><i>DC+'ya bas</i>", "tur"], ["tel", 3.4, "Sırala:<br><i>En güçlü üstte</i>", "guc"],
      ["son", 2.8, "Takmadan önce<br><i>harfine bak.</i>", "son", { yer: "Harita → AC · DC · DC+" }]] },
  katalog: { veri: { katalog: "19,7" }, kapak: 3.2,
    kayit: { konum: ANTALYA, yol: "/rota/", saat: KIS, akis: async (k, s) => {
      await s("plan", 3.8, async () => { await k.kes(async () => { await nereye(k, "İstanbul"); await k.dugme("Planla").click(); await k.p.locator(".wk-durak").first().waitFor(); await bekle(2800); Object.assign(olc, await oku(k)); }); await bekle(3400); });
      await s("bilgi", 3.8, async () => { await k.dokun(k.dugme("Hesap hakkında bilgi")); await bekle(2900); }); } },
    son: V => { V.gercek = V.ort; },
    akis: [["cizim", 5.5, "Katalogda 19,7.<br><i>Kışın yolda kaç?</i>", "katalog"], ["tel", 3.8, "Soğuk, yokuş, hız:<br><i>hepsi hesapta</i>", "plan"], ["tel", 3.8, "Hesap ortada,<br><i>sürpriz yok</i>", "bilgi"], ["cizim", 2.6, "Üşüsen de<br><i>yolda kalmazsın</i>", "hazirim"],
      ["son", 3.0, "Seninki kışın<br><i>kaç yakıyor?</i>", "son", { yer: "Yoruma yaz: kWh/100 km" }]] },
  // Atışma videoları: ekran kaydını "ortak" videodan alır
  pahali: { ortak: "fiyat", veri: {}, kapak: 1.2,
    akis: [["cizim", 6.3, "Pahalı şarj<br><i>daha mı çok götürür?</i>", "pahali"], ["cizim", 2.5, "kWh<br><i>her yerde aynı</i>", "ayniYol"], ["tel", 2.8, "Değişen, fiyatı:<br><i>en ucuza sırala</i>", "ucuz"], ["cizim", 2.2, "Az önce<br><i>sızmaydı?</i>", "ucuzGuzel"],
      ["son", 2.6, "Bu kişiyi<br><i>tanıyorsun.</i>", "son", { yer: "Etiketle, görsün" }]] },
  yuzde: { ortak: "yeter", veri: {}, kapak: 1.2,
    akis: [["cizim", 4.7, "Şarjdan kalkmayan<br><i>o kişi</i>", "yuzde"], ["tel", 4.7, "Yüzde kaça kadar?<br><i>Planda yazıyor</i>", "plan"], ["cizim", 2.6, "%65 yetti,<br><i>sıra yürüdü</i>", "kalkti"],
      ["son", 2.6, "Yetince<br><i>kalk.</i>", "son", { yer: "Rota planla" }]] },
  klima: { ortak: "katalog", veri: {}, kapak: .9,
    akis: [["cizim", 4.4, "Kışın her arabada<br><i>aynı kavga</i>", "klima"], ["tel", 3.8, "Soğuk da<br><i>hesabın içinde</i>", "bilgi"], ["cizim", 2.3, "Tartışma bitti:<br><i>klima kazandı</i>", "klimaAcik"],
      ["son", 2.8, "Sizde klimayı<br><i>kim kapatıyor?</i>", "son", { yer: "Yoruma yaz" }]] },
};
/** Saatin bulunma eki: 11:05 → "te", 11:20 → "de" (okunuşun son sözcüğüne göre) */
function ek(s) { const [h, m] = s.split(":").map(Number), n = m || h, son = n % 10 || n; return { 1: "de", 2: "de", 3: "te", 4: "te", 5: "te", 6: "da", 7: "de", 8: "de", 9: "da", 10: "da", 20: "de", 30: "da", 40: "ta", 50: "de" }[son] || "de"; }

/* ---------- Sahne (tarayıcıda) ---------- */
function sahne({ S, V, kareler, FPS }) {
  const { kis, yum, sek, araba } = window.YARDIM, $ = id => document.getElementById(id), img = $("ek"); let sonSrc = "";
  const telTop = S.filter(s => s.tur === "tel"), tel0 = telTop[0].a, tel1 = telTop.at(-1).a + telTop.at(-1).sn;
  window.ciz = async t => {
    const s = S.findLast(s => t >= s.a - 1e-6) || S[0], u = t - s.a, on = S[s.i - 1], ar = S[s.i + 1], tel = s.tur === "tel", c = $("cizim");
    // Çizim katmanı: telefon gelirken bir önceki çizim solar
    let ic = "", op = 1;
    if (!tel) { ic = window.CIZ[s.ad](u, s.sn, V); op = s.i ? yum(u / .16) : 1; } else if (on?.tur === "cizim" && u < .35) { ic = window.CIZ[on.ad](on.sn + u, on.sn, V); op = 1 - yum(u / .35); }
    c.innerHTML = ic; c.style.opacity = op; const pop = !tel && s.i ? .95 + .05 * sek(u / .3) : 1; c.style.transform = `scale(${pop})`;
    // Telefon altında yol: araba videonun ilerleyişini gösterir
    const ya = tel ? Math.min(on?.tur === "tel" ? 1 : yum(u / .4), ar?.tur === "tel" ? 1 : 1 - yum((u - s.sn + .3) / .3)) : 0, d = (t - tel0) / (tel1 - tel0);
    $("yol").style.opacity = ya; if (ya) $("yol").innerHTML = `<rect y="1690" width="1080" height="230" fill="#CDE8D8"/><rect y="1690" width="1080" height="74" fill="#5B6780"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${40 + i * 124}" y="1722" width="60" height="9" rx="4" fill="#fff"/>`).join("")}${araba(60 + 960 * d, 1736, .5, { a: d * 2400, r: .5 * Math.sin(t * 9) })}`;
    // Başlık: aynı başlık sürerse yeniden girmez; açılışta ilk karede hazırdır
    const b = $("bas"), buyuk = !tel; b.className = (tel ? "kucuk" : "buyuk") + (s.ek.koyu ? " koyu" : ""); if (b.dataset.i != s.i) { b.innerHTML = s.tur === "son" ? "" : s.baslik; b.dataset.i = s.i; }
    const gir = s.i ? sek((u - .04) / .32) : 1 + .03 * Math.max(0, 1 - u / .25), cik = 1 - yum((u - s.sn + .16) / .16); b.style.opacity = Math.min(kis(gir * 1.5), s.i === S.length - 1 ? 1 : cik); b.style.transform = `translateY(${buyuk ? 0 : 26 * (1 - gir)}px) scale(${.92 + .08 * gir})`;
    // Telefon aşağıdan gelir, aşağı iner
    const a = tel ? Math.min(on?.tur === "tel" ? 1 : sek(u / .5), ar?.tur === "tel" ? 1 : 1 - Math.pow(kis((u - s.sn + .3) / .3), 2)) : 0;
    $("tel").style.visibility = tel ? "visible" : "hidden"; $("tel").style.transform = `translateY(${1700 * (1 - a)}px) rotate(${3 * (1 - a)}deg)`;
    if (tel) { const src = kareler[Math.min(s.kare + Math.floor(u * FPS + 1e-6), kareler.length - 1)]; if (src !== sonSrc) { img.src = sonSrc = src; await img.decode(); } }
    // Kapanış
    const e = s.tur === "son" ? u : -1; $("son").style.opacity = kis(e * 6); $("son").style.transform = `translateY(${36 * (1 - sek(e / .4))}px)`; if (e >= 0) { $("sb").innerHTML = s.baslik; $("sy").textContent = s.ek.yer; } $("s2").style.opacity = kis((e - .35) * 6); $("s2").style.transform = `scale(${.8 + .2 * sek((e - .35) / .3)})`;
  };
}
const CSS = `body{overflow:hidden}svg{position:absolute;left:0;top:0;font-family:PJS,"Noto Color Emoji";transform-origin:540px 1100px}text{text-anchor:middle;font-weight:800;letter-spacing:-.02em}
 .ag{fill:none;stroke-linecap:round;stroke-linejoin:round}.ag:not([stroke]){stroke:#0F1B3D}.ag:not([stroke-width]){stroke-width:13px}
 #bas{position:absolute;isolation:isolate;font-weight:800;text-align:center;display:grid;place-content:center;transform-origin:50% 50%}#bas.kucuk{left:40px;right:40px;top:185px;height:180px;font-size:62px;letter-spacing:-1.8px;line-height:1.3}
 #bas.buyuk{left:30px;right:30px;top:240px;height:270px;font-size:84px;letter-spacing:-3px;line-height:1.28}#bas.koyu{color:#fff}#bas.koyu i{color:#0F1B3D}#bas span{display:block}#bas i{padding:0 18px}b.ye{color:#1BAA74}b.sa{color:#E59A0C}
 #tel{position:absolute;left:201px;top:388px;width:678px;height:1178px;border-radius:66px;background:#0F1B3D;box-shadow:0 40px 90px rgba(15,27,61,.32)}#ek{position:absolute;left:14px;top:14px;width:650px;height:1150px;border-radius:52px}
 #son{position:absolute;left:40px;right:40px;top:290px;display:flex;flex-direction:column;align-items:center;gap:46px}#sb{font-size:104px;isolation:isolate}#s2{display:flex;flex-direction:column;align-items:center;gap:30px}.yer{white-space:nowrap}`;
const tuval = id => `<svg id="${id}" viewBox="0 0 1080 1920" width="1080" height="1920"></svg>`;
const GOVDE = `<div class="z"></div>${tuval("yol")}${tuval("cizim")}<div id="bas" class="buyuk"></div><div id="son"><img src="${LOGO}" height="104"><h1 id="sb"></h1><div id="s2"><div class="yer" id="sy"></div><div class="ad">wattkac.com</div></div></div><div id="tel"><img id="ek" alt=""></div>`;

/** Kareleri paralel sayfalarda çizer, ffmpeg'e sırayla verir. */
async function ciz(b, veri, TOPLAM, kapakSn) {
  const html = path.join(dir, "sahne.html"); fs.writeFileSync(html, `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${STIL}${CSS}</style><body>${GOVDE}<script>${fs.readFileSync(path.join(__dirname, "kanca_cizim.js"), "utf8")}</script></body></html>`);
  const N = Math.round(TOPLAM * FPS), IS = +process.env.WK_SAYFA || 4, tek = process.env.WK_KARE?.split(",").map(Number);
  const sayfa = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", e => console.log("sahne hatası:", e.message)); await p.goto("file://" + html); await p.evaluate(sahne, veri); await p.evaluate(() => document.fonts.ready); return p; };
  const cek = async (p, t, ek) => { await p.evaluate(t => window.ciz(t), t); return p.screenshot({ type: "jpeg", quality: 95, ...ek }); };
  if (tek) { const p = await sayfa(); for (const t of tek) await cek(p, t, { path: path.join(cikti, `${AD}_kare_${t}.jpg`) }); return p.close(); }
  const kapak = await sayfa(); await cek(kapak, kapakSn, { type: "png", quality: undefined, path: path.join(cikti, AD + "_kapak.png") }); await kapak.close();
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-crf", "19", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", String(FPS), "-movflags", "+faststart", path.join(cikti, AD + ".mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const bitti = new Promise((r, x) => ff.on("close", c => (c ? x(new Error("ffmpeg " + c)) : r())));
  const sayfalar = await Promise.all(Array.from({ length: IS }, sayfa));
  for (let i = 0; i < N; i += IS) for (const kare of await Promise.all(sayfalar.map((p, j) => (i + j < N ? cek(p, (i + j) / FPS) : null)))) if (kare && !ff.stdin.write(kare)) await new Promise(r => ff.stdin.once("drain", r));
  ff.stdin.end(); await bitti;
}

(async () => {
  const v = VIDEO[AD]; if (!v) throw new Error("video: " + Object.keys(VIDEO).join(", "));
  const kayitAd = v.ortak || AD, kdir = path.join(cikti, "_" + kayitAd), liste = path.join(kdir, "kayit.json"), b = await chromium.launch({ args: ["--lang=tr-TR", "--allow-file-access-from-files"], env: { ...process.env, LANG: "tr_TR.UTF-8", LANGUAGE: "tr" } });
  if (!((process.env.WK_KAYIT || v.ortak) && fs.existsSync(liste))) {
    fs.rmSync(kdir, { recursive: true, force: true }); fs.mkdirSync(kdir, { recursive: true });
    const k = await kaydet(b, VIDEO[kayitAd].kayit, kdir); let kare = 0; const bas = {};
    const kareler = kareSirasi(k).map(f => "file://" + f); for (const s of k.sahneler) { bas[s.baslik] = kare; kare += Math.round(s.sn * FPS); }
    fs.writeFileSync(liste, JSON.stringify({ kareler, bas, olc })); console.log(AD, "kayıt", k.kareler.length, "kare, hız", k.sahneler.map(s => s.baslik + " " + s.hiz).join(", "), JSON.stringify(olc));
  }
  fs.mkdirSync(dir, { recursive: true });
  if (!process.env.WK_YALNIZ_KAYIT) {
    const { kareler, bas, olc: o } = JSON.parse(fs.readFileSync(liste, "utf8")), V = { ...v.veri, ...o }; v.son?.(V);
    let a = 0; const S = v.akis.map(([tur, sn, baslik, ad, ek = {}], i) => { const s = { i, tur, sn, ad, ek, a, baslik: `<span>${typeof baslik === "function" ? baslik(V) : baslik}</span>`, kare: bas[ad] }; a += sn; return s; });
    await ciz(b, { S, V, kareler, FPS }, a, v.kapak); console.log(AD, a.toFixed(1), "sn", S.map(s => s.a.toFixed(1)).join(" "));
  }
  await b.close();
})().catch(e => { console.error(AD, String(e).slice(0, 700)); process.exit(1); });
