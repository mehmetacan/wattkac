// "Beş dakikalık park" montajı: çizilmiş planlar + altyazı + uygulamanın gerçek ekranı + kapanış (1080×1920, 24 kare/sn). KLASOR=… node park_montaj.cjs [WK_KARE=1,5]
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const D = path.resolve(process.env.KLASOR) + "/", KOK = process.env.KOK || path.resolve(__dirname, "../../../.."), FPS = 24;
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(f).toString("base64");
const SV = JSON.parse(fs.readFileSync(D + "film/agiz.json")), PLAN = Object.entries(SV.SAAT); let s = 0; const BAS = {}; for (const [p, d] of PLAN) { BAS[p] = s; s += d; }
const EK = s, SON = EK + 3.3, TOPLAM = SON + 2.5;
const YZ = { A: ["k", "Abi, burası<br>şarj yeri!"], B: ["e", "Beş dakika<br>duracağım."], C: ["k", "Araban<br>elektrikli mi?"], D: ["e", "Camları<br>elektrikli."], E: ["f", "Yakında boş<br>soket var, gel!"] };
const ALT = SV.SOZ.filter(([p]) => YZ[p]).map(([p, a, b]) => ({ a: BAS[p] + a - .04, b: BAS[p] + Math.min(SV.SAAT[p], b + .3), k: YZ[p][0], y: YZ[p][1] }));
const F = ["latin", "latin-ext"].map((a, i) => `@font-face{font-family:P;font-weight:200 800;src:url(${b64(`${KOK}/site/fonts/plus-jakarta-sans-${a}-wght-normal.woff2`, "font/woff2")});unicode-range:${i ? "U+0100-02BA,U+1E00-1E9F" : "U+0000-00FF,U+0131,U+2000-206F"}}`).join("");
const CSS = `${F}*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;overflow:hidden;font-family:P;font-weight:800;color:#0F1B3D;letter-spacing:-.025em;text-align:center;background:#EEF4F8}
#film{position:absolute;inset:0;width:1080px;height:1920px}#alt{position:absolute;left:60px;right:60px;top:1345px;height:240px;display:grid;place-content:center;font-size:76px;line-height:1.16}#alt span{color:#fff;padding:20px 46px 30px;border-radius:40px;box-shadow:0 16px 44px #0f1b3d55}.k span{background:#5049C4}.e span{background:#2F3A4F}.f span{background:#0F5B57}
#ek,#son{position:absolute;inset:0;background-size:cover;background-position:center}#ek:before,#son:before{content:"";position:absolute;inset:0;background:#f3f8fbcc}
#bas{position:absolute;left:40px;right:40px;top:128px;font-size:64px;line-height:1.15}mark{background:#FFCC14;color:inherit;border-radius:18px;padding:0 16px}
#tel{position:absolute;left:206px;top:310px;width:668px;height:1274px;border-radius:78px;background:#0B1430;padding:14px;box-shadow:0 0 0 3px #3a4668,0 50px 110px #0f1b3d66}#ic{position:relative;width:640px;height:1246px;border-radius:64px;overflow:hidden;background:#fff}#ic img{position:absolute;left:0;top:0;width:640px;height:1247px}
#dok{position:absolute;width:96px;height:96px;margin:-48px;border-radius:50%;background:#0e749055;border:6px solid #0E7490;opacity:0}#hal{position:absolute;border:7px solid #17984A;border-radius:26px;opacity:0;box-shadow:0 0 0 900px #0f1b3d00}
#dip{position:absolute;left:0;right:0;top:1606px;font-size:29px;font-weight:700;letter-spacing:0}
#faz{position:absolute;left:290px;width:500px;top:118px;filter:drop-shadow(0 0 26px #ffcc1488)}#kart{position:absolute;left:60px;right:60px;top:700px;background:#fff;border-radius:60px;padding:70px 30px 66px;box-shadow:0 30px 80px #0f1b3d40}#kart img{height:150px;display:block;margin:0 auto 46px}#kart p{font-size:88px;line-height:1.2}#kart small{display:block;font-size:58px;color:#0E7490;margin-top:34px}`;
const im = a => b64(D + `ekran/d${a}.jpg`, "image/jpeg");
const TARIH = process.env.WK_TARIH || "31 Aralık 2026";
const GOV = `<canvas id="film" width="1080" height="1920"></canvas><div id="alt"></div><div id="ek"><div id="bas">Faz'a sor: <mark>nerede boş var?</mark></div><div id="tel"><div id="ic"><img id="i1" src="${im(1)}"><img id="i2" src="${im(2)}"><img id="i3" src="${im(3)}"><i id="hal"></i><i id="dok"></i></div></div><div id="dip">Gerçek uygulama ekranı · Üsküdar · ${TARIH}</div></div>
<div id="son"><img id="faz" src="${b64(D + "film/faz.png", "image/png")}"><div id="kart"><img src="${b64(KOK + "/media/logo/wattkac-yazi-acik-zemin.png", "image/png")}"><p>Tartışma,<br><mark>boş olanı bul!</mark></p><small>wattkac.com</small></div></div>`;
(async () => {
  const b = await chromium.launch(), sayfa = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); await p.setContent(`<style>${CSS}</style>${GOV}`); await p.evaluate(async v => { Object.assign(window, v);
      await document.fonts.load("800 60px P", "Şğı"); await Promise.all([...document.images].map(i => i.decode()));
      const E = x => document.getElementById(x), yum = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, yay = (t, a) => t <= a ? 0 : 1 - Math.exp(-9 * (t - a)) * Math.cos(16 * (t - a));
      window.ciz = async (t, kare) => {
        const f = t < EK; E("film").style.display = f ? "" : "none"; E("ek").style.display = !f && t < SON ? "" : "none"; E("son").style.display = t >= SON ? "" : "none";
        if (f) { const i = new Image(); i.src = kare; await i.decode(); const c = E("film").getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(i, 0, 0, 1080, 1920); }
        const k = ALT.find(q => t >= q.a && t < q.b), a = E("alt"); a.style.display = k ? "" : "none"; if (k) { a.className = k.k; a.innerHTML = `<span>${k.y}</span>`; a.style.transform = `scale(${.75 + .25 * yay(t, k.a - .04)})`; }
        const u = t - EK, g = yay(u, -.05); E("tel").style.transform = `translateY(${(1 - g) * 260}px) scale(${.92 + .08 * g})`; E("bas").style.transform = `scale(${.8 + .2 * yay(u, 0)})`;
        E("i2").style.opacity = yum(.95, 1.1, u); E("i3").style.opacity = u > 1.85 ? 1 : 0; const kay = 1 - yum(1.85, 2.15, u); E("i3").style.clipPath = kay > 0 ? "inset(228px 0 0 0)" : "none"; if (kay > 0) E("i3").style.transform = `translateY(${kay * 560}px)`; else E("i3").style.transform = "";
        const d = E("dok"), n = u < 1.3 ? [560, 1160, .78] : [320, 1099, 1.72], q = Math.max(0, 1 - Math.abs(u - n[2]) / .2); d.style.left = n[0] + "px"; d.style.top = n[1] + "px"; d.style.opacity = q; d.style.transform = `scale(${1.25 - .35 * q})`;
        const h = E("hal"), z = yay(u, 2.3); h.style.cssText += `;left:16px;top:586px;width:608px;height:208px;opacity:${u > 2.3 ? 1 : 0};transform:scale(${1.12 - .12 * z})`;
        E("kart").style.transform = `scale(${.8 + .2 * yay(t, SON)})`; };
    }, { ALT, EK, SON }); return p; };
  const N = Math.round(TOPLAM * FPS), zemin = b64(D + "film/zemin.jpg", "image/jpeg");
  const kaynak = t => { let p = PLAN.findLast(([p]) => t >= BAS[p] - 1e-6)[0]; const y = `${D}film/${p}/${p === "E" ? "kare" : "kb"}/`; let i = Math.round((t - BAS[p]) * FPS); while (i > 0 && !fs.existsSync(y + String(i).padStart(4, "0") + ".jpg")) i--; return b64(y + String(i).padStart(4, "0") + ".jpg", "image/jpeg"); };
  const P = await Promise.all([1, 2, 3].map(sayfa)); for (const p of P) await p.addStyleTag({ content: `#ek,#son{background-image:url(${zemin})}` });
  const cek = async (p, t) => { await p.evaluate(([t, k]) => window.ciz(t, k), [t, t < EK ? kaynak(t) : null]); return p.screenshot({ type: "jpeg", quality: 95 }); };
  if (process.env.WK_KARE) { for (const t of process.env.WK_KARE.split(",")) fs.writeFileSync(D + `film/ek/k_${t}.jpg`, await cek(P[0], +t)); return b.close(); }
  const ses = D + "film/ses.wav", v = fs.existsSync(ses), ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "24", "-i", "-", ...(v ? ["-i", ses, "-c:a", "aac", "-b:a", "192k"] : []), "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", D + "park.mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < N; i += 3) for (const k of await Promise.all(P.map((p, j) => i + j < N ? cek(p, (i + j) / FPS) : null))) if (k && !ff.stdin.write(k)) await new Promise(r => ff.stdin.once("drain", r));
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); console.log("SÜRE", TOPLAM, "plan", JSON.stringify(BAS), "ekran", EK, "kapanış", SON); await b.close();
})();
