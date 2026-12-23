// "Yol üstü" tanıtımı, çizgi film gibi: araba Antalya'dan İstanbul'a gider, molada ve yolda şarjı azaldıkça (300, 250, 50 km) yol üstüne yeniden bakılır.
// Telefondaki görüntü uygulamanın gerçek ekran kaydıdır (konum molalara taşınır); yol, araba ve duraklar SVG ile kare kare çizilir.
// 1080×1920, 30 fps, açık tema, sessiz. Önce: cd app && npm run build && PORT=4173 node e2e/sunucu.mjs
// Kullanım: node tools/ozel/video/yol_arkadasi.cjs <çıktı-klasörü>   → yolustu.mp4 + yolustu_kapak.png (WK_KAYIT=1: varsa eski ekran kaydı kullanılır)
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const { chromium, kaydet, kareSirasi, bekle, STIL, LOGO, ANTALYA, FPS } = require("./tanitim_20sn.cjs");
const cikti = path.resolve(process.argv[2] || "."), dir = path.join(cikti, "_yolustu");
const SANDIKLI = { latitude: 38.43476, longitude: 30.249825 }, YOLDA = { latitude: 40.08028, longitude: 30.017 };   // yolun 445. kilometresi

/* ---------- Ekran kaydı ---------- */
const kayitSenaryosu = { konum: ANTALYA, yol: "/harita/", halkaMs: 700, akis: async (k, s) => {
  const cip = ad => k.p.locator(".sbcevre .chip", { hasText: ad }), durak = ad => k.p.locator(".stn", { hasText: ad }).first(), menzil = () => k.p.getByRole("slider").first();
  const istasyonaGit = async ad => { await k.getir("#sh-b", durak(ad), 250, 1000); await bekle(300); await k.dokun(durak(ad)); };
  // Çubukta istenen km'nin yeri kalan yola göre değişir: tuşlarla bulunur, sonra çubuk "Varışa kadar"a alınır (kayıtta görünmez)
  let yeri = 0.5;
  const kmBul = async km => { const m = menzil(), bas = async t => { await m.press(t, { delay: 100 }); await bekle(80); };
    await bas("End"); for (let i = 0; i < 24 && (await m.getAttribute("aria-valuetext")) !== `${km} km'ye kadar`; i++) await bas("ArrowLeft");
    yeri = await m.evaluate(e => (e.value - e.min) / (e.max - e.min)); await bas("End"); await m.evaluate(e => e.blur()); await bekle(1800); };
  // İstasyondan çıkılır, seçili yer kaldırılır, harita yeni konuma gelir
  const ilerle = (yer, ad, km) => k.kes(async () => { await k.dugme("Listeye dön").click(); await bekle(500); await cip(ad).click(); await bekle(300);
    await k.p.locator("#handle").click({ position: { x: 60, y: 12 } }); await bekle(600); await k.konum(yer); await bekle(1500); await kmBul(km); });
  await s("ara", 4.6, async () => {
    await bekle(500); await k.dokun(k.p.getByRole("combobox", { name: /^Yer ara/ })); await k.p.keyboard.type("İstanbul", { delay: 140 }); await bekle(600);
    await k.dokun(k.p.getByRole("region", { name: "Arama sonuçları" }).getByRole("button", { name: /^İstanbul/ }).first()); await k.kes(() => bekle(1500)); await bekle(700); });
  await s("sapma", 4.2, async () => {
    await k.dokun(k.dugme("Yol üstü istasyonlar")); await bekle(900); await k.dokun(k.p.getByRole("button", { name: "1 km", exact: true }));
    await k.kes(async () => { await k.p.locator("#sh-h", { hasText: "İstanbul yolunda" }).waitFor(); await bekle(1800); }); await bekle(1300); });
  await s("km1", 6.0, async () => { await k.kes(() => kmBul(300)); await bekle(700); await k.surgu(menzil(), yeri, 2200); await bekle(2200); });
  await s("dc", 3.6, async () => { await bekle(500); await k.dokun(k.dugme(/^Çok hızlı DC/)); await bekle(2000); });
  await s("yemek", 8.6, async () => {
    await k.dokun("#handle .sh-y"); await bekle(500); await k.getir(".sbcevre", cip("Starbucks"), 40, 700); await k.dokun(cip("Köfteci")); await bekle(700);
    await k.dokun(k.dugme(/istasyonu listele$/)); await bekle(600); await istasyonaGit("Köfteci Yusuf Sandıklı"); await bekle(2000); });
  await s("km2", 5.2, async () => { await ilerle(SANDIKLI, "Köfteci", 250); await bekle(900); await k.surgu(menzil(), yeri, 1600); await bekle(1900); });
  await s("kahve", 8.2, async () => {
    await k.dokun("#handle .sh-y"); await bekle(500); await k.getir(".sbcevre", cip("Starbucks"), 40, 700); await k.dokun(cip("Starbucks")); await bekle(700);
    await k.dokun(k.dugme(/istasyonu listele$/)); await bekle(600); await istasyonaGit("Kütahya Merkez"); await bekle(2000); });
  await s("km3", 4.8, async () => { await ilerle(YOLDA, "Starbucks", 50); await bekle(700); await k.surgu(menzil(), yeri, 1700); await bekle(1700); });
  await s("durak", 6.0, async () => { await k.dokun("#handle .sh-y"); await bekle(500); await k.dokun(k.dugme(/istasyonu listele$/)); await bekle(900); await istasyonaGit("Bilecik Gömlek"); await bekle(2200); });
} };

