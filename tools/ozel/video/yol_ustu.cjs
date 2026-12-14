// "Yol üstü" tanıtım videosu: wattkac.com haritasında gideceğin yeri yaz → yol üstündeki istasyonlar → menzile göre süz → hızlı şarj,
// en ucuz → istasyon ayrıntısı. Telefon, 1080×1920, açık tema, sessiz (ses ayrı uygulamada eklenir).
// Kullanım: node tools/ozel/video/yol_ustu.cjs <çıktı-klasörü>   → <klasör>/yol_ustu.mp4 + <klasör>/sahneler.json (sahne başlangıçları, sn)
// Kayıt rota_planlama.cjs ile aynı: Chrome ekran yayını (CDP screencast), kareler zaman damgalarıyla 30 fps videoya çevrilir.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const cikti = path.resolve(process.argv[2] || ".");
const KOK = path.resolve(__dirname, "../../..");
const kareDir = path.join(cikti, "_site");
fs.rmSync(kareDir, { recursive: true, force: true }); fs.mkdirSync(kareDir, { recursive: true });
const bekle = ms => new Promise(r => setTimeout(r, ms));
const LOGO = "data:image/png;base64," + fs.readFileSync(path.join(KOK, "media/logo/wattkac-yazi-acik-zemin.png")).toString("base64");
const PROFIL = { v: 1, banka: ["vakifbank", "ziraat"], ag: ["ASTOR Şarj", "Trugo", "ZES", "Eşarj"], uyg: ["rotawatt"], arac: "Togg", il: "Antalya",
  araclar: [{ id: "togg-t10x-v2-rwd-uzun-menzil-89-6", marka: "Togg", model: "T10X", surum: "V2 RWD Uzun Menzil", kwh: 89.6, wh: 171, ac: 11, dc: 180, k: "resmi", dk: 26.5, dka: "20-80" }] };
