// "Google Play'e geliyoruz, gönüllü test ekibi arıyoruz" Reels videosu (1080×1920, 30 fps, açık tema, kendi üretilen müzik + seslendirme).
// Çizimler: kanca_cizim.js. Kullanım: node tools/ozel/video/play_test.cjs <çıktı-klasörü> <uygulama-ekranı.png> <seslendirme.mp3>   → play_test.mp4 + play_test_kapak.png
// Yalnızca kareye bakmak için: WK_KARE=1.5,6 (sn)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), { spawn, execFileSync } = require("child_process");
const dir = path.resolve(process.argv[2]), KOK = path.resolve(__dirname, "../../.."), FPS = 30, TOPLAM = 25.5;
// Seslendirme (Celal): [kayıttaki baş, son, videodaki sn]; sahne süreleri buna göre
const SES = [[0, 2.5, .3], [2.58, 7.4, 3], [7.62, 11.42, 8.2], [11.68, 16.42, 12.4], [16.65, 20, 18.05], [20.13, 22.6, 21.65]];
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(path.resolve(KOK, f)).toString("base64");
const LOGO = b64("media/logo/wattkac-yazi-acik-zemin.png", "image/png"), IKON = b64("site/icons/icon-512.png", "image/png"), EKR = b64(path.resolve(process.argv[3]), "image/png");
const YAZI = ["latin", "latin-ext"].map((a, i) => `@font-face{font-family:PJS;font-weight:200 800;src:url(${b64(`site/fonts/plus-jakarta-sans-${a}-wght-normal.woff2`, "font/woff2")}) format("woff2");unicode-range:${i ? "U+0100-02BA,U+1E00-1E9F,U+20A0-20C0" : "U+0000-00FF,U+0131,U+2000-206F,U+2190-2193"}}`).join("");
const CIZIM = fs.readFileSync(path.join(__dirname, "kanca_cizim.js"), "utf8").replace("window.YARDIM = { kis, yum, sek, araba };", "window.YARDIM = { kis, yum, sek, sal, zip, g, yazi, kutu, golge, maskot, balon, N, S, T, K, Y, G };");