/* ---------- Zaman çizelgesi: [tür, süre, başlık, ekran kaydı ya da ek, yol] · git: kaçıncı yol parçası (art arda sahneler tek sürüştür), km: o sahnede geçilen km ---------- */
const AKIS = [
  ["cizim", 4.4, "", { kanca: 1 }],
  ["tel", 4.6, "İstanbul'a gidiyoruz:<br><i>WattKaç'a yazdık</i>", "ara"],
  ["tel", 4.2, "Yoldan en fazla<br><i>1 km sapalım</i>", "sapma"],
  ["tel", 6.0, "Şarjın kaç km götürür?<br><i>O kadarını seç</i>", "km1"],
  ["tel", 3.6, "Acelemiz var:<br><i>yalnızca çok hızlı şarj</i>", "dc"],
  ["tel", 8.6, "Yemeği<br><i>Köfteci Yusuf'ta</i> yeriz", "yemek"],
  ["cizim", 4.0, "Haydi,<br><i>yola çıktık!</i>", { git: 1 }],
  ["cizim", 3.2, "Biz yerken<br><i>araba da doysun</i>", { dol: [28.5, 75] }],
  ["tel", 5.2, "Şarj şimdi 250 km:<br><i>yeniden bak</i>", "km2"],
  ["tel", 8.2, "Kahveyi de<br><i>Starbucks'ta</i> içeriz", "kahve"],
  ["cizim", 3.6, "Devam!<br><i>Sıradaki durak: kahve</i>", { git: 2 }],
  ["cizim", 3.2, "Kahve kısa sürdü,<br><i>şarj da yarım kaldı</i>", { dol: [33, 45] }],
  ["cizim", 3.4, "Yoldayız,<br><i>gözümüz şarjda</i>", { git: 3, km: [345, 435] }],
  ["cizim", 3.0, "Eyvah,<br><i>50 km kaldı!</i>", { git: 3, km: [435, 445] }],
  ["tel", 4.8, "Yan koltuk,<br><i>yol üstüne bak!</i>", "km3", { git: 3, km: [445, 446] }],
  ["tel", 6.0, "En ucuzu<br><i>22 km ileride</i>", "durak", { git: 3, km: [446, 447] }],
  ["cizim", 3.0, "Rahat ol,<br><i>yetişiyoruz</i>", { git: 3, km: [447, 467] }],
  ["cizim", 2.8, "Ohh…<br><i>Karnı doydu!</i>", { dol: [8.4, 100] }],
  ["cizim", 4.0, "Geldik sayılır…", { git: 4 }],
  ["cizim", 4.6, "", { son: 1 }],
];
const TOPLAM = AKIS.reduce((t, a) => t + a[1], 0);

