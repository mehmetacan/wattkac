// Kısa tanıtım videoları (20 sn; yolustu 50 sn): uygulamanın gerçek ekran kaydı telefon çerçevesinde, üstte başlık; açılış ve kapanış kartı.
// 1080×1920, 30 fps, açık tema, sessiz (müzik/ses ayrı eklenir). Videolar: diger, yolustu, rota, kart.
// Önce: cd app && npm run build && PORT=4173 node e2e/sunucu.mjs   (kayıtlı güzergâhla çalışır, dış rota hizmetine gidilmez)
// Kullanım: node tools/ozel/video/tanitim_20sn.cjs <çıktı-klasörü> <video>   → <klasör>/<video>.mp4 + <video>_kapak.png
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const cikti = path.resolve(process.argv[2] || "."), AD = process.argv[3];
const KOK = path.resolve(__dirname, "../../.."), URL_ = process.env.WK_URL || "http://localhost:4173";
const FPS = 30;
const TEL = { x: 180, y: 410, w: 720, h: 1274, r: 56 }, EKRAN = { width: 390, height: 690 };
const bekle = ms => new Promise(r => setTimeout(r, ms));
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(path.join(KOK, f)).toString("base64");
const LOGO = b64("media/logo/wattkac-yazi-acik-zemin.png", "image/png");
const YAZI = ["latin", "latin-ext"].map((a, i) => `@font-face{font-family:PJS;font-weight:200 800;src:url(${b64(`site/fonts/plus-jakarta-sans-${a}-wght-normal.woff2`, "font/woff2")}) format("woff2");unicode-range:${
  i ? "U+0100-02BA,U+1E00-1E9F,U+20A0-20C0" : "U+0000-00FF,U+0131,U+2000-206F,U+2190-2193"}}`).join("");
// Örnek profil (gerçek bir kişiye ait değil)
const PROFIL = { v: 1, banka: ["vakifbank", "ziraat"], ag: ["ASTOR Şarj", "Trugo", "ZES", "Eşarj"], uyg: ["rotawatt"], arac: "Togg", il: "Antalya",
  araclar: [{ id: "togg-t10x-v2-rwd-uzun-menzil-89-6", marka: "Togg", model: "T10X", surum: "V2 RWD Uzun Menzil", kwh: 89.6, wh: 171, ac: 11, dc: 180, k: "resmi", dk: 26.5, dka: "20-80" }] };
const ISTANBUL = { latitude: 41.043, longitude: 29.0 }, ANTALYA = { latitude: 37.03, longitude: 30.6 }, YOLDA = { latitude: 39.8932, longitude: 30.0846 };
const MERKEZ = { latitude: 36.8969, longitude: 30.7133 };

