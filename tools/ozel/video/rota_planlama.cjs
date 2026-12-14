// "WattKaç ile rotanı planla" tanıtım videosu: wattkac.com rota planlamanın ekran kaydı (telefon, 1080×1920, açık tema, sessiz).
// Senaryo: Togg T10X Uzun Menzil, Antalya → İstanbul; profilde kart/ağ/uygulama seçili; ayarlar, plan, durak değiştirme, Google Haritalar.
// Kullanım: node tools/ozel/video/rota_planlama.cjs <çıktı-klasörü>   → <klasör>/rota_planlama.mp4 + <klasör>/sahneler.json (sahne başlangıçları, sn)
// Kayıt Chrome'un ekran yayınından (CDP screencast) alınır; kareler zaman damgalarıyla 30 fps videoya çevrilir.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const cikti = path.resolve(process.argv[2] || ".");
const KOK = path.resolve(__dirname, "../../..");
const kareDir = path.join(cikti, "_site");
fs.rmSync(kareDir, { recursive: true, force: true }); fs.mkdirSync(kareDir, { recursive: true });
const bekle = ms => new Promise(r => setTimeout(r, ms));
const LOGO = "data:image/png;base64," + fs.readFileSync(path.join(KOK, "media/logo/wattkac-yazi-acik-zemin.png")).toString("base64");
const CIKIS = "2026-12-19T09:00";   // cumartesi sabahı; ilk durak öğle yemeğine denk gelir
const PROFIL = { v: 1, banka: ["vakifbank", "ziraat"], ag: ["ASTOR Şarj", "Trugo", "ZES", "Eşarj"], uyg: ["rotawatt"], arac: "Togg", il: "Antalya",
  araclar: [{ id: "togg-t10x-v2-rwd-uzun-menzil-89-6", marka: "Togg", model: "T10X", surum: "V2 RWD Uzun Menzil", kwh: 89.6, wh: 171, ac: 11, dc: 180, k: "resmi", dk: 26.5, dka: "20-80" }] };