/* ---------- Sahne (tarayıcıda çalışır) ---------- */
function sahne({ AKIS, TOPLAM, FPS, kareler }) {
  const $ = id => document.getElementById(id), kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), yum = x => { x = kis(x); return x * x * (3 - 2 * x); };
  const sek = x => { x = kis(x) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };   // hafif taşarak yerine oturur
  let t0 = 0, kare = 0; const S = AKIS.map(([tur, sn, baslik, ek, yol], i) => { const s = { tur, sn, baslik, ek: tur === "tel" ? yol || {} : ek, i, a: t0, z: t0 + sn, kare }; t0 += sn; if (tur === "tel") kare += Math.round(sn * FPS); return s; });
  const YER = [0, 5200, 9800, 33800, 39600], KM = [0, 205, 345, 467, 759], CIKIS = [90, 75, 45, 100], HARCAMA = .3;   // %/km: %15 şarj ≈ 50 km
  const gidis = [1, 2, 3, 4].map(n => { const g = S.filter(s => s.ek.git === n); return { n: n - 1, a: g[0].a, sn: g.at(-1).z - g[0].a }; });
  // Yumuşak kalkış, sabit hız, yumuşak duruş
  const yolda = x => { x = kis(x); const r = .3, v = 1 / (1 - r); return x < r ? v * x * x / (2 * r) : x > 1 - r ? 1 - v * (1 - x) * (1 - x) / (2 * r) : v * (x - r / 2); };
  const oran = t => { let n = 0, o = 0; for (const s of gidis) if (t >= s.a) { n = s.n; o = yolda((t - s.a - .15) / (s.sn - .3)); } return [n, o]; };
  const konum = t => { const [n, o] = oran(t); return YER[n] + (YER[n + 1] - YER[n]) * o; };
  // Kamera: çizim sahnesinde yakın ve yukarıda, telefon varken aşağıda
  const kamera = t => { let c = 1; for (const s of S) { const h = s.tur === "cizim" ? 1 : 0, o = s.i && S[s.i - 1].tur === "cizim" ? 1 : 0; if (t >= s.a) c = s.i ? o + (h - o) * yum((t - s.a) / .6) : h; } return c; };
  const ALT = 1735, ARABA = 440;
  // Sahne parçaları
  const g = (id, ic, ek = "") => `<g id="${id}" ${ek}>${ic}</g>`, sayi = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
  const tepe = (renk, y, h, n, tohum) => { let d = `M0 ${ALT}`; const w = 2160 / n; const yy = i => y - h * sayi(i % n, tohum); d += `L0 ${yy(0)}`;
    for (let i = 0; i < n; i++) d += `C${(i + .5) * w} ${yy(i)} ${(i + .5) * w} ${yy(i + 1)} ${(i + 1) * w} ${yy(i + 1)}`; return `<path d="${d}L2160 ${ALT}Z" fill="${renk}"/>`; };
  const ikiz = ic => ic + `<g transform="translate(2160)">${ic}</g>`;
  const agac = (x, b, r) => `<g transform="translate(${x} ${ALT - 52}) scale(${b})"><rect x="-7" y="-60" width="14" height="60" rx="5" fill="#9A7B5B"/><ellipse cy="-105" rx="46" ry="60" fill="${r}"/><ellipse cx="-12" cy="-122" rx="20" ry="26" fill="#fff" opacity=".18"/></g>`;
  const cam = (x, b) => `<g transform="translate(${x} ${ALT - 52}) scale(${b})"><rect x="-6" y="-34" width="12" height="34" fill="#9A7B5B"/><path d="M0-190L44-100H22L58-30H-58L-22-100H-44Z" fill="#5FA78E" stroke="#5FA78E" stroke-width="10" stroke-linejoin="round"/></g>`;
  let agaclar = ""; for (let i = 0; i < 9; i++) { const x = 90 + i * 240 + sayi(i, 5) * 110, b = .75 + sayi(i, 6) * .5; agaclar += i % 3 === 1 ? cam(x, b) : agac(x, b, i % 2 ? "#8CC6A4" : "#74B795"); }
  const bulut = (x, y, b) => `<g transform="translate(${x} ${y}) scale(${b})" fill="#fff"><circle r="42"/><circle cx="52" cy="-18" r="54"/><circle cx="112" r="44"/><rect x="-42" y="0" width="196" height="44" rx="22"/></g>`;
  const levha = (x, ad, km) => `<g transform="translate(${x} ${ALT - 46})"><rect x="-6" y="-190" width="12" height="190" fill="#8A97AB"/><rect x="-150" y="-300" width="300" height="122" rx="16" fill="#0E7490" stroke="#fff" stroke-width="6"/><text y="-248" class="lv">${ad}</text><text y="-202" class="lk">${km}</text></g>`;
  const sarj = (x, i) => `<g transform="translate(${x} ${ALT - 34})"><rect x="-46" y="-12" width="92" height="14" rx="6" fill="#C5CEDB"/><rect x="-37" y="-215" width="74" height="205" rx="18" fill="#0F1B3D"/><rect x="-25" y="-199" width="50" height="60" rx="10" fill="#E9FBF4"/><path d="M5-192l-17 26h12l-4 20 17-27h-12z" fill="#FFB800"/><circle id="led${i}" cy="-116" r="7" fill="#34D399"/></g>`;
  const pencere = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#FFF3C4" stroke="#fff" stroke-width="7"/>`;
  const bina = (x, ad, renk, tente, masa) => { let te = ""; for (let i = 0; i < 9; i++) te += `<path d="M${i * 50} 0h50v34a25 25 0 0 1-50 0z" fill="${i % 2 ? "#fff" : tente}"/>`;
    return `<g transform="translate(${x} ${ALT - 48})"><rect y="-330" width="450" height="330" rx="18" fill="${renk}"/><rect x="-14" y="-352" width="478" height="34" rx="12" fill="#0F1B3D"/><rect x="35" y="-300" width="380" height="74" rx="14" fill="#fff"/><text x="225" y="-248" class="tb">${ad}</text>
      <g transform="translate(0 -206)">${te}</g>${pencere(34, -140, 120, 96)}${pencere(296, -140, 120, 96)}<rect x="180" y="-146" width="90" height="146" rx="10" fill="#0F1B3D" opacity=".85"/><circle cx="254" cy="-72" r="6" fill="#FFD400"/>${masa}</g>`; };
  const buhar = (x, y) => [0, 1, 2].map(i => `<path class="buhar" data-i="${i}" d="M${x + i * 22} ${y}q-12-16 0-32t0-32" fill="none" stroke="#9AA7BA" stroke-width="7" stroke-linecap="round"/>`).join("");
  const istanbul = x => `<g transform="translate(${x} ${ALT - 48})"><g fill="#9DB3C9"><path d="M20 0v-230h84V0zM14-230h96l-14-34H28zM30-264h64v-40H30zM24-304h76L62-400z"/><path d="M560 0v-110h360V0zM620-110a120 104 0 0 1 240 0zM735-214h10v-36h-10z"/><path d="M520 0v-330l11-46 11 46V0zM930 0v-330l11-46 11 46V0z"/></g>
    <g fill="none" stroke="#6F8BA8"><path d="M1090-60H2100" stroke-width="16"/><path d="M1250-380V0M1880-380V0" stroke-width="26"/><path d="M1090-90Q1180-170 1250-370Q1565-20 1880-370Q1960-170 2100-90" stroke-width="9"/>${Array.from({ length: 17 }, (_, i) => { const x = 1285 + i * 35, u = (x - 1250) / 630; return `<path d="M${x}-60V${-370 + 700 * u * (1 - u)}" stroke-width="4"/>`; }).join("")}</g></g>`;
  const teker = x => `<g transform="translate(${x} 150)"><circle r="40" fill="#1B2540"/><g class="tk"><circle r="24" fill="#DDE4EE"/>${[0, 72, 144, 216, 288].map(a => `<rect x="-4" y="-22" width="8" height="20" rx="3" fill="#8794AB" transform="rotate(${a})"/>`).join("")}<circle r="7" fill="#1B2540"/></g></g>`;
  const kafa = (x, ten, sac) => `<g transform="translate(${x} 76)"><path d="M-22 14a22 18 0 0 1 44 0z" fill="${sac === "#3B2A20" ? "#0E7490" : "#E2725B"}"/><circle cy="-10" r="15" fill="${ten}"/><path d="M-16-10a16 16 0 0 1 32-3q-14-8-32 3z" fill="${sac}"/></g>`;
  const araba = `<ellipse cx="215" cy="190" rx="215" ry="13" fill="#0F1B3D" opacity=".18"/><g id="govde">
    <rect x="150" y="-10" width="110" height="34" rx="9" fill="#0E7490"/><rect x="168" y="-30" width="66" height="26" rx="8" fill="#E2725B"/><rect x="128" y="20" width="160" height="7" rx="3" fill="#1B2540"/>
    <path d="M18 142Q10 98 42 90L94 82Q136 28 190 25L264 25Q312 27 348 82L396 94Q422 102 422 130V142Q422 154 408 154H30Q18 154 18 142Z" fill="#FFCC14"/><path d="M18 128H422V142Q422 154 408 154H30Q18 154 18 142Z" fill="#E0A800"/>
    <path d="M118 83Q150 44 192 42H218V83Z" fill="#D8EDF4"/><path d="M232 42H262Q294 44 324 83H232Z" fill="#D8EDF4"/>${kafa(184, "#F0C39B", "#3B2A20")}${kafa(262, "#EDB98C", "#7A4A24")}
    <path d="M150 83L176 44M246 83L272 44" stroke="#fff" stroke-width="7" opacity=".45"/><path d="M225 42V128" stroke="#D79F00" stroke-width="3"/><rect x="238" y="97" width="26" height="6" rx="3" fill="#B98900"/><rect x="150" y="97" width="26" height="6" rx="3" fill="#B98900"/>
    <path d="M300 98l-16 24h12l-4 18 17-25h-12z" fill="#0F1B3D"/><ellipse cx="408" cy="109" rx="10" ry="12" fill="#fff"/><path d="M20 104q-2 12 0 20h9v-22z" fill="#E2483D"/><circle cx="58" cy="106" r="10" fill="#0F1B3D"/><circle id="soket" cx="58" cy="106" r="5" fill="#34D399"/></g>${teker(98)}${teker(338)}`;
  let isaret = ""; for (let i = 0; i < 290; i++) isaret += `<rect x="${i * 150 - 1200}" y="${ALT + 22}" width="80" height="10" rx="5" fill="#fff" opacity=".9"/>`;
  const X = n => YER[n] + ARABA;
  $("sv").innerHTML = `<defs><linearGradient id="gk" x2="0" y2="1"><stop stop-color="#FFE9A8" stop-opacity="0"/><stop offset="1" stop-color="#FFC7A1"/></linearGradient><radialGradient id="gn"><stop stop-color="#FFE27A"/><stop offset="1" stop-color="#FFE27A" stop-opacity="0"/></radialGradient></defs>
    <rect id="aksam" width="1080" height="1920" fill="url(#gk)" opacity="0"/>
    <g id="dunya"><g id="gunes"><circle r="190" fill="url(#gn)"/><circle r="74" fill="#FFD84A"/></g>${g("bulut", ikiz(bulut(180, 1090, 1) + bulut(900, 1130, .7) + bulut(1560, 1070, .9)))}
    ${g("dag", ikiz(tepe("#CFE0E8", 1330, 210, 5, 3)))}${g("tepe", ikiz(tepe("#B9DCCB", 1510, 150, 6, 8)))}<rect x="-900" y="${ALT - 60}" width="2900" height="1400" fill="#CDE8D8"/>
    <g id="uzak">${istanbul(YER[4] - 620)}</g>${g("agac", ikiz(agaclar))}
    <g id="yer">${bina(X(1) + 85, "Köfteci Yusuf", "#F7E3CF", "#E2725B", buhar(330, -365))}${bina(X(2) + 85, "Starbucks", "#DDEFE6", "#2F8F6B", buhar(90, -365))}
      ${levha(1700, "İstanbul", "759 km")}${levha(X(1) - 1500, "Sandıklı", "10 km")}${levha(X(2) - 1400, "Kütahya", "10 km")}${levha(X(3) - 2300, "Bilecik", "10 km")}${levha(X(4) - 1700, "İstanbul", "Hoş geldiniz")}
      ${[1, 2, 3].map(n => sarj(X(n) - 300, n)).join("")}</g>
    <rect x="-900" y="${ALT - 34}" width="2900" height="120" fill="#5B6780"/><rect x="-900" y="${ALT - 34}" width="2900" height="7" fill="#fff" opacity=".7"/><g id="serit">${isaret}</g>
    <path id="kablo" fill="none" stroke="#0F1B3D" stroke-width="9" stroke-linecap="round"/><path id="akim" fill="none" stroke="#FFD400" stroke-width="5" stroke-linecap="round" stroke-dasharray="16 34"/>
    <g id="toz"></g><g id="araba">${araba}<g id="pil"><path d="M80-134H350a24 24 0 0 1 24 24v42a24 24 0 0 1-24 24H232l-17 20-17-20H80a24 24 0 0 1-24-24v-42a24 24 0 0 1 24-24Z" fill="#fff" stroke="#DCE3EE" stroke-width="3"/><rect x="76" y="-106" width="56" height="34" rx="8" fill="none" stroke="#0F1B3D" stroke-width="5"/><rect x="134" y="-96" width="6" height="14" rx="3" fill="#0F1B3D"/><rect id="dolu" x="81" y="-101" height="24" rx="4"/><text id="yz" x="187" y="-78" class="yz"></text><path d="M238-110V-68" stroke="#DCE3EE" stroke-width="3"/><text id="yk" x="305" y="-77" class="yk"></text></g></g>`;
  $("not").innerHTML = ["kaç km?", "%20 mi?", "nerede?", "kaç dk?", "ya doluysa?", "kaç TL?"].map((m, i) => `<div class="not" style="background:${["#FFF1B8", "#DDEFF3", "#FCE0D6", "#DDEFE6", "#FFF1B8", "#E6E3F5"][i]}">${m}</div>`).join("");
  const LX = km => 70 + 760 * km / 759;
  $("hat").innerHTML = `<svg width="900" height="150"><path d="M70 62H830" stroke="#D5DCE6" stroke-width="12" stroke-linecap="round"/><path id="gidilen" stroke="#0E7490" stroke-width="12" stroke-linecap="round"/>${["Antalya", "Sandıklı", "Kütahya", "Bilecik", "İstanbul"].map((a, i) => `<circle id="nk${i}" cx="${LX(KM[i])}" cy="62" r="13" fill="#fff" stroke="#0E7490" stroke-width="7"/><text x="${LX(KM[i])}" y="116" class="hs">${a}</text>`).join("")}<g id="ben"><rect x="-62" y="-58" width="124" height="42" rx="21" fill="#0F1B3D"/><text id="bkm" y="-28" class="hk"></text><circle r="17" fill="#FFCC14" stroke="#0F1B3D" stroke-width="6"/></g></svg>`;
  const img = $("ek"); let sonSrc = "";
  const T = (id, v) => $(id).setAttribute("transform", v), kay = (id, d, hiz) => T(id, `translate(${-((d * hiz) % 2160)} 0)`);
  window.ciz = async t => {
    const s = S.findLast(s => t >= s.a) || S[0], u = t - s.a, d = konum(t), [n, o] = oran(t), dt = 1 / FPS, hiz = (konum(t + dt) - konum(t - dt)) / (2 * dt), ivme = (konum(t + .1) - 2 * konum(t) + konum(t - .1)) / .01, c = kamera(t);
    // Dünya
    const b = 1 + .22 * c; T("dunya", `translate(${540 * (1 - b)} ${ALT * (1 - b) - 285 * c}) scale(${b})`);
    T("gunes", `translate(${970 - 840 * t / TOPLAM} ${1050 + 90 * Math.abs(t / TOPLAM - .4)})`); $("aksam").setAttribute("opacity", .55 * yum((t - TOPLAM * .55) / (TOPLAM * .4)));
    kay("bulut", d * .5 + t * 34, .1); $("bulut").setAttribute("opacity", s.ek.son ? 1 - yum(u / .5) : 1); kay("dag", d, .07); kay("tepe", d, .2); kay("agac", d, .62); T("yer", `translate(${-d} 0)`); T("serit", `translate(${-d} 0)`); T("uzak", `translate(${-YER[4] + 320 - (d - YER[4]) * .55} 0)`);
    // Araba: tekerlek, süspansiyon, kalkış/duruş yatması
    const v = kis(hiz / 1500), zipla = s.ek.kanca ? -46 * Math.max(0, Math.sin(kis((u - 2.25) / .45) * Math.PI)) : 0, yat = kis(-ivme / 2600, -2.2, 2.2);
    T("araba", `translate(${ARABA - 215} ${ALT - 190 + zipla})`); T("govde", `translate(0 ${2.4 * v * Math.sin(t * 31) + 1.5 * Math.sin(t * 5)}) rotate(${yat} 215 150)`);
    document.querySelectorAll(".tk").forEach(e => e.setAttribute("transform", `rotate(${(d / 40) * 57.3})`));
    $("toz").innerHTML = v > .15 ? [0, 1, 2, 3].map(i => { const f = (t * 1.6 + i / 4) % 1; return `<circle cx="${ARABA - 225 - f * 190}" cy="${ALT - 14 - f * 34 - i * 4}" r="${6 + f * 20}" fill="#fff" opacity="${.65 * v * (1 - f)}"/>`; }).join("") : "";
    // Yolun km'si ve batarya
    const km = s.ek.km ? s.ek.km[0] + (s.ek.km[1] - s.ek.km[0]) * (s.ek.km[1] === 467 ? 1 - Math.pow(1 - kis(u / s.sn), 1.6) : kis(u / s.sn * (s.ek.km[1] === 445 ? 6 : 1))) : KM[n] + (KM[n + 1] - KM[n]) * o;
    const dol = S.findLast(s => s.ek.dol && t >= s.a), git = gidis.findLast(s => t >= s.a); let y = 90;
    if (git) y = CIKIS[n] - (km - KM[n]) * HARCAMA; if (dol && dol.a >= (git?.a ?? 0)) y = dol.ek.dol[0] + (dol.ek.dol[1] - dol.ek.dol[0]) * yum((t - dol.a - .5) / (dol.sn - 1));
    $("dolu").setAttribute("width", Math.max(5, 46 * y / 100)); $("dolu").setAttribute("fill", y < 20 ? "#E2483D" : y < 50 ? "#F2A413" : "#1BAA74"); $("yz").textContent = "%" + Math.round(y); $("yk").textContent = Math.round(y / HARCAMA / 5) * 5 + " km"; $("yk").setAttribute("fill", y < 20 ? "#E2483D" : "#0E7490"); { const b = y < 20 && git && !s.ek.son ? 1 + .09 * Math.abs(Math.sin(t * 5)) : 1; T("pil", `translate(${215 * (1 - b)} ${-30 * (1 - b)}) scale(${b})`); }
    $("pil").setAttribute("opacity", s.ek.kanca ? 0 : yum(c * 2 - .6)); 
    // Şarj kablosu: molada takılı (telefona bakılırken de)
    const takili = dol && dol.a >= (git?.a ?? 0) ? yum((t - dol.a - .1) / .35) : 0, cx = ARABA - 215 + 58, cy = ALT - 190 + 106, dx = ARABA - 300 + 37, dy = ALT - 130;
    const kb = `M${dx} ${dy}Q${(dx + cx) / 2} ${dy + 90} ${dx + (cx - dx) * takili} ${dy + (cy - dy) * takili}`; for (const id of ["kablo", "akim"]) { $(id).setAttribute("d", kb); $(id).setAttribute("opacity", takili > .02 ? (id === "akim" ? +(takili > .98 && dol && t < dol.z - .4) : 1) : 0); } $("akim").setAttribute("stroke-dashoffset", -t * 130);
    $("soket").setAttribute("r", 5 + 2 * Math.abs(Math.sin(t * 5)) * takili);
    document.querySelectorAll(".buhar").forEach(e => { const f = (t * .7 + e.dataset.i / 3) % 1; e.setAttribute("transform", `translate(0 ${-f * 34})`); e.setAttribute("opacity", Math.sin(f * Math.PI)); });
    // Yol çizgisi (Antalya → İstanbul)
    const gor = s.ek.kanca || s.ek.son ? 0 : yum(c * 2 - 1) * (s.i === S.length - 2 ? 1 - yum((u - s.sn + .4) / .3) : 1);
    $("hat").style.opacity = gor; $("hat").style.transform = `translateY(${-40 * (1 - gor)}px)`; $("gidilen").setAttribute("d", `M70 62H${LX(km) + .1}`); T("ben", `translate(${LX(km)} 62)`); $("bkm").textContent = Math.round(km) + " km"; KM.forEach((k, i) => $("nk" + i).setAttribute("fill", km >= k - 1 ? "#0E7490" : "#fff"));
    // Başlık: aynı başlık sürerse yeniden girmez
    const onceki = S[s.i - 1]?.baslik === s.baslik, sonraki = S[s.i + 1]?.baslik === s.baslik; $("bas").innerHTML = s.baslik;
    const gir = onceki ? 1 : sek((u - .08) / .4), cik = sonraki ? 1 : 1 - yum((u - s.sn + .2) / .2); $("bas").style.opacity = Math.min(kis(gir * 1.4), cik); $("bas").style.transform = `translateY(${30 * (1 - gir)}px) scale(${.94 + .06 * gir})`;
    // Telefon: aşağıdan gelir, aşağı iner
    const ilk = s.tur === "tel" && S[s.i - 1]?.tur !== "tel", son = s.tur === "tel" && S[s.i + 1]?.tur !== "tel"; const a = s.tur === "tel" ? Math.min(ilk ? sek(u / .6) : 1, son ? 1 - Math.pow(kis((u - s.sn + .4) / .4), 2) : 1) : 0;
    $("tel").style.transform = `translateY(${1700 * (1 - a)}px) rotate(${3 * (1 - a)}deg)`; $("tel").style.visibility = s.tur === "tel" ? "visible" : "hidden";
    if (s.tur === "tel") { const src = kareler[Math.min(s.kare + Math.floor(u * FPS + 1e-6), kareler.length - 1)]; if (src !== sonSrc) { img.src = sonSrc = src; await img.decode(); } }
    // Açılış: kafa karıştıran notlar uçuşur, "Yapma o zaman!" deyince savrulur
    const k = s.ek.kanca; $("kanca").style.opacity = k ? 1 - yum((u - s.sn + .35) / .3) : 0; $("k2").style.opacity = kis((u - 2.05) * 8); $("k2").style.transform = `scale(${.5 + .5 * sek((u - 2.05) / .4)})`;
    [...$("not").children].forEach((e, i) => { const p = kis((u - 2.15) / .7), aci = i / 6 * 6.283 + t * .55, x = 540 + Math.cos(aci) * 370, yy = 1010 + Math.sin(aci) * 150; const gx = Math.cos(aci) * 1300 * p * p, gy = -900 * p * p;
      e.style.transform = `translate(${x + gx}px,${yy + gy}px) translate(-50%,-50%) rotate(${8 * Math.sin(t * 2.4 + i * 1.7) + 260 * p * (i % 2 ? 1 : -1)}deg)`; e.style.opacity = k && p < 1 ? kis((u + .5 - i * .06) * 5) : 0; });
    // Kapanış
    const e = s.ek.son ? u : -1; $("son").style.opacity = kis(e * 4); $("son").style.transform = `translateY(${40 * (1 - sek(e / .5))}px)`; $("s2").style.opacity = kis((e - .8) * 5); $("s2").style.transform = `scale(${.8 + .2 * sek((e - .8) / .4)})`;
    $("konfeti").innerHTML = e >= 0 ? Array.from({ length: 46 }, (_, i) => { const f = e - sayi(i, 1) * .5, x = 540 + (sayi(i, 2) - .5) * 1250 * kis(f * 1.3), y = 1150 - 900 * f * (1 + sayi(i, 3)) + 620 * f * f; return f > 0 ? `<rect x="${x}" y="${y}" width="16" height="24" rx="4" fill="${["#FFD400", "#0E7490", "#E2725B", "#34D399"][i % 4]}" transform="rotate(${f * 400 * (sayi(i, 4) - .5) * 3} ${x} ${y})" opacity="${kis(3.4 - f)}"/>` : ""; }).join("") : "";
  };
}
const CSS = `body{overflow:hidden}svg{position:absolute;left:0;top:0;font-family:PJS}text{text-anchor:middle;font-weight:800}.lv{font-size:40px;fill:#fff}.lk{font-size:30px;fill:#D9F1F6}.tb{font-size:44px;fill:#0F1B3D;letter-spacing:-1px}.yz{font-size:33px;fill:#0F1B3D}.yk{font-size:33px}.hs{font-size:25px;fill:#334155}.hk{font-size:27px;fill:#fff}
 h2{will-change:transform}#hat{position:absolute;left:90px;top:400px;width:900px;height:150px}#hat svg{overflow:visible}
 #tel{position:absolute;left:201px;top:388px;width:678px;height:1178px;border-radius:66px;background:#0F1B3D;box-shadow:0 40px 90px rgba(15,27,61,.32)}#ek{position:absolute;left:14px;top:14px;width:650px;height:1150px;border-radius:52px}
 #kanca,#son{position:absolute;left:50px;right:50px;top:190px;display:flex;flex-direction:column;align-items:center;gap:44px}#kanca h1{font-size:92px}#k2{display:inline-block;margin-top:14px}
 .not{position:absolute;left:0;top:0;padding:20px 30px;border-radius:16px;font-size:40px;font-weight:800;box-shadow:0 12px 26px rgba(15,27,61,.16);white-space:nowrap}#s2{display:flex;flex-direction:column;align-items:center;gap:30px}`;
