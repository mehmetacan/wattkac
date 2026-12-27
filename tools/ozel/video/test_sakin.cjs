// "Sakın yoruma TEST yazma!" Reels videosu: arabada atışma, sonra Android testine çağrı (1080×1920, 30 fps, sesli: Aslı + Celal).
// Çizimler: kanca_cizim.js, kurgu: play_test.cjs ile aynı. ses.wav: Aslı 0. sn'den, Celal 10. sn'den başlar.
// Kullanım: node tools/ozel/video/test_sakin.cjs <çıktı-klasörü> <ses.wav>   → test_sakin.mp4 + test_sakin_kapak.png
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { spawn, execFileSync } = require("child_process");
const dir = path.resolve(process.argv[2]), KOK = path.resolve(__dirname, "../../.."), FPS = 30, TOPLAM = 13;
// Seslendirme: [kayıttaki baş, son, videodaki sn]
const SES = [[0, 1.32, .05], [10, 10.7, 1.42], [1.42, 4.3, 2.0], [11.02, 12.2, 4.95], [4.42, 4.98, 6.1], [5.14, 6.15, 6.65], [12.6, 15.3, 7.95], [15.56, 16.55, 10.75]];
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(path.resolve(KOK, f)).toString("base64");
const LOGO = b64("media/logo/wattkac-yazi-acik-zemin.png", "image/png"), IKON = b64("site/icons/icon-512.png", "image/png");
const YAZI = ["latin", "latin-ext"].map((a, i) => `@font-face{font-family:PJS;font-weight:200 800;src:url(${b64(`site/fonts/plus-jakarta-sans-${a}-wght-normal.woff2`, "font/woff2")}) format("woff2");unicode-range:${i ? "U+0100-02BA,U+1E00-1E9F,U+20A0-20C0" : "U+0000-00FF,U+0131,U+2000-206F,U+2190-2193"}}`).join("");
const CIZIM = fs.readFileSync(path.join(__dirname, "kanca_cizim.js"), "utf8").replace("window.YARDIM = { kis, yum, sek, araba };", "window.YARDIM = { kis, yum, sek, sal, zip, g, yazi, kutu, golge, maskot, balon, atisma, konusan, araba, agacD, yolZ, damga, N, S, T, K, Y, G };");

/* global window, document */
function sahne({ LOGO, IKON }) {
  const { kis, yum, sek, sal, zip, g, yazi, kutu, golge, maskot, balon, atisma, konusan, araba, agacD, yolZ, damga, N, S, T, K, Y, G } = window.YARDIM;
  const pop = (u, b, x, y, ic, r = 0) => u < b ? "" : g(x, y, sek((u - b) / .4), ic, r);
  const vurgu = (y, t, b, w, f = S, c = N) => kutu(-w / 2, y - b * .98, w, b * 1.34, 24, f) + yazi(0, y, t, b, c);
  const alan = (u, y, metin) => g(540, y, 1, `${kutu(-440, -80, 880, 160, 80, "#fff", 'stroke="#DCE3EE" stroke-width="6"')}<circle cx="-360" r="50" fill="${S}"/>${yazi(-360, 20, "🙂", 58)}<text x="-280" y="22" font-size="64" fill="${N}" style="text-anchor:start">${metin}</text>${yazi(320, 18, "Gönder", 48, T)}`);
  const L = [[-.3, 1.4, 1, ["Sakın yoruma", "TEST yazma!"]], [1.4, 2, 0, ["Niye ki?"]], [2, 4.9, 1, ["Yazanlar WattKaç'ın", "Android uygulamasını", "herkesten önce deniyor!"]], [4.9, 6.05, 0, ["E, ben", "yazdım bile!"]], [6.05, 6.6, 1, ["NE!"]], [6.6, 9, 1, ["Bana yer", "kaldı mı?"]]];
  const SAHNE = [
    [7.75, u => { const d = u * 900, k = konusan(u, L), sok = u > 6.05 && u < 6.6; return `<rect width="1080" height="1920" fill="#EAF4FA"/><rect y="1400" width="1080" height="520" fill="#CDE8D8"/>` + agacD(1410, d * .55) + yolZ(1400, d)
      + araba(540 + (sok ? 14 * sal(u, 12) : 0), 1500, 1.9, { a: d / 60 * 57.3, konusan: k, r: (sok ? 2.4 : .7) * sal(u, sok ? 12 : 5) })
      + (u < 4.9 ? g(540, 330, u < .25 ? 1.12 - .48 * u : 1, vurgu(0, "SAKIN YAZMA!", 116, 960, K, "#fff"), -3) : pop(u, 4.95, 540, 330, alan(u, 0, "TEST").replace("translate(540 0)", "translate(0 0)"))) + damga(540, 520, "Gönderildi ✓", 74, (u - 5.25) / .2, Y, -4)
      + atisma(u, L, { 0: [700, 900], 1: [u > 2 && u < 4.9 ? 520 : 430, u > 2 && u < 4.9 ? 860 : 900] }, sok ? 120 : u > 2 && u < 4.9 ? 66 : 84); }],
    [9, u => { const n = Math.floor(kis((u - 1.5) / .6) * 4), cek = yum((u - 2.3) / .15); return `<rect y="1500" width="1080" height="420" fill="#E3EAF3"/>` + pop(u, .05, 540, 290, yazi(0, 0, "📱 Android telefonun varsa", 66)) + pop(u, 1.1, 540, 645, vurgu(28, "TEST", 230, 760)) + pop(u, .7, 540, 410, yazi(0, 0, "yoruma", 84, G)) + pop(u, 2, 540, 865, yazi(0, 0, "yaz", 104))
      + pop(u, .9, 540, 1005, alan(u, 0, "TEST".slice(0, n) + (u % .5 < .28 && cek < 1 ? "|" : "")).replace("translate(540 0)", "translate(0 0)")) + pop(u, 2.95, 540, 1170, yazi(0, 0, "Biz sana özelden yazalım 💛", 62))
      + maskot(540, 1500 - 22 * zip(u, 1.5), .8, { agiz: "dis", by: -.8, kapak: goz(u) }) + pop(u, 3.4, 540, 1770, `<image href="${LOGO}" x="-210" y="-49" width="420" height="98"/>`); }],
  ];
  const goz = u => u % 1.9 > 1.78 ? 1 : 0;
  const el = document.getElementById("c");
  window.ciz = t => { let b = 0, i = 0; while (i < SAHNE.length - 1 && t >= b + SAHNE[i][0]) b += SAHNE[i++][0]; const u = t - b, gir = i ? yum(u / .22) : 1; el.innerHTML = `<g transform="translate(${(1 - gir) * 160} 0)" opacity="${gir}">${SAHNE[i][1](u)}</g>`; };
}