/* global window, document */
function sahne({ LOGO, IKON, EKR }) {
  const { kis, yum, sek, sal, zip, g, yazi, kutu, golge, maskot, balon, N, S, T, K, Y, G } = window.YARDIM;
  const pop = (u, b, x, y, ic, r = 0) => u < b ? "" : g(x, y, sek((u - b) / .4), ic, r);
  const vurgu = (y, t, b, w, f = S, c = N) => kutu(-w / 2, y - b * .98, w, b * 1.34, 24, f) + yazi(0, y, t, b, c);
  const zemin = y => `<rect y="${y}" width="1080" height="${1920 - y}" fill="#E3EAF3"/>`;
  const telefon = (ic, renk = N) => `${kutu(-215, -440, 430, 880, 66, renk)}<clipPath id="ek"><rect x="-199" y="-424" width="398" height="848" rx="52"/></clipPath><g clip-path="url(#ek)"><rect x="-199" y="-424" width="398" height="848" fill="#F4F7FB"/>${ic}</g>`;
  const madde = (u, b, y, em, t) => { const p = yum((u - b) / .35); return p <= 0 ? "" : `<g opacity="${p}" transform="translate(${540 + 90 * (1 - p)} ${y})">${kutu(-430, -72, 860, 144, 40, "#fff", 'stroke="#DCE3EE" stroke-width="5"')}${yazi(-350, 24, em, 66)}<text x="-270" y="19" font-size="52" fill="${N}" style="text-anchor:start">${t}</text></g>`; };
  const goz = u => u % 1.9 > 1.78 ? 1 : 0;
  const SAHNE = [
    // 1 · Google Play'e geliyoruz
    [2.85, u => zemin(1500) + pop(u, -.4, 540, 420, yazi(0, 0, "WattKaç", 120)) + pop(u, .1, 540, 590, vurgu(0, "Google Play'e", 112, 850)) + pop(u, .45, 540, 755, yazi(0, 0, "geliyor! 🎉", 112))
      + g(330, 1190 - 14 * zip(u, 1.2), .72, telefon(`<image href="${IKON}" x="-120" y="-170" width="240" height="240" clip-path="inset(0 round 54px)"/>${yazi(0, 130, "WattKaç", 58)}${kutu(-140, 190, 280, 86, 43, "#DCE3EE")}${kutu(-140, 190, 280 * yum((u - .8) / 2), 86, 43, Y)}${yazi(0, 247, "Yakında", 42, u > 1.7 ? "#fff" : N)}`), -5)
      + maskot(790, 1370 - 26 * zip(u, 1.6), .86, { agiz: "dis", bx: -.7, by: -.3, kapak: goz(u) })],
    // 2 · gönüllü arıyoruz
    [5.2, u => zemin(1500) + pop(u, 0, 540, 400, yazi(0, 0, "Ön onay için", 88)) + pop(u, .25, 540, 545, vurgu(0, "gönüllü testçi", 108, 840)) + pop(u, .5, 540, 700, yazi(0, 0, "arıyoruz!", 108))
      + madde(u, 2.3, 860, "📱", "Android telefonunuz varsa") + madde(u, 3.4, 1025, "⚡", "Uygulamayı deneyin") + madde(u, 3.95, 1190, "💬", "Gördüğünüzü bize yazın")
      + maskot(540, 1520 - 12 * zip(u, 1.2), .72, { agiz: "gul", by: -.8, kapak: goz(u) })],
    // 3 · nasıl katılırsın
    [4.2, u => zemin(1500) + pop(u, 0, 540, 400, yazi(0, 0, "Katılmak çok kolay", 92)) + pop(u, .8, 540, 560, vurgu(0, "Mail adresinizi", 108, 860)) + pop(u, 1.05, 540, 715, yazi(0, 0, "özelden gönderin 📩", 90))
      + pop(u, 1.35, 540, 815, yazi(0, 0, "Google Play'de kullandığınız adres", 46, G))
      + pop(u, 2.1, 680, 940, kutu(-310, -66, 620, 132, 50, "#fff", 'stroke="#DCE3EE" stroke-width="5"') + yazi(0, 17, "adresiniz@gmail.com", 52), 2)
      + pop(u, 3.1, 330, 1110, kutu(-240, -62, 480, 124, 50, T) + yazi(0, 18, "Hoş geldiniz! 👋", 52, "#fff"), -3) + maskot(650, 1450 - 18 * zip(u, 1.4), .82, { agiz: u > 3.1 ? "dis" : "gul", bx: -.4, by: -.7, kapak: goz(u) })],
    // 4 · iPhone: web uygulaması
    [5.65, u => pop(u, 0, 540, 300, yazi(0, 0, "App Store için", 100)) + pop(u, .3, 540, 440, vurgu(0, "desteğinizi bekliyoruz", 80, 920)) + pop(u, 1.9, 540, 560, yazi(0, 0, "iPhone'da şimdilik tarayıcıdan kullanabilirsiniz", 42, T))
      + g(290 - 500 * (1 - yum(u / .5)), 1110, 1.08, telefon(`<image href="${EKR}" x="-199" y="-424" width="398" height="848" preserveAspectRatio="xMidYMin slice"/>`), -2)
      + [["1", "Safari'de açın:", "wattkac.com"], ["2", "Paylaş'a", "dokunun"], ["3", "Ana Ekrana", "Ekle'yi seçin"]].map(([no, a, c], i) => pop(u, 2.3 + i * .6, 800, 830 + i * 250, `${kutu(-235, -105, 470, 210, 40, "#fff", 'stroke="#DCE3EE" stroke-width="5"')}<circle cx="-172" r="42" fill="${S}"/>${yazi(-172, 18, no, 52)}<text x="-110" y="-10" font-size="46" fill="${N}" style="text-anchor:start">${a}</text><text x="-110" y="52" font-size="46" fill="${T}" style="text-anchor:start">${c}</text>`)).join("")],
    // 5 · destek
    [3.6, u => zemin(1500) + pop(u, 0, 540, 470, yazi(0, 0, "Bize destek olmak", 100)) + pop(u, .3, 540, 630, vurgu(0, "çok kolay", 110, 620))
      + [["❤️", "Beğenin"], ["📤", "Paylaşın"], ["➕", "Takip edin"]].map(([e, t], i) => pop(u, .15 + i * .55, 220 + i * 320, 930, `${kutu(-140, -115, 280, 230, 44, "#fff", 'stroke="#DCE3EE" stroke-width="5"')}${yazi(0, 10, e, 90)}${yazi(0, 80, t, 44)}`)).join("")
      + maskot(540, 1400 - 22 * zip(u, 1.5), .95, { agiz: "gul", by: -.8, kapak: goz(u) })],
    // 6 · teşekkür
    [9, u => zemin(1500) + pop(u, 0, 540, 500, yazi(0, 0, "Desteğiniz için", 100)) + pop(u, .25, 540, 660, vurgu(0, "teşekkürler! 💛", 112, 900)) + pop(u, .6, 540, 860, `<image href="${LOGO}" x="-300" y="-70" width="600" height="140"/>`) + pop(u, .8, 540, 1010, yazi(0, 0, "wattkac.com", 60, T))
      + maskot(540, 1400 - 24 * zip(u, 1.6), 1, { agiz: "dis", by: -.4, kapak: goz(u) }) + [0, 1, 2, 3, 4, 5].map(i => { const q = (u * .45 + i / 6) % 1; return g(130 + i * 165, 1450 - 380 * q, .6 + .3 * (i % 2), yazi(0, 0, "💛", 70), 12 * sal(u, .5, i), `opacity="${Math.sin(q * Math.PI)}"`); }).join("")],
  ];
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
  const html = path.join(dir, "play_test.html");
  fs.writeFileSync(html, `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${YAZI}body{margin:0;overflow:hidden;background:linear-gradient(#fff,#EEF3F9)}svg{display:block;font-family:PJS,"Noto Color Emoji"}text{text-anchor:middle;font-weight:800;letter-spacing:-.02em}.ag{fill:none;stroke-linecap:round;stroke-linejoin:round}.ag:not([stroke]){stroke:#0F1B3D}.ag:not([stroke-width]){stroke-width:13px}</style><body><svg id="c" viewBox="0 0 1080 1920" width="1080" height="1920"></svg><script>${CIZIM}</script></body></html>`);
  const b = await chromium.launch();
  const sayfa = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", e => console.log("sahne hatası:", e.message)); await p.goto("file://" + html); await p.evaluate(sahne, { LOGO, IKON, EKR }); await p.evaluate(() => { window.ciz(1); return document.fonts.ready; }); return p; };
  const cek = async (p, t, ek) => { await p.evaluate(t => window.ciz(t), t); return p.screenshot({ type: "jpeg", quality: 95, ...ek }); };
  if (process.env.WK_KARE) { const p = await sayfa(); for (const t of process.env.WK_KARE.split(",")) await cek(p, +t, { path: path.join(dir, `kare_${t}.jpg`) }); return b.close(); }
  const wav = path.join(dir, "muzik.wav"); execFileSync("python3", ["-c", MUZIK, wav]);
  const P = await Promise.all(Array.from({ length: 4 }, sayfa)), KN = TOPLAM * FPS;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-i", wav, "-i", path.resolve(process.argv[4]), "-filter_complex",
    `[2:a]aresample=48000,loudnorm=I=-15:TP=-2,aresample=48000,asplit=${SES.length}${SES.map((_, i) => `[s${i}]`).join("")};${SES.map(([a, z, t], i) => `[s${i}]atrim=${a}:${z},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${(z - a - .04).toFixed(3)}:d=0.04,adelay=${Math.round(t * 1000)}:all=1[p${i}]`).join(";")};${SES.map((_, i) => `[p${i}]`).join("")}amix=inputs=${SES.length}:normalize=0,apad=whole_dur=${TOPLAM},asplit[k][v];[1:a]volume=-13dB[m];[m][k]sidechaincompress=threshold=0.03:ratio=4:attack=30:release=350[md];[md][v]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.84:level=0[a]`,
    "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-crf", "19", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-t", String(TOPLAM), "-movflags", "+faststart", path.join(dir, "play_test.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < KN; i += P.length) for (const k of await Promise.all(P.map((p, j) => i + j < KN ? cek(p, (i + j) / FPS) : null))) if (k && !ff.stdin.write(k)) await new Promise(r => ff.stdin.once("drain", r));
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); await cek(P[0], 2, { type: "png", quality: undefined, path: path.join(dir, "play_test_kapak.png") }); await b.close();
})();