const HEDEF = "İstanbul", MENZIL = 150, KONUM = { latitude: 36.8969, longitude: 30.7133 };   // Antalya

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true,
    locale: "tr-TR", timezoneId: "Europe/Istanbul", geolocation: KONUM, permissions: ["geolocation"] });
  await ctx.addInitScript(p => { try { localStorage.setItem("wk.kurulum", "1"); localStorage.setItem("wk.install", "kuruldu"); localStorage.setItem("wk.sapma", "2000");
    localStorage.setItem("wattkac.profil.v1", JSON.stringify(p)); } catch {} }, PROFIL);
  await ctx.route("**/api/olay", r => r.fulfill({ status: 204, body: "" }));   // kayıt ziyaret sayılmasın
  const p = await ctx.newPage(); p.on("pageerror", e => console.log("sayfa hatası:", e.message));
  await p.goto((process.env.WK_URL || "https://wattkac.com") + "/", { waitUntil: "networkidle" });
  await p.waitForFunction(() => typeof M !== "undefined" && M.all && M.all.length > 1000 && M.me, null, { timeout: 90000 });
  await p.evaluate(() => { document.querySelectorAll(".install").forEach(e => e.remove()); M.map.setView([M.me.lat, M.me.lon], 13, { animate: false }); });
  await p.waitForLoadState("networkidle");

  await p.addStyleTag({ content: `
    #perde{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:0 34px;text-align:center;
      background:radial-gradient(420px 300px at 50% -4%,rgba(255,212,0,.30),transparent 70%),radial-gradient(380px 330px at 0% 100%,rgba(14,116,144,.10),transparent 70%),#fff;
      font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#0F1B3D;transition:opacity .45s}
    #perde img{width:250px}#perde h1{font-size:33px;font-weight:800;letter-spacing:-.8px;line-height:1.18;margin:0}
    #perde h1 i{font-style:normal;background:#FFD400;border-radius:8px;padding:0 6px}
    #perde p{font-size:17px;font-weight:600;color:#475569;margin:0;line-height:1.45}
    #perde .soru{font-size:21px;font-weight:700;color:#0E7490;margin:0}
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
    pr.innerHTML = `<img src="${logo}" alt=""><p class="soru">Rota planlamakla uğraşmak istemiyor musun?</p><h1>Gideceğin yeri yaz,<br><i>yol üstündeki</i><br>istasyonlar önüne gelsin.</h1><p>Menziline göre süz, sana uyanı hemen bul.</p>`;
    document.body.append(pr);
  }, LOGO);
  const ders = (html, alt = 84) => p.evaluate(([h, a]) => { const d = document.getElementById("ders"); d.innerHTML = h; d.style.top = ""; d.style.bottom = a + "px"; d.style.opacity = h ? 1 : 0; }, [html, alt]);
  const dersUst = (html, ust = 70) => p.evaluate(([h, u]) => { const d = document.getElementById("ders"); d.innerHTML = h; d.style.bottom = ""; d.style.top = u + "px"; d.style.opacity = h ? 1 : 0; }, [html, ust]);
  const dk = (n, b, k) => `<span class="g">${n}</span><span class="y">${b}${k ? `<small>${k}</small>` : ""}</span>`;
  const halka = (x, y) => p.evaluate(([x, y]) => { const t = document.getElementById("dokun"); t.style.left = x + "px"; t.style.top = y + "px"; t.style.opacity = 1; }, [x, y]);
  const halkaGizle = () => p.evaluate(() => document.getElementById("dokun").style.opacity = 0);
  const dokun = async (sel, { sure = 420 } = {}) => {
    const el = typeof sel === "string" ? p.locator(sel).first() : sel;
    const k = await el.boundingBox(); await halka(k.x + k.width / 2, k.y + k.height / 2); await bekle(sure); await el.click(); await bekle(120); await halkaGizle(); };
  // Menzil çubuğu: tutamak halkayla gösterilir, değer adım adım kayar (sitenin input/change olaylarıyla)
  const menzilKaydir = async km => {
    const hedef = await p.evaluate(km => { const a = menzilAdim(M.yol); const i = a.findIndex(k => k >= km); return i < 0 ? a.length : i; }, km);
    const inp = p.locator("#mz"), k = await inp.boundingBox(), max = +(await inp.getAttribute("max"));
    const xAt = v => k.x + 14 + (k.width - 28) * v / max, y = k.y + k.height / 2;
    let v = +(await inp.inputValue()); await halka(xAt(v), y); await bekle(400);
    while (v !== hedef) { v += v > hedef ? -1 : 1; await halka(xAt(v), y);
      await p.evaluate(v => { $("mz").value = v; $("mz").dispatchEvent(new Event("input", { bubbles: true })); }, v); await bekle(170); }
    await p.evaluate(() => $("mz").dispatchEvent(new Event("change", { bubbles: true }))); await bekle(150); await halkaGizle();
  };
  const cekmece = s => p.evaluate(s => { $("v-harita").dataset.s = s; }, s);

  await bekle(2000);
  const cdp = await ctx.newCDPSession(p);
  const kareler = [], sahne = [];
  cdp.on("Page.screencastFrame", async f => {
    const dosya = path.join(kareDir, String(kareler.length).padStart(5, "0") + ".jpg");
    fs.writeFileSync(dosya, Buffer.from(f.data, "base64")); kareler.push([dosya, f.metadata.timestamp]);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  await p.evaluate(() => { const x = document.createElement("div"); x.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;z-index:100001;pointer-events:none";
    document.body.append(x); let i = 0; (function f() { x.style.background = i++ % 2 ? "rgba(0,0,0,.01)" : "rgba(0,0,0,.02)"; requestAnimationFrame(f); })(); });
  const isaret = ad => sahne.push([ad, Date.now() / 1000]);
  await bekle(300);

  // 0 · Açılış
  isaret("acilis"); await bekle(4600);
  await p.evaluate(() => { const pr = document.getElementById("perde"); pr.style.opacity = 0; setTimeout(() => pr.style.display = "none", 500); });
  await bekle(500);

  // 1 · Gideceğin yer
  isaret("hedef");
  await dersUst(dk(1, "Gideceğin yeri yaz", "Haritadaki arama kutusuna"), 150);
  await bekle(900);
  await dokun("#mq", { sure: 350 }); await ders(""); await p.keyboard.type(HEDEF, { delay: 90 });
  await p.waitForSelector("#mqr [data-yer]"); await bekle(800);
  await dokun("#mqr [data-yer]", { sure: 400 }); await bekle(1300);

  // 2 · Şarj istasyonlarıyla rota + sapma
  isaret("rota");
  await dersUst(dk(2, "“Şarj istasyonlarıyla rota”", "Tek dokunuşla, plan kurmadan"), 150);
  await cekmece("half"); await bekle(700);
  await dokun("[data-yrota]", { sure: 500 }); await bekle(900);
  await dersUst(dk(2, "Yoldan ne kadar sapabilirsin?", "500 m'den 10 km'ye kadar"), 150);
  await bekle(900);
  await dokun('[data-yrk="2000"]', { sure: 500 });
  await p.waitForFunction(() => M.yol && M.yol.kum && !M.yol.bek, null, { timeout: 120000 }); await bekle(800);

  // 3 · Yol üstündeki istasyonlar
  isaret("liste"); await ders("");
  await p.evaluate(() => menzilOdak()); await bekle(300);   // canlı konum takibi haritayı konuma çekmesin: tüm yol görünsün
  await dersUst(dk(3, "Yol üstündeki istasyonlar", "Yol sırasıyla; kaç km ileride, sapma kaç dakika"), 150);
  await bekle(2600);
  await p.evaluate(() => new Promise(r => { const el = $("sh-b"), y0 = el.scrollTop, t0 = performance.now();
    (function f(t) { const a = Math.min(1, (t - t0) / 1400); el.scrollTop = y0 + 260 * (a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2); a < 1 ? requestAnimationFrame(f) : r(); })(t0); }));
  await bekle(900);
  await p.evaluate(() => { $("sh-b").scrollTop = 0; }); await bekle(300);

  // 4 · Menzil
  isaret("menzil");
  await dersUst(dk(4, "Şarjın kaç km'ye yeter?", "Menzilini seç; harita o noktaya odaklanır"), 150);
  await bekle(1200);
  await menzilKaydir(MENZIL); await bekle(2600);

  // 5 · Sana uyan: hızlı şarj, en ucuz
  isaret("suz");
  await dersUst(dk(5, "Yalnızca çok hızlı şarj", "120 kW ve üzeri"), 150);
  await bekle(700);
  await dokun('[data-akim="hpc"]', { sure: 500 }); await bekle(1800);
  await dersUst(dk(5, "Kartınla, uygulamanla en ucuz", "Profilindeki kampanyalar fiyata işlenir"), 150);
  await bekle(600);
  await dokun('[data-ms="ucuz"]', { sure: 500 }); await bekle(2400);

  // 6 · İstasyon
  isaret("istasyon"); await ders("");
  await dersUst(dk(6, "Sana uyanı seç", "Fiyat, kampanya, soketler ve yol tarifi"), 150);
  await bekle(600);
  await dokun("#sh-b [data-sid]", { sure: 500 }); await bekle(800);
  await cekmece("half"); await bekle(3400);
  await p.evaluate(() => new Promise(r => { const el = $("sh-b"), y0 = el.scrollTop, t0 = performance.now();
    (function f(t) { const a = Math.min(1, (t - t0) / 1300); el.scrollTop = y0 + 220 * (a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2); a < 1 ? requestAnimationFrame(f) : r(); })(t0); }));
  await bekle(1800);

  // 7 · Kapanış
  isaret("kapanis"); await ders("");
  await p.evaluate(() => { const pr = document.getElementById("perde");
    pr.innerHTML = pr.innerHTML.replace(/<p class="soru">[\s\S]*?<\/p>/, "").replace(/<p>[\s\S]*<\/p>/, "<p class=\"ad\">wattkac.com</p><span class=\"ad2\">Harita → Nereye?</span>");
    pr.style.display = "flex"; requestAnimationFrame(() => pr.style.opacity = 1); });
  await bekle(4300);
  isaret("son");
  await cdp.send("Page.stopScreencast"); await bekle(300);
  const ozet = await p.evaluate(() => ({ yol: M.yol && { ad: M.yol.ad, km: Math.round(M.yol.km), menzil: M.yol.menzil }, sec: M.sel, say: M.filtered && M.filtered.length }));
  await b.close();

  const liste = kareler.map(([d, t], i) => `file '${path.resolve(d)}'\nduration ${((kareler[i + 1] ? kareler[i + 1][1] : t + 0.04) - t).toFixed(4)}`).join("\n")
    + `\nfile '${path.resolve(kareler[kareler.length - 1][0])}'\n`;
  fs.writeFileSync(path.join(kareDir, "liste.txt"), liste);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(kareDir, "liste.txt"),
    "-vf", "fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0xFFFFFF,format=yuv420p",
    "-c:v", "libx264", "-crf", "19", "-preset", "medium", "-movflags", "+faststart", path.join(cikti, "yol_ustu.mp4")]);
  const bas = kareler[0][1];
  const s = sahne.map(([ad, t]) => ({ ad, sn: Math.max(0, +(t - bas).toFixed(1)) }));
  fs.writeFileSync(path.join(cikti, "sahneler.json"), JSON.stringify({ sahne: s, ozet }, null, 1));
  fs.rmSync(kareDir, { recursive: true, force: true });
  console.log(JSON.stringify({ sahne: s, ozet }, null, 1));
})();