/** Telifsiz, burada üretilen yumuşak marimba döngüsü (Do–La m–Fa–Sol, 112 bpm). */
const MUZIK = `
import numpy as np, wave, sys
R=48000; T=${TOPLAM}; x=np.zeros(int(R*(T+2))); v=60/112
def nota(t,m,s,d,h):
    n=int(R*d); a=np.arange(n)/R; f=440*2**((m-69)/12); y=(np.sin(2*np.pi*f*a)+h*np.sin(2*np.pi*f*4*a)*np.exp(-a*14))*np.exp(-a*(5/d))*np.minimum(1,a/.004)
    i=int(R*t); e=min(len(x),i+n); x[i:e]+=s*y[:e-i]
ak=[(48,[60,64,67,72]),(45,[57,60,64,69]),(41,[57,60,65,69]),(43,[59,62,67,71])]; de=[0,2,1,3,2,1,3,2]
rng=np.random.default_rng(1); t=0; k=0
while t<T-1.2:
    b,n=ak[k%4]
    for i in range(8): nota(t+i*v/2,n[de[i]]+12,.20 if i%2==0 else .13,.7,.35)
    for i in (0,2): nota(t+i*v,b,.34,1.0,.05)
    for i in range(4):
        q=int(R*(t+(i+.5)*v)); z=rng.standard_normal(1800)*np.exp(-np.arange(1800)/260)*.035; x[q:q+1800]+=z
    t+=4*v; k+=1
nota(T-1.3,72,.25,1.3,.3); nota(T-1.3,76,.2,1.3,.3); nota(T-1.3,48,.3,1.3,.05)
x=x[:int(R*T)]; x[-R//2:]*=np.linspace(1,0,R//2); x*=.6/np.abs(x).max()
w=wave.open(sys.argv[1],'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())`;

(async () => {
  const html = path.join(dir, "test_sakin.html");
  fs.writeFileSync(html, `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${YAZI}body{margin:0;overflow:hidden;background:linear-gradient(#fff,#EEF3F9)}svg{display:block;font-family:PJS,"Noto Color Emoji"}text{text-anchor:middle;font-weight:800;letter-spacing:-.02em}.ag{fill:none;stroke-linecap:round;stroke-linejoin:round}.ag:not([stroke]){stroke:#0F1B3D}.ag:not([stroke-width]){stroke-width:13px}</style><body><svg id="c" viewBox="0 0 1080 1920" width="1080" height="1920"></svg><script>${CIZIM}</script></body></html>`);
  const b = await chromium.launch();
  const sayfa = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", e => console.log("sahne hatası:", e.message)); await p.goto("file://" + html); await p.evaluate(sahne, { LOGO, IKON }); await p.evaluate(() => { window.ciz(1); return document.fonts.ready; }); return p; };
  const cek = async (p, t, ek) => { await p.evaluate(t => window.ciz(t), t); return p.screenshot({ type: "jpeg", quality: 95, ...ek }); };
  if (process.env.WK_KARE) { const p = await sayfa(); for (const t of process.env.WK_KARE.split(",")) await cek(p, +t, { path: path.join(dir, `kare_${t}.jpg`) }); return b.close(); }
  const wav = path.join(dir, "muzik.wav"); execFileSync("python3", ["-c", MUZIK, wav]);
  const P = await Promise.all(Array.from({ length: 4 }, sayfa)), KN = TOPLAM * FPS;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-i", wav, "-i", path.resolve(process.argv[3]), "-filter_complex",
    `[2:a]aresample=48000,loudnorm=I=-15:TP=-2,aresample=48000,asplit=${SES.length}${SES.map((_, i) => `[s${i}]`).join("")};${SES.map(([a, z, t], i) => `[s${i}]atrim=${a}:${z},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${(z - a - .04).toFixed(3)}:d=0.04,adelay=${Math.round(t * 1000)}:all=1[p${i}]`).join(";")};${SES.map((_, i) => `[p${i}]`).join("")}amix=inputs=${SES.length}:normalize=0,apad=whole_dur=${TOPLAM},asplit[k][v];[1:a]volume=-16dB[m];[m][k]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=350[md];[md][v]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.84:level=0[a]`,
    "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-crf", "19", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-t", String(TOPLAM), "-movflags", "+faststart", path.join(dir, "test_sakin.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < KN; i += P.length) for (const k of await Promise.all(P.map((p, j) => i + j < KN ? cek(p, (i + j) / FPS) : null))) if (k && !ff.stdin.write(k)) await new Promise(r => ff.stdin.once("drain", r));
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); await cek(P[0], .8, { type: "png", quality: undefined, path: path.join(dir, "test_sakin_kapak.png") }); await b.close();
})();