/* ---------- Senaryolar: s(başlık, süre sn, iş); kancaSn açılış süresi, vurgu ikinci satırın geldiği an ---------- */
const VIDEO = {
  diger: {
    konum: ISTANBUL, yol: "/harita/",
    kanca: ["Araç şarj olurken", "nerede yiyeceksin?"], slogan: "Şarj da yemek de<br><i>aynı durakta.</i>", yer: "Harita → Diğer",
    hazir: async k => { await k.p.locator("#handle .sh-y").click(); await bekle(1500); },
    akis: async (k, s) => {
      await s("Yakınında ne var?<br><i>Kaydır, seç</i>", 3.2, async () => {
        await bekle(500); await k.kaydir(".sbcevre", 400, 0, 1300); await bekle(400); await k.dokun(".chip.pen"); await bekle(500); });
      await s("<i>26 restoran ve kafe</i><br>zinciri tek listede", 3.4, async () => {
        await bekle(500); await k.kaydir("dialog[open] .fs-b", 0, 470, 1100); await bekle(300); await k.kaydir("dialog[open] .fs-b", 0, -470, 800); await bekle(300); });
      await s("Birini ya da<br><i>birkaçını işaretle</i>", 3.8, async () => {
        await k.dokun(k.dugme(/^Burger King: /)); await bekle(450); await k.dokun(k.dugme(/^McDonald's: /)); await bekle(700); await k.dokun("#mzn-ok"); await bekle(700); });
      await s("Yalnızca <i>yakınındaki</i><br>istasyonlar kalsın", 4.2, async () => {
        await bekle(700); await k.dokun(k.dugme(/istasyonu listele$/)); await bekle(700); await k.dokun(".stn >> nth=0"); await bekle(900);
        await k.dokun(k.p.getByText(/^Yakındaki restoran ve kafeler/)); await bekle(900); });
    },
  },
  yolustu: {
    konum: ANTALYA, yol: "/harita/",
    kanca: ["Şarj planı yapmayı sevmiyor musun?", "Yapma o zaman!"], kancaSn: 4, vurgu: 2, kapanisSn: 4, halkaMs: 750,
    slogan: "Gideceğin yeri yaz,<br><i>yol üstünü gör.</i>", yer: "Harita → Nereye?",
    akis: async (k, s) => {
      await s("Gideceğin yeri<br><i>yaz</i>", 5.0, async () => {
        const kutu = k.p.getByRole("combobox", { name: /^Yer ara/ });
        await bekle(500); await k.dokun(kutu); await k.p.keyboard.type("İstanbul", { delay: 150 }); await bekle(700);
        await k.dokun(k.p.getByRole("region", { name: "Arama sonuçları" }).getByRole("button", { name: /^İstanbul/ }).first()); await k.kes(() => bekle(1500)); await bekle(1000); });
      await s("Yoldan ne kadar<br><i>sapacağını seç</i>", 4.0, async () => {
        await k.dokun(k.dugme("Yol üstü istasyonlar")); await bekle(1100); await k.dokun(k.p.getByRole("button", { name: "1 km", exact: true }));
        await k.kes(async () => { await k.p.locator("#sh-h", { hasText: "İstanbul yolunda" }).waitFor(); await bekle(1800); }); await bekle(700); });
      await s("Yol üstündeki istasyonlar<br><i>bir bakışta</i>", 3.0, async () => { await bekle(3000); });
      await s("Menzilini seç,<br><i>varabileceklerini gör</i>", 6.0, async () => {
        await bekle(500); await k.surgu(k.p.getByRole("slider").first(), 0.65, 2300); await bekle(2200); });
      await s("Acelemiz var:<br><i>yalnızca çok hızlı şarj</i>", 4.0, async () => {
        await bekle(700); await k.dokun(k.dugme(/^Çok hızlı DC/)); await bekle(2300); });
      const cip = ad => k.p.locator(".sbcevre .chip", { hasText: ad }), durak = ad => k.p.locator(".stn", { hasText: ad }).first();
      await s("Yemeği<br><i>Köfteci Yusuf'ta</i> yeriz", 10.0, async () => {
        await k.dokun("#handle .sh-y"); await bekle(700); await k.getir(".sbcevre", cip("Starbucks"), 40, 900); await k.dokun(cip("Köfteci")); await bekle(800);
        await k.dokun(k.dugme(/istasyonu listele$/)); await bekle(900); await k.getir("#sh-b", durak("Köfteci Yusuf Sandıklı"), 260, 1200); await bekle(300);
        await k.dokun(durak("Köfteci Yusuf Sandıklı")); await bekle(2300); });
      await s("Kahveyi de<br><i>Starbucks'ta</i> içeriz", 10.0, async () => {
        await k.dokun(k.dugme("Listeye dön")); await bekle(600); await k.getir(".sbcevre", cip("Starbucks"), 40, 500);
        await k.dokun(cip("Köfteci")); await bekle(300); await k.dokun(cip("Starbucks")); await bekle(700);
        await k.getir("#sh-b", durak("Kütahya Merkez"), 260, 1500); await bekle(300); await k.dokun(durak("Kütahya Merkez")); await bekle(2400); });
    },
  },
  rota: {
    konum: ANTALYA, yol: "/rota/",
    kanca: ["Uzun yolda", "şarj hesabı yapma."], slogan: "Rotanı planla,<br><i>rahat yola çık.</i>", yer: "Harita → Nereye? → Rota planla", saat: "2026-12-26T09:00:00+03:00",
    akis: async (k, s) => {
      await s("Nereye gideceğini<br><i>seç</i>", 3.2, async () => {
        await k.dokun(k.p.getByRole("button", { name: /^Nereye\?/ }).last()); await bekle(250);
        const d = k.p.getByRole("dialog", { name: "Nereye?" });
        await k.p.keyboard.type("İstanbul", { delay: 60 }); await bekle(300); await k.dokun(d.getByRole("option", { name: /^İstanbul/ }).first()); await bekle(300);
        await k.dokun(k.dugme("Planla")); });
      await s("Duraklar, süre ve maliyet<br><i>hazır</i>", 4.4, async () => {
        await k.kes(async () => { await k.p.locator(".wk-durak").first().waitFor(); await bekle(2500); });
        await bekle(1500); await k.p.evaluate(() => { let e = document.querySelector("[data-durak]"); while (e && !(e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; e?.setAttribute("data-kay", ""); });
        await k.kaydir("[data-kay]", 0, 330, 1300); await bekle(1100); await k.kaydir("[data-kay]", 0, -330, 500); });
      await s("Öbür yolu mu istersin?<br><i>Haritada dokun</i>", 3.0, async () => {
        await k.dokun(".gb >> nth=0"); await k.kes(() => bekle(1500)); await bekle(1900); });
      await s("Yolda plan değişti mi?<br><i>Yeniden planla</i>", 4.0, async () => {
        await k.p.evaluate(y => { navigator.geolocation.getCurrentPosition = ok => ok({ coords: { ...y, accuracy: 10 }, timestamp: Date.now() }); }, YOLDA);
        await k.dokun(k.dugme(/^Yoldayım/)); await bekle(900); await k.dokun(k.dugme("Kalan yolu planla"));
        await k.kes(async () => { await k.p.getByRole("dialog", { name: "Yoldayım" }).waitFor({ state: "hidden" }); await bekle(2500); }); await bekle(1500); });
    },
  },
  kart: {
    konum: MERKEZ, yol: "/profil/",
    kanca: ["Aynı istasyon,", "daha ucuz şarj?"], slogan: "Kartını seç,<br><i>ucuz şarjı bul.</i>", yer: "Profil → Kartlarım",
    akis: async (k, s) => {
      await s("Kartlarını ve<br>uygulamalarını <i>bir kez seç</i>", 3.4, async () => {
        await bekle(400); await k.dokun(k.dugme(/^Kartlarım/)); await bekle(1800); });
      await s("Sana uyan<br><i>kampanyaları gör</i>", 3.8, async () => {
        await k.kes(async () => { await k.p.keyboard.press("Escape"); await bekle(400); await k.git("/kampanya/"); await bekle(1800); });
        await bekle(700); await k.kaydir("", 0, 560, 1900); await bekle(700); });
      await s("Listeyi <i>kartına göre</i><br>sırala", 3.6, async () => {
        await k.kes(async () => { await k.git("/harita/"); await bekle(3500); await k.p.locator("#handle .sh-y").click(); await bekle(900);
          await k.dugme(/istasyonu listele$/).click(); await bekle(1200); });
        await bekle(500); const sira = k.p.getByRole("combobox", { name: "Sırala" }); await k.isaretle(sira); await sira.selectOption("kamp"); await bekle(1700); });
      await s("İndirimli fiyat<br><i>hazır hesaplanmış</i>", 3.8, async () => {
        await k.kaydir("#sh-b", 0, 330, 1500); await bekle(1700); });
    },
  },
};

/* ---------- Kayıt ---------- */
async function kaydet(b, v, dir) {
  const ctx = await b.newContext({ viewport: EKRAN, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "tr-TR", timezoneId: "Europe/Istanbul",
    geolocation: v.konum, permissions: ["geolocation"] });
  await ctx.addInitScript(p => { try { localStorage.setItem("wk.kurulum", "1"); localStorage.setItem("wk.install", "kuruldu"); localStorage.setItem("wattkac.profil.v1", JSON.stringify(p)); } catch {} }, PROFIL);
  await ctx.route("**/api/olay", r => r.fulfill({ status: 204, body: "" }));
  await ctx.route("**/photon.komoot.io/**", r => r.abort());
  // Saat kaydırılır ama akar: durdurulursa Leaflet döşemeleri görünür yapmaz
  if (v.saat) await ctx.addInitScript(f => { const D = Date; globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + f); } static now() { return D.now() + f; } }; }, new Date(v.saat) - Date.now());
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", e => console.log("sayfa hatası:", e.message));
  // Dokunma halkası: üst katmandadır (popover), pencerelerin de üstünde görünür. Köşedeki piksel sabit sahnede de kare akıtır.
  const donat = () => p.evaluate(() => {
    if (document.getElementById("dokun")) return;
    const t = document.createElement("div"); t.id = "dokun"; t.popover = "manual";
    t.style.cssText = "position:fixed;inset:auto;margin:-24px 0 0 -24px;width:48px;height:48px;min-width:0;min-height:0;padding:0;border-radius:50%;background:rgba(255,212,0,.42);border:3px solid #E0A100;pointer-events:none;box-sizing:border-box";
    document.body.append(t);
    const x = document.createElement("div"); x.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;z-index:100001;pointer-events:none"; document.body.append(x);
    let i = 0; (function f() { x.style.background = i++ % 2 ? "rgba(0,0,0,.01)" : "rgba(0,0,0,.02)"; requestAnimationFrame(f); })(); });
  const git = async yol => { await p.goto(URL_ + yol); await donat(); };
  await git(v.yol); await bekle(5500);
  const kareler = [], sahneler = []; let kesik = [];
  const halka = (x, y) => p.evaluate(([x, y]) => { const t = document.getElementById("dokun"); if (t.matches(":popover-open")) t.hidePopover(); t.style.left = x + "px"; t.style.top = y + "px"; t.showPopover();
    t.animate([{ transform: "scale(1.5)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 180 }); }, [x, y]);
  const gizle = () => p.evaluate(() => { const t = document.getElementById("dokun"); if (t?.matches(":popover-open")) t.hidePopover(); });
  const k = { p, git,
    dugme: name => p.getByRole("button", { name }).first(),
    isaretle: async el => { const q = await el.boundingBox(); await halka(q.x + q.width / 2, q.y + q.height / 2); await bekle(v.halkaMs || 380); await gizle(); },
    dokun: async sel => { const el = typeof sel === "string" ? p.locator(sel) : sel; await el.waitFor(); await k.isaretle(el); await el.click(); },
    // Öğe, kabının başından `pay` kadar içeride görünene dek yumuşak kaydırır
    getir: async (kap, el, pay, ms) => { const [a, q] = [await p.locator(kap).boundingBox(), await el.boundingBox()], yatay = kap === ".sbcevre";
      await k.kaydir(kap, yatay ? q.x - a.x - pay : 0, yatay ? 0 : q.y - a.y - pay, ms); },
    // Sürgü parmakla çekilir: halka tutamakla birlikte gider
    surgu: async (el, oran, ms) => { const q = await el.boundingBox(), y = q.y + q.height / 2, x0 = q.x + q.width - 12, x1 = q.x + q.width * oran, n = Math.round(ms / 40);
      await halka(x0, y); await bekle(350); await p.mouse.move(x0, y); await p.mouse.down();
      for (let i = 1; i <= n; i++) { const a = i / n, x = x0 + (x1 - x0) * (a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2); await p.mouse.move(x, y);
        await p.evaluate(x => { document.getElementById("dokun").style.left = x + "px"; }, x); await bekle(30); }
      await p.mouse.up(); await bekle(150); await gizle(); },
    kes: async is => { const a = Date.now() / 1000; await is(); kesik.push([a, Date.now() / 1000]); },
    kaydir: (sel, dx, dy, ms) => p.evaluate(([sel, dx, dy, ms]) => new Promise(r => { const el = sel ? document.querySelector(sel) : document.scrollingElement, x0 = el.scrollLeft, y0 = el.scrollTop, t0 = performance.now();
      (function f(t) { const a = Math.min(1, Math.max(0, (t - t0) / ms)), e = a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2; el.scrollTo({ left: x0 + dx * e, top: y0 + dy * e, behavior: "instant" }); a < 1 ? requestAnimationFrame(f) : r(); })(t0); }), [sel, dx, dy, ms]) };
  // Ön geçiş: aynı adımlar kaydedilmeden bir kez yapılır; harita döşemeleri önbelleğe girer, kayıtta gri zemin görünmez
  if (v.hazir) await v.hazir(k);
  await v.akis(k, (_b, _sn, is) => is()); kesik = [];
  // Ön geçişte kalan harita görünümü ve seçimler silinir: kayıt temiz başlar
  await p.goto(URL_ + "/icons/favicon-32.png"); await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await git(v.yol); await bekle(4500);
  if (v.hazir) await v.hazir(k);
  const cdp = await ctx.newCDPSession(p);
  cdp.on("Page.screencastFrame", f => { const d = path.join(dir, `ham${String(kareler.length).padStart(5, "0")}.jpg`); fs.writeFileSync(d, Buffer.from(f.data, "base64")); kareler.push([d, f.metadata.timestamp]);
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 93, maxWidth: 780, maxHeight: 1380, everyNthFrame: 1 });
  await bekle(500);
  await v.akis(k, async (baslik, sn, is) => { kesik = []; const a = Date.now() / 1000; await is(); sahneler.push({ baslik, sn, a, z: Date.now() / 1000, kesik }); });
  await cdp.send("Page.stopScreencast"); await bekle(200); await ctx.close();
  return { kareler, sahneler };
}

/** Sahnenin kesintiler çıkarılmış süresi, hedef süreye yayılır: her video karesine o andaki ham kare. */
function kareSirasi({ kareler, sahneler }) {
  const sira = []; let i = 0;
  for (const s of sahneler) {
    const net = s.z - s.a - s.kesik.reduce((t, [a, z]) => t + z - a, 0), n = Math.round(s.sn * FPS); s.hiz = +(net / s.sn).toFixed(2);
    for (let j = 0; j < n; j++) {
      let t = s.a + net * j / n;
      for (const [a, z] of s.kesik) if (t >= a) t += z - a;
      while (i + 1 < kareler.length && kareler[i + 1][1] <= t) i++;
      sira.push(kareler[i][0]);
    }
  }
  return sira;
}

/* ---------- Kartlar ---------- */
const STIL = `${YAZI}*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;font-family:PJS;color:#0F1B3D;text-align:center;background:transparent}
 h1,h2 span{isolation:isolate;display:block}/* vurgu, üst satırdaki ş/ğ kuyruklarının arkasında kalır */
 i{position:relative;z-index:-1;font-style:normal;background:#FFD400;border-radius:18px;padding:0 16px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
 .z{position:absolute;inset:0;background:radial-gradient(1050px 750px at 50% -4%,rgba(255,212,0,.34),transparent 70%),radial-gradient(950px 820px at 0 100%,rgba(14,116,144,.13),transparent 70%),#fff}
 .orta{position:absolute;inset:0 70px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:56px;padding-bottom:120px}
 h1{font-size:104px;font-weight:800;letter-spacing:-3.5px;line-height:1.2}h2{position:absolute;left:40px;right:40px;top:185px;height:180px;display:grid;place-content:center;font-size:62px;font-weight:800;letter-spacing:-1.8px;line-height:1.3}
 .tel{position:absolute;left:${TEL.x - 14}px;top:${TEL.y - 14}px;width:${TEL.w + 28}px;height:${TEL.h + 28}px;border-radius:${TEL.r + 14}px;background:#0F1B3D;box-shadow:0 40px 90px rgba(15,27,61,.28)}
 .alt{position:absolute;left:0;right:0;bottom:120px}.alt img{height:58px}
 .ad{font-size:56px;font-weight:800;color:#0E7490}.yer{background:#0F1B3D;color:#fff;border-radius:999px;padding:24px 54px;font-size:42px;font-weight:800}.gizli{visibility:hidden}`;
async function kartlar(b, v, sahneler, dir) {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const ciz = async (ad, html) => { await p.setContent(`<html lang="tr"><style>${STIL}</style><body>${html}</body></html>`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(dir, ad + ".png"), omitBackground: true }); };
  const kanca = g => `<div class="z"></div><div class="orta"><img src="${LOGO}" height="110"><h1>${v.kanca[0]}<br><i class="${g}">${v.kanca[1]}</i></h1></div>`;
  const son = g => `<div class="z"></div><div class="orta"><img src="${LOGO}" height="130"><h1>${v.slogan}</h1><div class="ad ${g}">wattkac.com</div><div class="yer ${g}">${v.yer}</div></div>`;
  await ciz("zemin", `<div class="z"></div><div class="tel"></div><div class="alt"><img src="${LOGO}"></div>`);
  await ciz("maske", `<style>body{background:#000}</style><div style="position:absolute;left:0;top:0;width:${TEL.w}px;height:${TEL.h}px;border-radius:${TEL.r}px;background:#fff"></div>`);
  await ciz("kanca1", kanca("gizli")); await ciz("kanca2", kanca("")); await ciz("son1", son("gizli")); await ciz("son2", son(""));
  for (const [i, s] of sahneler.entries()) await ciz("b" + i, `<h2><span>${s.baslik}</span></h2>`);
  await p.close();
}

/* ---------- Kurgu ---------- */
function kurgula(v, sahneler, dir) {
  const KANCA = v.kancaSn || 2.4, vurgu = v.vurgu || 0.55;
  const KAPANIS = v.kapanisSn || 3, ekran = sahneler.reduce((t, s) => t + s.sn, 0), TOPLAM = KANCA + ekran + KAPANIS;
  const f = n => path.join(dir, n), son = TOPLAM - KAPANIS;
  const resim = n => ["-framerate", String(FPS), "-i", f(n + ".png")];
  // Resim bir kez çözülür, süzgeçte yinelenir (her karede yeniden çözmek kurguyu çok yavaşlatıyor)
  const don = `loop=-1:1:0,setpts=N/${FPS}/TB,trim=duration=${TOPLAM}`, SERIT = { y: 150, h: 240 };
  const giris = [...resim("zemin"), "-framerate", String(FPS), "-i", f("k%05d.jpg"), ...resim("maske"), ...resim("kanca1"), ...resim("kanca2"), ...resim("son1"), ...resim("son2"), ...sahneler.flatMap((_, i) => resim("b" + i))];
  const x = [`[1:v]scale=${TEL.w}:${TEL.h}:flags=lanczos,format=rgba,tpad=start_mode=clone:start_duration=${KANCA}:stop_mode=clone:stop_duration=${KAPANIS + 1}[ek]`,
    `[2:v]crop=${TEL.w}:${TEL.h}:0:0,format=gray,${don}[ms]`, "[ek][ms]alphamerge[tel]", `[0:v]${don}[z0]`, `[z0][tel]overlay=${TEL.x}:${TEL.y}:shortest=0[t0]`];
  let bas = KANCA, son_ = "t0";
  sahneler.forEach((s, i) => { const z = bas + s.sn;
    x.push(`[${7 + i}:v]crop=1080:${SERIT.h}:0:${SERIT.y},format=rgba,${don},fade=in:st=${bas.toFixed(2)}:d=0.25:alpha=1,fade=out:st=${(z - 0.2).toFixed(2)}:d=0.2:alpha=1[y${i}]`,
      `[${son_}][y${i}]overlay=0:'${SERIT.y}+36*pow(1-min(1,max(0,(t-${bas.toFixed(2)})/0.35)),3)':enable='between(t,${bas.toFixed(2)},${z.toFixed(2)})'[c${i}]`); son_ = "c" + i; bas = z; });
  x.push(`[4:v]format=rgba,${don},fade=in:st=${vurgu}:d=0.2:alpha=1[k2]`, `[3:v]format=rgba,${don}[k1];[k1][k2]overlay=0:0,format=rgba` + `,fade=out:st=${KANCA - 0.35}:d=0.35:alpha=1[k]`, `[${son_}][k]overlay=0:0:enable='lt(t,${KANCA})'[m]`,
    `[6:v]format=rgba,${don},fade=in:st=${son + 0.6}:d=0.25:alpha=1[s2]`, `[5:v]format=rgba,${don}[s1];[s1][s2]overlay=0:0,format=rgba,fade=in:st=${son}:d=0.35:alpha=1[s]`, `[m][s]overlay=0:0:enable='gte(t,${son})',format=yuv420p[o]`);
  const mp4 = path.join(cikti, AD + ".mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...giris, "-filter_complex", x.join(";"), "-map", "[o]", "-t", String(TOPLAM), "-r", String(FPS), "-c:v", "libx264", "-crf", "19", "-preset", "medium", "-movflags", "+faststart", mp4], { stdio: "inherit" });
  fs.copyFileSync(f("kanca2.png"), path.join(cikti, AD + "_kapak.png"));
}

(async () => {
  const v = VIDEO[AD]; if (!v) throw new Error("video: " + Object.keys(VIDEO).join(", "));
  const dir = path.join(cikti, "_" + AD); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ["--lang=tr-TR"], env: { ...process.env, LANG: "tr_TR.UTF-8", LANGUAGE: "tr" } });
  const kayit = await kaydet(b, v, dir);
  kareSirasi(kayit).forEach((d, i) => fs.symlinkSync(d, path.join(dir, `k${String(i).padStart(5, "0")}.jpg`)));
  await kartlar(b, v, kayit.sahneler, dir); await b.close();
  kurgula(v, kayit.sahneler, dir);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(AD, "ham kare", kayit.kareler.length, "hız", kayit.sahneler.map(s => s.hiz).join(" "));
})().catch(e => { console.error(AD, String(e).slice(0, 600)); process.exit(1); });