const YENI_DURAK = "Köfteci Yusuf";   // 1. durağın yerine seçilecek istasyon (öğle yemeği)

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true,
    locale: "tr-TR", timezoneId: "Europe/Istanbul", geolocation: { latitude: 36.8969, longitude: 30.7133 }, permissions: ["geolocation"] });
  await ctx.addInitScript(p => { try { localStorage.setItem("wk.kurulum", "1"); localStorage.setItem("wk.install", "kuruldu");
    localStorage.setItem("wattkac.profil.v1", JSON.stringify(p)); localStorage.removeItem("wk.rota"); } catch {} }, PROFIL);
  await ctx.route("**/api/olay", r => r.fulfill({ status: 204, body: "" }));   // kayıt ziyaret sayılmasın
  const p = await ctx.newPage(); p.on("pageerror", e => console.log("sayfa hatası:", e.message)); p.on("console", m => { if (m.type() === "log") console.log("sayfa:", m.text()); });
  await p.goto("" + (process.env.WK_URL || "https://wattkac.com") + "/#g=rota", { waitUntil: "networkidle" });   // istasyon verisi rota sayfasıyla yüklenir
  await p.waitForFunction(() => typeof M !== "undefined" && M.all && M.all.length > 1000, null, { timeout: 90000 });
  await p.evaluate(() => { show("profil"); scrollTo(0, 0); });

  // Katmanlar: açılış/kapanış kartı, yönlendirme kartı (sitenin diliyle), dokunma halkası
  await p.addStyleTag({ content: `
    #perde{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:0 34px;text-align:center;
      background:radial-gradient(420px 300px at 50% -4%,rgba(255,212,0,.30),transparent 70%),radial-gradient(380px 330px at 0% 100%,rgba(14,116,144,.10),transparent 70%),#fff;
      font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#0F1B3D;transition:opacity .45s}
    #perde img{width:250px}#perde h1{font-size:33px;font-weight:800;letter-spacing:-.8px;line-height:1.18;margin:0}
    #perde h1 i{font-style:normal;background:#FFD400;border-radius:8px;padding:0 6px}
    #perde p{font-size:17px;font-weight:600;color:#475569;margin:0;line-height:1.45}
    #perde .ad{font-size:19px;font-weight:800;color:#0E7490;letter-spacing:.2px}
    #perde .ad2{display:inline-block;margin-top:4px;background:#0F1B3D;color:#fff;border-radius:999px;padding:9px 20px;font-size:17px;font-weight:800}
    #ders{position:fixed;left:12px;right:12px;z-index:99999;display:flex;align-items:center;gap:12px;background:#fff;color:#0F1B3D;
      padding:12px 16px;border-radius:16px;font:700 16.5px/1.35 'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 10px 28px rgba(15,27,61,.20);
      border:1px solid #E3E8F0;transition:opacity .25s;pointer-events:none}
    #ders .g{flex:none;width:30px;height:30px;border-radius:50%;background:#FFD400;color:#0F1B3D;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px}
    #ders .y{display:block}#ders .y small{display:block;font-weight:600;font-size:13.5px;color:#5B6680;margin-top:1px}
    #dokun{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,212,0,.45);border:3px solid #FFD400;z-index:99999;pointer-events:none;opacity:0;transition:opacity .2s}` });
  await p.evaluate(logo => {
    const d = document.createElement("div"); d.id = "ders"; d.style.opacity = 0; d.lang = "tr"; document.body.append(d);
    const t = document.createElement("div"); t.id = "dokun"; document.body.append(t);
    const pr = document.createElement("div"); pr.id = "perde"; pr.lang = "tr";
    pr.innerHTML = `<img src="${logo}" alt=""><h1>Rotanı planla,<br><i>Google Haritalar'a</i> gönder,<br>rahat yolculuğuna başla.</h1><p>Aracına göre nerede, ne kadar şarj edeceğin;<br>süre ve maliyetle birlikte.</p>`;
    document.body.append(pr);
  }, LOGO);
  const ders = (html, alt = 84) => p.evaluate(([h, a]) => { const d = document.getElementById("ders"); d.innerHTML = h; d.style.top = ""; d.style.bottom = a + "px"; d.style.opacity = h ? 1 : 0; }, [html, alt]);
  const dersUst = (html, ust = 70) => p.evaluate(([h, u]) => { const d = document.getElementById("ders"); d.innerHTML = h; d.style.bottom = ""; d.style.top = u + "px"; d.style.opacity = h ? 1 : 0; }, [html, ust]);
  const dk = (n, b, k) => `<span class="g">${n}</span><span class="y">${b}${k ? `<small>${k}</small>` : ""}</span>`;
  const halka = async (x, y) => { await p.evaluate(([x, y]) => { const t = document.getElementById("dokun"); t.style.left = x + "px"; t.style.top = y + "px"; t.style.opacity = 1; }, [x, y]); };
  const halkaGizle = () => p.evaluate(() => document.getElementById("dokun").style.opacity = 0);
  const dokun = async (sel, { kaydir = true, sure = 420 } = {}) => {
    const el = typeof sel === "string" ? p.locator(sel).first() : sel; if (kaydir) await el.scrollIntoViewIfNeeded();
    const k = await el.boundingBox(); await halka(k.x + k.width / 2, k.y + k.height / 2); await bekle(sure); await el.click(); await bekle(120); await halkaGizle(); };
  // Yumuşak kaydırma: öğe ekranda verilen yüksekliğe (px) gelene kadar
  const kaydir = (sel, ust = 90, ms = 900) => p.evaluate(([s, u, ms]) => new Promise(r => { const el = typeof s === "string" ? document.querySelector(s) : null; if (!el) return r();
    const y0 = scrollY, y1 = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight, y0 + el.getBoundingClientRect().top - u)), t0 = performance.now();
    (function f(t) { const a = Math.min(1, (t - t0) / ms), e = a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2; scrollTo(0, y0 + (y1 - y0) * e); a < 1 ? requestAnimationFrame(f) : r(); })(t0); }), [sel, ust, ms]);
  const kaydirY = (dy, ms = 900) => p.evaluate(([dy, ms]) => new Promise(r => { const y0 = scrollY, t0 = performance.now();
    (function f(t) { const a = Math.min(1, (t - t0) / ms), e = a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2; scrollTo(0, y0 + dy * e); a < 1 ? requestAnimationFrame(f) : r(); })(t0); }), [dy, ms]);
  const kaydirici = (id, v1, ms = 800) => p.evaluate(([id, v1, ms]) => new Promise(r => { const el = $(id), v0 = +el.value, t0 = performance.now();
    (function f(t) { const a = Math.min(1, (t - t0) / ms); el.value = Math.round((v0 + (v1 - v0) * a) / 5) * 5; el.dispatchEvent(new Event("input", { bubbles: true })); a < 1 ? requestAnimationFrame(f) : r(); })(t0); }), [id, v1, ms]);

  await p.waitForLoadState("networkidle"); await bekle(2000);
  const cdp = await ctx.newCDPSession(p);
  const kareler = [], sahne = [];
  cdp.on("Page.screencastFrame", async f => {
    const dosya = path.join(kareDir, String(kareler.length).padStart(5, "0") + ".jpg");
    fs.writeFileSync(dosya, Buffer.from(f.data, "base64")); kareler.push([dosya, f.metadata.timestamp]);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  // Kare yalnızca ekran değişince gelir; sabit sahnelerde de kare akması için görünmez bir piksel her karede değişir
  await p.evaluate(() => { const x = document.createElement("div"); x.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;z-index:100001;pointer-events:none";
    document.body.append(x); let i = 0; (function f() { x.style.background = i++ % 2 ? "rgba(0,0,0,.01)" : "rgba(0,0,0,.02)"; requestAnimationFrame(f); })(); });
  const isaret = ad => sahne.push([ad, Date.now() / 1000]);
  await bekle(300);

  // 0 · Açılış
  isaret("acilis"); await bekle(4200);
  // 1 · Profil
  isaret("profil");
  await p.evaluate(() => { const pr = document.getElementById("perde"); pr.style.opacity = 0; setTimeout(() => pr.style.display = "none", 500); });
  await bekle(500);
  await dersUst(dk(1, "Profilini bir kez kur", "Kartların, şarj ağların ve uygulamaların"), 300);
  await bekle(1600);
  await dokun('[data-ps="ag"]'); await bekle(2000);
  await dokun("#ps-x", { kaydir: false });
  await bekle(300);
  await dersUst(dk(1, "Aracını ekle", "Togg T10X Uzun Menzil: batarya, tüketim, şarj hızı"), 70);
  await kaydir("#p-araclar", 230, 900); await bekle(1900);

  // 2 · Nereden, nereye
  isaret("rota"); await ders("");
  await dokun('nav [data-go="rota"]', { kaydir: false }); await bekle(500);
  await dersUst(dk(2, "Nereden, nereye?", "Antalya → İstanbul"), 300);
  for (const [sel, t] of [["#rp-a", "Antalya"], ["#rp-b", "İstanbul"]]) {
    await dokun(sel, { sure: 300 }); await p.keyboard.type(t, { delay: 70 });
    await p.waitForSelector("#rp-sug [data-rps]"); await bekle(700); await dokun("#rp-sug [data-rps='0']", { kaydir: false, sure: 350 }); await bekle(250);
  }
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await bekle(400);

  // 3 · Ayarlar
  isaret("ayarlar");
  await dersUst(dk(3, "Çıkış saati ve şarjın", "Hava sıcaklığı tarihe göre hesaba katılır"), 70);
  await kaydir("#rp-t0", 260, 700);
  const t0 = p.locator("#rp-t0"); { const k = await t0.boundingBox(); await halka(k.x + k.width / 2, k.y + k.height / 2); }
  await bekle(400); await p.evaluate(v => { $("rp-t0").value = v; $("rp-t0").dispatchEvent(new Event("change")); }, CIKIS); await bekle(150); await halkaGizle();
  await bekle(700);
  await kaydir("#rp-s0", 300, 600); await kaydirici("rp-s0", 100, 900); await bekle(900);
  await dersUst(dk(3, "Yalnızca kullandığın ağlar", "Profildeki uygulamalarla şarj edebildiğin ağlar da dahil"), 70);
  await kaydir(".rp-agk", 330, 600); await bekle(300);
  await dokun("#rp-ag"); await bekle(1900);
  await dersUst(dk(3, "Diğer tercihler", "Varırken en az/en fazla, durakta ne kadar şarj"), 70);
  await dokun(".rp-ek summary"); await kaydir(".rp-ek summary", 170, 800); await bekle(2200);
  await dersUst(dk(3, "İstasyon gücü, sapma, otoyol hızın", "Örn. 100 kW+, yoldan 1 km, 130 km/s"), 70);
  await kaydir("#rp-guc", 300, 1000); await bekle(2300);

  // 4 · Plan
  isaret("plan"); await ders("");
  await dokun("#rp-go");
  await p.waitForFunction(() => RP.plan && RP.plan.ucuz && !RP.sapBek, null, { timeout: 120000 }); await bekle(600);
  await p.evaluate(() => { RP.map && RP.map.invalidateSize(); });
  await kaydir("#rp-sonuc", 64, 900);
  await dersUst(dk(4, "Planın hazır", "Süre, şarj durakları ve toplam maliyet"), 470);
  await bekle(2300);
  await dersUst(dk(4, "En ucuz ya da en hızlı", "İki plan arasında geçiş yap"), 470);
  await dokun('[data-rpt="hizli"]', { kaydir: false }); await bekle(1500);
  await dokun('[data-rpt="ucuz"]', { kaydir: false }); await bekle(300);
  await p.evaluate(() => { if (RP.tur !== "ucuz") { RP.tur = "ucuz"; RP.acik = -1; rpCiz(); } }); await bekle(700);

  // 5 · Duraklar
  isaret("duraklar"); await ders("");
  await kaydir("#rp-dur2 > li:nth-child(2)", 70, 1100);
  await ders(dk(5, "Her durakta", "Varış şarjı, süre, kampanyalı fiyat, yemek ve kafe"), 84);
  await bekle(2600);
  await kaydirY(330, 1500); await bekle(1600);

  // 6 · Durak değiştir: haritada gidilebilen istasyonlar ve varış şarjı
  isaret("degistir"); await ders("");
  await kaydir("#rp-dur2 > li:nth-child(2)", 70, 900);
  await ders(dk(6, "Durağı değiştir", "Yemek ya da daha ucuz şarj için"), 84);
  await dokun('[data-rpd="0"]'); await bekle(600);
  await kaydir("#rp-map", 150, 900);
  await dersUst(dk(6, "Gidebileceğin istasyonlar", "Üzerinde tahmini varış şarjın yazar"), 70);
  await bekle(2400);
  // Seçilecek istasyon: adı YENI_DURAK olan; yoksa restoranlı, şu anki duraktan uzakta, en ucuz olan
  const secim = await p.evaluate(ad => { const pl = RP.plan[RP.tur], z = pl.dur[0], er = rpErisim(0, pl).filter(o => Math.abs(o.fark) > 3000 && o.v <= 60);
    const yemek = o => /Restoran/.test(rpOlanak(o.x.s));
    const o = er.find(o => o.x.s.name.includes(ad)) || er.filter(yemek).sort((a, b) => a.x.v - b.x.v)[0] || er[0];
    console.log("plan: " + pl.dur.map(z => z.x.s.brand + " · " + z.x.s.name + " %" + Math.round(z.var) + "→" + z.cik + " " + rpSaat(z.var_t)).join(" | "));
    console.log(er.map(o => o.x.s.brand + " · " + o.x.s.name + " %" + Math.round(o.v)).join(" | "));
    return o && o.x.s.id; }, YENI_DURAK);
  const el = await p.evaluateHandle(id => { let m = null; RP.kat.eachLayer(l => { const pp = l.getPopup && l.getPopup(); if (pp && String(pp.getContent()).includes(`data-rpy="${id}"`)) m = l; });
    if (m) { m.setZIndexOffset(2000); RP.map.panTo(m.getLatLng(), { animate: true }); } return m && m.getElement(); }, secim);
  await bekle(700);
  await dokun(el.asElement(), { kaydir: false, sure: 500 }); await bekle(2400);
  await dokun(".rp-pop button", { kaydir: false, sure: 500 });
  await bekle(800); console.log("secim", secim, await p.evaluate(() => JSON.stringify({ z: [...RP.zorla], h: [...RP.haric], u: RP.plan && RP.plan.ucuz && RP.plan.ucuz.dur.map(z => z.x.s.name), hz: RP.plan && RP.plan.hizli && RP.plan.hizli.dur.map(z => z.x.s.name), bek: RP.sapBek })));
  await p.waitForFunction(() => RP.plan && RP.plan.ucuz && !RP.sapBek, null, { timeout: 60000 }); await bekle(500);
  await kaydir("#rp-dur2 > li:nth-child(2)", 70, 1000);
  await ders(dk(6, "Plan yeniden hesaplanır", "Sonraki duraklar da buna göre ayarlanır"), 84);
  await bekle(2600);

  // 7 · Google Haritalar
  isaret("google"); await ders("");
  await p.evaluate(() => { const a = document.querySelector("#rp-alt a"); if (a) a.addEventListener("click", e => e.preventDefault()); });
  await kaydir("#rp-alt", 330, 1200);
  await dersUst(dk(7, "Google Haritalar'a gönder", "Şarj duraklarınla birlikte yol tarifi başlar"), 120);
  await bekle(900); await dokun("#rp-alt a", { kaydir: false, sure: 600 }); await bekle(2000);

  // 8 · Kapanış
  isaret("kapanis"); await ders("");
  await p.evaluate(() => { const pr = document.getElementById("perde"); pr.innerHTML = pr.innerHTML.replace(/<p>[\s\S]*<\/p>/, "<p class=\"ad\">wattkac.com</p><span class=\"ad2\">Rota planla sekmesinde</span>"); pr.style.display = "flex"; requestAnimationFrame(() => pr.style.opacity = 1); });
  await bekle(4300);
  isaret("son");
  await cdp.send("Page.stopScreencast"); await bekle(300);
  const plan = await p.evaluate(() => { const pl = RP.plan.ucuz; return { tl: Math.round(pl.tl), dur: pl.dur.map(z => `${pretty(z.x.s.brand)} · ${z.x.s.name} (%${Math.round(z.var)}→%${z.cik}, ${z.x.v.toFixed(2)} TL/kWh)`), oz: $("rp-oz").innerText.replace(/\n/g, " ") }; });
  await b.close();

  // Değişken aralıklı kareler → 30 fps
  const liste = kareler.map(([d, t], i) => `file '${path.resolve(d)}'\nduration ${((kareler[i + 1] ? kareler[i + 1][1] : t + 0.04) - t).toFixed(4)}`).join("\n")
    + `\nfile '${path.resolve(kareler[kareler.length - 1][0])}'\n`;
  fs.writeFileSync(path.join(kareDir, "liste.txt"), liste);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(kareDir, "liste.txt"),
    "-vf", "fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0xFFFFFF,format=yuv420p",
    "-c:v", "libx264", "-crf", "19", "-preset", "medium", "-movflags", "+faststart", path.join(cikti, "rota_planlama.mp4")]);
  const bas = kareler[0][1];
  const s = sahne.map(([ad, t]) => ({ ad, sn: Math.max(0, +(t - bas).toFixed(1)) }));
  fs.writeFileSync(path.join(cikti, "sahneler.json"), JSON.stringify({ sahne: s, plan }, null, 1));
  fs.rmSync(kareDir, { recursive: true, force: true });
  console.log(JSON.stringify({ sahne: s, plan }, null, 1));
})();