const GOVDE = `<div class="z"></div><svg id="sv" viewBox="0 0 1080 1920" width="1080" height="1920"></svg><div id="hat"></div><h2><span id="bas"></span></h2><div id="kanca"><img src="${LOGO}" height="96"><h1>Şarj planı yapmayı sevmiyor musun?<br><span id="k2"><i>Yapma o zaman!</i></span></h1></div><div id="not"></div>
 <svg id="konfeti" viewBox="0 0 1080 1920" width="1080" height="1920"></svg><div id="son"><img src="${LOGO}" height="110"><h1>Planlama,<br><i>yol üstüne bak.</i></h1><div id="s2"><div class="ad">wattkac.com</div><div class="yer">Harita → Nereye?</div></div></div><div id="tel"><img id="ek" alt=""></div>`;

/** Kareleri dört sayfada paralel çizer, ffmpeg'e sırayla verir. */
async function ciz(b, veri, mp4) {
  const html = path.join(dir, "sahne.html"); fs.writeFileSync(html, `<!doctype html><html lang="tr"><meta charset="utf-8"><style>${STIL}${CSS}</style><body>${GOVDE}</body></html>`);
  const N = Math.round(TOPLAM * FPS), IS = 4, tek = process.env.WK_KARE ? process.env.WK_KARE.split(",").map(Number) : null;
  const sayfa = async () => { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on("pageerror", e => console.log("sahne hatası:", e.message)); await p.goto("file://" + html); await p.evaluate(sahne, veri); await p.evaluate(() => document.fonts.ready); return p; };
  const cek = async (p, t, ek) => { await p.evaluate(t => ciz(t), t); return p.screenshot({ type: "jpeg", quality: 95, ...ek }); };
  if (tek) { const p = await sayfa(); for (const t of tek) await cek(p, t, { path: path.join(cikti, `kare_${t}.jpg`) }); return p.close(); }
  const kapak = await sayfa(); await kapak.evaluate(t => ciz(t), 3.4); await kapak.screenshot({ path: path.join(cikti, "yolustu_kapak.png") }); await kapak.close();
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-crf", "19", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", String(FPS), "-movflags", "+faststart", mp4], { stdio: ["pipe", "inherit", "inherit"] });
  const bitti = new Promise((r, x) => ff.on("close", c => (c ? x(new Error("ffmpeg " + c)) : r())));
  const sayfalar = await Promise.all(Array.from({ length: IS }, sayfa));
  for (let i = 0; i < N; i += IS) for (const kare of await Promise.all(sayfalar.map((p, j) => (i + j < N ? cek(p, (i + j) / FPS) : null)))) if (kare && !ff.stdin.write(kare)) await new Promise(r => ff.stdin.once("drain", r));
  ff.stdin.end(); await bitti;
}

(async () => {
  const liste = path.join(dir, "kareler.json"), b = await chromium.launch({ args: ["--lang=tr-TR", "--allow-file-access-from-files"], env: { ...process.env, LANG: "tr_TR.UTF-8", LANGUAGE: "tr" } });
  if (!(process.env.WK_KAYIT && fs.existsSync(liste))) {
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const kayit = await kaydet(b, kayitSenaryosu, dir); fs.writeFileSync(liste, JSON.stringify(kareSirasi(kayit).map(f => "file://" + f)));
    console.log("ekran kaydı", kayit.kareler.length, "kare, hız", kayit.sahneler.map(s => s.baslik + " " + s.hiz).join(", "));
  }
  if (!process.env.WK_YALNIZ_KAYIT) await ciz(b, { AKIS, TOPLAM, FPS, kareler: JSON.parse(fs.readFileSync(liste, "utf8")) }, path.join(cikti, "yolustu.mp4"));
  await b.close(); console.log("süre", TOPLAM.toFixed(1), "sn");
})().catch(e => { console.error(String(e).slice(0, 700)); process.exit(1); });
