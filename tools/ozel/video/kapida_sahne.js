// "Google Play'in kapısında kaldık" videosunun üç boyutlu sahnesi (tarayıcıda çalışır, three.js). window.ciz(t): t. saniyenin karesi.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const { AGIZ } = window.VERI, W = 1080, H = 1920;
const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ara = (t, a, b) => { const x = kis((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const yay = (t, b, hiz = 1) => t < b ? 0 : 1 - Math.exp(-7 * hiz * (t - b)) * Math.cos(13 * hiz * (t - b)), kar = (a, b, k) => a + (b - a) * k;
const rast = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
const agiz = (ad, t) => { const d = AGIZ[ad], f = t * 30, i = Math.floor(f); return kar(d[i] || 0, d[i + 1] || 0, f - i); };
const N = "#0F1B3D", S = "#FFCC14", T = "#0E7490";

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .92; document.getElementById("tuval").append(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color("#DDF1F5"); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .55;
const cam = new THREE.PerspectiveCamera(30, W / H, .1, 80);
const gunes = new THREE.DirectionalLight("#FFF3DC", 2.6); gunes.position.set(-5, 9, 8); gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.radius = 5; gunes.shadow.bias = -.0004; gunes.shadow.normalBias = .03;
Object.assign(gunes.shadow.camera, { left: -6, right: 6, top: 8, bottom: -4, far: 30 }); sc.add(gunes, new THREE.HemisphereLight("#FFFFFF", "#FFE9B8", .7));
const altin = new THREE.PointLight("#FFD75A", 0, 14, 1.4); altin.position.set(0, 2, -2.2); sc.add(altin);

const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .42, clearcoat: .35, clearcoatRoughness: .3, ...o });
const M = { n: mat(N), s: mat(S), t: mat(T), b: mat("#FFFFFF"), ten: mat("#F0B98D", { clearcoat: .1 }), duvar: mat("#A9DCE3", { roughness: .85, clearcoat: 0 }), koyu: mat("#0A1024", { roughness: .15 }), pirinc: mat("#F2B51D", { metalness: .75, roughness: .25 }), kir: mat("#E2485B") };
const ag = (geo, m, x = 0, y = 0, z = 0) => { const a = new THREE.Mesh(geo, m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; return a; };
const kutu = (w, h, d, R, m, ...p) => ag(new RoundedBoxGeometry(w, h, d, 6, R), m, ...p), top = (R, m, ...p) => ag(new THREE.SphereGeometry(R, 40, 28), m, ...p);
const kapsul = (R, l, m, ...p) => ag(new THREE.CapsuleGeometry(R, l, 10, 24), m, ...p), sil = (a, b, h, m, ...p) => ag(new THREE.CylinderGeometry(a, b, h, 40), m, ...p);
const grup = (...c) => { const g = new THREE.Group(); g.add(...c); return g; };
const doku = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), d = new THREE.CanvasTexture(c); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 8; return { c, x, d }; };
const yuvar = (x, a, b, w, h, R) => { x.beginPath(); x.roundRect(a, b, w, h, R); };

/* ---------- mekân ---------- */
sc.add(ag(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), mat("#F7E7C6", { roughness: .9, clearcoat: 0 })));
sc.add(ag(new THREE.BoxGeometry(5, 12, .6), M.duvar, -3.85, 6, -2.6), ag(new THREE.BoxGeometry(5, 12, .6), M.duvar, 3.85, 6, -2.6), ag(new THREE.BoxGeometry(2.7, 8, .6), M.duvar, 0, 7.6, -2.6));
sc.add(kutu(3.1, .28, .5, .1, M.b, 0, 3.72, -2.3), kutu(.26, 3.7, .5, .1, M.b, -1.42, 1.85, -2.3), kutu(.26, 3.7, .5, .1, M.b, 1.42, 1.85, -2.3));
sc.add(ag(new THREE.BoxGeometry(2.1, .04, 8), mat(S, { roughness: .8, clearcoat: 0 }), 0, .02, 1.6));
const kanat = y => { const g = new THREE.Group(); g.position.set(y * 1.29, 0, -2.42); g.add(kutu(1.28, 3.56, .16, .06, M.t, -y * .645, 1.8, 0), kutu(.82, 1.2, .06, .05, mat("#139DBF"), -y * .645, 2.6, .08), kutu(.82, 1.2, .06, .05, mat("#139DBF"), -y * .645, 1.05, .08), top(.09, M.pirinc, -y * 1.12, 1.8, .16)); sc.add(g); return g; };
const solK = kanat(-1), sagK = kanat(1);
const isikM = new THREE.MeshBasicMaterial({ color: "#FFE27A" }), icer = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4), isikM); icer.position.set(0, 1.9, -3.2); sc.add(icer);
const tab = doku(1024, 320); tab.x.fillStyle = "#fff"; tab.x.fillRect(0, 0, 1024, 320); tab.x.fillStyle = N; tab.x.font = "800 168px PJS"; tab.x.textAlign = "center"; tab.x.textBaseline = "middle"; tab.x.fillText("Google Play", 512, 168); 
const tabela = grup(kutu(3.3, 1.06, .24, .14, M.s, 0, 0, 0)); { const y = new THREE.Mesh(new THREE.PlaneGeometry(2.9, .8), new THREE.MeshStandardMaterial({ map: tab.d, roughness: .6 })); y.position.z = .13; tabela.add(y); } tabela.position.set(0, 4.62, -2.05); sc.add(tabela);
const ampul = Array.from({ length: 22 }, (_, i) => { const m = new THREE.MeshStandardMaterial({ color: "#FFF6D0", emissive: "#FFC21A" }), u = i < 9 ? [-1.44 + i * .36, .465] : i < 11 ? [1.57, .2 - (i - 9) * .4] : i < 20 ? [1.44 - (i - 11) * .36, -.465] : [-1.57, -.2 + (i - 20) * .4], a = ag(new THREE.SphereGeometry(.05, 16, 12), m, u[0], u[1], .15); a.castShadow = false; tabela.add(a); return m; });
for (const y of [-1, 1]) {
  sc.add(sil(.3, .22, .5, M.kir, y * 1.95, .25, -1.7), top(.44, mat("#4FB286", { roughness: .8 }), y * 1.95, .95, -1.7), top(.33, mat("#63C598", { roughness: .8 }), y * 1.95, 1.48, -1.7), top(.2, mat("#7AD3AA", { roughness: .8 }), y * 1.95, 1.87, -1.7));
  for (const z of [-.9, 1.3]) sc.add(sil(.2, .23, .07, M.pirinc, y * 1.3, .04, z), sil(.045, .045, 1.05, M.pirinc, y * 1.3, .55, z), top(.1, M.pirinc, y * 1.3, 1.12, z));
  sc.add(ag(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(y * 1.3, 1, -.9), new THREE.Vector3(y * 1.3, .35, .2), new THREE.Vector3(y * 1.3, 1, 1.3)), 30, .055, 14), M.kir));
}

/* ---------- güvenlik ---------- */
const G = new THREE.Group(), gg = new THREE.Group(), kafa = new THREE.Group(); G.add(gg); sc.add(G);
gg.add(kutu(1.36, 1.5, .86, .4, M.n, 0, 1.42, 0), kutu(.5, .74, .1, .08, M.b, 0, 1.72, .4), kutu(.15, .6, .06, .05, M.kir, 0, 1.62, .47), kutu(.22, .15, .08, .05, M.kir, 0, 1.98, .47), kutu(.4, .22, .03, .04, M.s, .42, 1.42, .43));
for (const y of [-1, 1]) G.add(kapsul(.2, .4, M.n, y * .34, .46, 0), kutu(.44, .24, .66, .1, M.koyu, y * .34, .12, .1));
kafa.position.set(0, 2.24, 0); gg.add(kafa);
kafa.add(kutu(.92, .92, .84, .36, M.ten, 0, .42, 0), kutu(.96, .34, .88, .16, mat("#3B2A20", { roughness: .8 }), 0, .84, -.03), kutu(.4, .24, .12, .1, M.koyu, -.22, .48, .41), kutu(.4, .24, .12, .1, M.koyu, .22, .48, .41), kutu(.2, .05, .08, .02, M.koyu, 0, .52, .43), top(.085, mat("#E5A778"), 0, .32, .45), top(.1, M.ten, -.47, .42, 0), top(.1, M.ten, .47, .42, 0), kapsul(.025, .3, M.b, .5, .2, .06));
const kasS = kutu(.34, .075, .08, .03, mat("#3B2A20"), -.22, .67, .43), kasG = kutu(.34, .075, .08, .03, mat("#3B2A20"), .22, .67, .43), dudak = top(1, mat("#7A2432", { roughness: .7 }), 0, .15, .4), biyik = kutu(.4, .09, .1, .04, mat("#3B2A20", { roughness: .8 }), 0, .235, .44); kafa.add(kasS, kasG, dudak, biyik);
const kol = y => { const o = new THREE.Group(), d = new THREE.Group(); o.position.set(y * .66, 1.92, .05); o.add(kapsul(.185, .42, M.n, 0, -.3, 0)); d.position.y = -.6; d.add(kapsul(.165, .36, M.n, 0, -.24, 0), sil(.15, .15, .08, M.b, 0, -.5, 0), top(.2, M.ten, 0, -.66, 0)); o.add(d); gg.add(o); return { o, d }; };
const kS = kol(-1), kG = kol(1);
const poz = ({ o, d }, a, b, k) => { o.rotation.set(kar(a[0], b[0], k), kar(a[1], b[1], k), kar(a[2], b[2], k)); d.rotation.set(kar(a[3], b[3], k), kar(a[4], b[4], k), kar(a[5], b[5], k)); };

/* ---------- telefon karakterleri ---------- */
const telefon = (renk, olcek, minik) => {
  const g = new THREE.Group(), b = new THREE.Group(), e = doku(minik ? 200 : 520, minik ? 340 : 884), m = mat(renk), eller = [], ayak = [];
  b.add(kutu(1, 1.7, .26, .13, m, 0, 1.12, 0)); const p = new THREE.Mesh(new THREE.PlaneGeometry(.88, 1.5), new THREE.MeshBasicMaterial({ map: e.d, transparent: true, toneMapped: false })); p.position.set(0, 1.12, .134); b.add(p);
  for (const y of [-1, 1]) { const o = new THREE.Group(); o.position.set(y * .52, 1.05, .02); o.add(kapsul(.07, .3, m, 0, -.2, 0), top(.12, M.b, 0, -.42, 0)); b.add(o); eller.push(o); const f = grup(kapsul(.075, .14, m, 0, .2, 0), kutu(.27, .16, .4, .075, minik ? M.b : M.s, 0, .08, .07)); f.position.x = y * .24; g.add(f); ayak.push(f); }
  g.add(b); g.scale.setScalar(olcek); sc.add(g); return { g, b, e, eller, ayak };
};
const yuz = ({ e: { x, c, d } }, o) => { const w = c.width, k = w / 520, { bx = 0, by = 0, kir = 0, ac = 0, tur = "gul", buyuk = 1, ter = 0 } = o; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, c.height); x.setTransform(k, 0, 0, k, 0, 0);
  const z = x.createLinearGradient(0, 0, 0, 884); z.addColorStop(0, "#FFFFFF"); z.addColorStop(1, "#FFF1BF"); x.fillStyle = z; yuvar(x, 0, 0, 520, 884, 70); x.fill(); x.fillStyle = N; yuvar(x, 190, 22, 140, 34, 17); x.fill();
  x.lineCap = x.lineJoin = "round";
  for (const y of [-1, 1]) { const X = 260 + y * 112, Y = 330; if (kir > .6 || tur === "mutlu") { x.strokeStyle = N; x.lineWidth = 24; x.beginPath(); tur === "mutlu" ? x.arc(X, Y + 26, 54, Math.PI * 1.12, Math.PI * 1.88) : x.arc(X, Y - 20, 54, Math.PI * .15, Math.PI * .85); x.stroke(); continue; }
    x.fillStyle = "#fff"; x.strokeStyle = N; x.lineWidth = 13; x.beginPath(); x.ellipse(X, Y, 80, 92, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = N; x.beginPath(); x.arc(X + bx * 32, Y + by * 38, 46 * buyuk, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(X + bx * 32 + 16, Y + by * 38 - 18, 17 * buyuk, 0, 7); x.arc(X + bx * 32 - 16, Y + by * 38 + 18, 8 * buyuk, 0, 7); x.fill();
    if (tur === "uzgun") { x.strokeStyle = N; x.lineWidth = 18; x.beginPath(); x.moveTo(X - 52, Y - 128 + (y < 0 ? 22 : -14)); x.lineTo(X + 52, Y - 128 + (y < 0 ? -14 : 22)); x.stroke(); } }
  x.fillStyle = "rgba(255,120,120,.42)"; for (const y of [-1, 1]) { x.beginPath(); x.ellipse(260 + y * 178, 462, 44, 27, 0, 0, 7); x.fill(); }
  const A = 520; if (ac > .12) { x.fillStyle = N; x.beginPath(); x.ellipse(260, A, 54 + 18 * ac, 14 + 56 * ac, 0, 0, 7); x.fill(); x.save(); x.clip(); x.fillStyle = "#FF6B7A"; x.beginPath(); x.ellipse(260, A + 52 * ac + 12, 44, 30, 0, 0, 7); x.fill(); x.restore(); } else { x.strokeStyle = N; x.lineWidth = 18; x.beginPath(); tur === "uzgun" ? x.arc(260, A + 50, 46, Math.PI * 1.2, Math.PI * 1.8) : x.arc(260, A - 34, 56, Math.PI * .18, Math.PI * .82); x.stroke(); }
  if (ter) { x.fillStyle = "#58B9E8"; const q = 200 + 150 * (ter % 1); x.beginPath(); x.moveTo(470, q); x.quadraticCurveTo(436, q + 58, 470, q + 62); x.quadraticCurveTo(504, q + 58, 470, q); x.fill(); }
  if (o.yazi) { x.fillStyle = N; yuvar(x, 60, 640, 400, 170, 46); x.fill(); x.fillStyle = S; x.font = "800 116px PJS"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(o.yazi, 260, 732); } else { x.fillStyle = S; x.strokeStyle = N; x.lineWidth = 14; x.beginPath(); for (const [a, b] of [[288, 626], [196, 752], [254, 752], [232, 842], [330, 710], [270, 710]]) x.lineTo(a, b); x.closePath(); x.stroke(); x.fill(); }
  d.needsUpdate = true; };
const A = telefon(N, 1, false), RENK = ["#1BAA74", "#E2485B", "#0E7490", "#8B5CF6", "#F2811D", "#3B82F6", "#EC4899", "#14B8A6", "#F5B800", "#6366F1", "#EF6C57", "#22A55B"];
const EKIP = RENK.map((c, i) => { const p = telefon(c, .46, true), s = Math.floor(i / 4), k = i % 4; p.x = (k - 1.5) * .74 + (s % 2 ? .16 : -.1); p.z = 1.75 + s * .72; p.t = 14.72 + [5, 6, 1, 9, 4, 10, 0, 7, 2, 8, 11, 3][i] * .11; return p; });
const toz = Array.from({ length: 48 }, () => { const a = top(.07, mat("#FFFFFF", { transparent: true, roughness: 1, clearcoat: 0 })); a.castShadow = false; sc.add(a); return a; });
const konfeti = Array.from({ length: 130 }, (_, i) => { const a = ag(new THREE.BoxGeometry(.09, .13, .012), mat([S, T, "#E2485B", "#1BAA74", "#8B5CF6", "#FFFFFF"][i % 6])); sc.add(a); return a; });

/* ---------- altyazı ve yazılar ---------- */
const el = id => document.getElementById(id), KON = [[.3, 1.35, "k", "Dur bakalım!"], [1.4, 2.02, "k", "Nereye?"], [2.05, 3.24, "o", "Google Play'e!"], [3.28, 5.5, "o", "Ben WattKaç,<br>ucuz şarjı buluyorum!"], [5.55, 8.15, "k", "12 test kullanıcın yoksa<br>giremezsin."], [8.2, 9.05, "o", "12 mi?"], [9.1, 10.45, "o", "Ben tek geldim!"], [13.05, 14.6, "o", "Ne olur, beni içeri al!"], [16.35, 18.05, "k", "Buyurun efendim,<br>hoş geldiniz!"], [18.15, 18.7, "o", "Yaşasın!"]];
const pop = (e, p, ek = "") => { e.style.opacity = kis(p * 5); e.style.transform = `${ek} scale(${p <= 0 ? .3 : p})`; };
function yazilar(t) {
  const k = KON.find(c => t >= c[0] && t < c[1]), a = el("alt"); a.style.display = k ? "" : "none"; if (k) { if (a.dataset.k !== k[3]) { a.dataset.k = k[3]; a.innerHTML = `<span>${k[3]}</span>`; } a.className = k[2]; a.style.transform = `scale(${.8 + .2 * yay(t, k[0] - .02, 1.5)})`; }
  pop(el("bas"), t < 2.5 ? 1 : 1 - ara(t, 2.5, 2.7)); const sy = EKIP.filter(p => t > p.t + .18).length, goster = (t > 6 && t < 10.45) || (t > 14.45 && t < 18.7), sayac = el("sayac"); pop(sayac, goster ? yay(t, t < 12 ? 6 : 14.45, 1.4) : 0); el("sayi").textContent = sy + " / 12"; sayac.classList.toggle("tam", sy === 12); sayac.style.top = t > 12 ? "480px" : ""; el("alt").style.top = t > 15 ? "1440px" : "";
  const c = (t > 10.55 && t < 14.4); pop(el("cagri"), c ? yay(t, 10.55, 1.2) : 0); const h = "TEST".slice(0, Math.floor(kis((t - 12) / .5) * 4)); el("yorum").textContent = h + (t % .5 < .28 && t < 12.9 ? "|" : ""); pop(el("alan"), c && t < 13.05 ? yay(t, 11.3, 1.3) : 0);
  pop(el("son"), t > 18.7 ? yay(t, 18.7, 1.2) : 0);
}

/* ---------- kamera: [sn, konum, bakış] ---------- */
const KAM = [[0, [-.5, 1.6, 9.4], [-.15, 2.1, 0]], [.5, [-.2, 1.9, 11.4], [0, 2.05, 0]], [2, [.1, 1.9, 11], [0, 2.05, 0]], [2.7, [.9, 1.3, 7.6], [-.45, 1.45, .4]], [5.3, [.7, 1.4, 7.2], [-.45, 1.45, .4]], [5.75, [-.1, 1.0, 7.8], [.42, 2.2, -.4]], [8, [0, .95, 7.1], [.45, 2.25, -.4]], [8.4, [.2, 1.8, 7.6], [-.5, 1.35, .6]], [10.3, [.1, 1.8, 7.2], [-.5, 1.35, .6]], [10.9, [-.35, 1.55, 6.9], [-.4, 1.62, .8]], [14.2, [-.3, 1.5, 6.1], [-.4, 1.56, .8]], [14.8, [0, 3.9, 14.6], [0, 2.2, .4]], [16.1, [0, 3.8, 14.4], [0, 2.2, .4]], [18, [0, 3.5, 13.8], [0, 2.2, .2]], [18.7, [0, 3.5, 13.6], [0, 2.2, .2]], [19.2, [0, 3.3, 13.2], [0, 2.75, 0]], [20.5, [0, 3.2, 12.9], [0, 2.75, 0]]];
function kamera(t) { let i = 0; while (i < KAM.length - 2 && t >= KAM[i + 1][0]) i++; const [a, p, q] = KAM[i], [b, p2, q2] = KAM[i + 1], k = ara(t, a, b), sars = t > .4 && t < .8 ? .07 * Math.exp(-(t - .4) * 9) * Math.sin(t * 80) : 0; cam.position.set(...p.map((v, j) => kar(v, p2[j], k))); cam.position.y += sars; cam.lookAt(...q.map((v, j) => kar(v, q2[j], k))); }

const DUR = [-1.45, 0, -.5, -.1, 0, 0], ARKA = [.4, 0, -.2, .35, 0, 1], INIK = [0, 0, -.16, -.12, 0, 0], BUYUR = [-.5, 0, -1.25, -.35, 0, -.25];
const ayna = p => [p[0], -p[1], -p[2], p[3], -p[4], -p[5]];
function guvenlik(t) {
  const yan = ara(t, 16.1, 16.7), egil = ara(t, 16.45, 16.8) * (1 - ara(t, 17.7, 18.1)), m = agiz("kaya", t); G.position.set(kar(.52, 1.28, yan), .1 * Math.abs(Math.sin(yan * Math.PI * 2)), kar(-.75, -.95, yan)); G.rotation.y = kar(-.3, -.75, yan);
  gg.rotation.x = .42 * egil + .02 * Math.sin(t * 2.2); gg.scale.y = 1 + .012 * Math.sin(t * 2.6) + .02 * m; kafa.rotation.set(.16 * (1 - yan) + .07 * m + .1 * Math.sin(t * 9) * (m > .2 ? .4 : 0), kar(-.22, 0, ara(t, 5.4, 5.8)) - .2 * ara(t, 14.7, 15), .05 * Math.sin(t * 1.4));
  dudak.scale.set(.13 + .03 * m, .012 + .11 * m, .06); const kz = ara(t, 14.75, 15.1); kasS.rotation.z = kar(-.3, .18, kz); kasG.rotation.z = kar(.3, -.18, kz); kasS.position.y = kasG.position.y = .67 + .1 * kz + .03 * m; biyik.position.y = .235 + .03 * m;
  if (t < 5.3) poz(kS, INIK, DUR, kis(yay(t, .12, 1.3), 0, 1.15) * (1 - ara(t, 2.4, 2.9))); else if (t < 16) poz(kS, INIK, ARKA, ara(t, 5.3, 5.8) * (1 - ara(t, 14.9, 15.3))); else poz(kS, INIK, BUYUR, ara(t, 16.2, 16.7));
  if (t < 16) poz(kG, ayna(INIK), ayna(ARKA), ara(t, 5.3, 5.8) * (1 - ara(t, 14.9, 15.3))); else poz(kG, ayna(INIK), [-.7, .6, .1, -1.7, 0, -.5], egil);
}
function uygulama(t) {
  const m = agiz("ozge", t), git = t < .45 ? kar(-1.3, -.5, kis(t / .45)) : -.5 - .22 * Math.exp(-(t - .45) * 5) * Math.sin((t - .45) * 9), cos = t < .45, nes = t > 14.8;
  const sev = t > 18.1 ? Math.abs(Math.sin((t - 18.1) * 6.2)) * .62 : nes ? Math.abs(Math.sin((t - 14.8) * 7)) * .16 : 0, zip = t > 2.05 && t < 5.4 ? Math.abs(Math.sin((t - 2.05) * 6)) * .14 * (m > .1 ? 1 : .3) : cos ? Math.abs(Math.sin(t * 16)) * .16 : 0, one = ara(t, 10.4, 10.9) * (1 - ara(t, 14.5, 14.9)), gir = ara(t, 18.9, 20.4);
  A.g.position.set(kar(kar(git, -.4, one), 0, ara(t, 16.6, 17.4)), sev + zip, kar(kar(.7, 1.15, one), .55, gir)); const carp = t > .42 ? Math.exp(-(t - .42) * 7) * Math.cos((t - .42) * 22) : 0, kuc = ara(t, 9.1, 9.5) * (1 - ara(t, 10.4, 10.7)), es = 1 - .2 * carp - .1 * kuc + .04 * m;
  A.b.scale.set(1 + (1 - es) * .6, es, 1 + (1 - es) * .6); A.b.rotation.z = cos ? .16 : .05 * Math.sin(t * 5) * (nes ? 2 : 1);
  const bak = kar(.75, .42, ara(t, 2, 2.5)), donus = ara(t, 8.75, 8.95) * (1 - ara(t, 9.15, 9.4)); A.g.rotation.y = kar(kar(bak, .15, ara(t, 8.1, 8.4)), -.02, one) - 2.5 * donus; A.b.rotation.x = (t < 5.4 ? -.1 : 0) - .13 * ara(t, 5.6, 6) * (1 - ara(t, 8, 8.3)) + .06 * one;
  const rica = ara(t, 13, 13.3) * (1 - ara(t, 14.5, 14.8)), sal = Math.sin(t * 11), kalk = t > 18.1 ? 1 : nes ? .75 : 0;
  A.eller.forEach((o, i) => { const y = i ? 1 : -1; o.rotation.set(kar(kar(cos ? y * sal * 1.1 : .1, -1.5, rica), 0, kalk) - (t > 10.6 && t < 13 && i ? 1.7 + .25 * sal : 0) - (t > 2.05 && t < 5.3 && !i ? .9 * m : 0), 0, y * (kar(kar(.45, -.62, rica), 2.5 + .2 * sal, kalk) + (t > 3.2 && t < 5.3 && i ? .8 + .3 * m : 0))); });
  A.ayak.forEach((o, i) => { o.rotation.x = cos ? (i ? 1 : -1) * Math.sin(t * 16) * .7 : 0; });
  const kir = [1.9, 4.6, 7.2, 9.9, 12.2].some(q => Math.abs(t - q) < .07) ? 1 : 0; yuz(A, { kir, ac: m, tur: t > 14.85 && (m < .15 || t > 18.1) ? "mutlu" : (t > 8 && t < 14.4) ? "uzgun" : "gul", bx: t < 2.4 ? .8 : t < 8 ? .62 : t < 8.7 ? Math.sin((t - 8.1) * 11) : t < 10.5 ? 0 : 0, by: t < 8 ? -.55 : rica ? -.25 : 0, buyuk: 1 + .28 * rica, ter: t > 9 && t < 10.5 ? t * 1.4 : 0 });
}
function ekip(t) {
  EKIP.forEach((p, i) => { p.g.visible = t > p.t; if (!p.g.visible) return; const u = t - p.t, dus = kis(u / .2), yer = u > .2 ? Math.exp(-(u - .2) * 8) * Math.cos((u - .2) * 24) : 0, zipla = t > 18.1 ? Math.abs(Math.sin((t - 18.1) * 6 + i)) * .34 : u > .6 ? Math.abs(Math.sin(t * 5 + i * 1.7)) * .07 : 0;
    p.g.position.set(p.x, 5 * (1 - dus * dus) + zipla, p.z); p.b.scale.set(1 + .28 * yer, 1 - .38 * yer, 1 + .28 * yer); p.g.rotation.y = .16 * Math.sin(i * 2.4); p.b.rotation.z = .07 * Math.sin(t * 5 + i);
    p.eller.forEach((o, j) => { o.rotation.z = (j ? 1 : -1) * (t > 16 ? 2.5 + .35 * Math.sin(t * 12 + i) : .5); }); yuz(p, { tur: t > 17.9 ? "mutlu" : "gul", kir: Math.abs((t + i * .37) % 2.1 - 1) < .06 ? 1 : 0, ac: t > 18 ? .5 : 0, by: .1, yazi: "TEST" }); });
  toz.forEach((a, i) => { const p = EKIP[i % 12], u = (t - p.t - .2) / .42, y = i * 1.7; a.visible = u > 0 && u < 1; if (a.visible) { a.position.set(p.x + Math.cos(y) * .5 * u, .06 + .12 * u, p.z + Math.sin(y) * .4 * u); a.scale.setScalar(.5 + u); a.material.opacity = .8 * (1 - u); } });
  konfeti.forEach((a, i) => { const u = t - 18.05 - rast(i, 9) * .25; a.visible = u > 0; if (u > 0) { const y = i % 2 ? 1 : -1; a.position.set(y * (2 - 1.9 * rast(i) * (1 - Math.exp(-u * 2.4)) - .3), 1 + (3.6 + 3 * rast(i, 1)) * u - 2.6 * u * u, -.6 + 3.4 * rast(i, 2)); a.position.y = Math.max(.03, a.position.y); a.rotation.set(u * 9 * rast(i, 3), u * 7 * rast(i, 4), u * 8); } });
}
window.ciz = t => { const ac = ara(t, 16.05, 16.95); solK.rotation.y = -1.75 * ac; sagK.rotation.y = 1.75 * ac; altin.intensity = 34 * ac; isikM.color.set("#FFE27A").multiplyScalar(1 + .25 * ac);
  ampul.forEach((m, i) => { m.emissiveIntensity = (Math.floor(t * 5) + i) % 2 ? 1.9 : .25; }); tabela.rotation.z = .012 * Math.sin(t * 2); kamera(t); guvenlik(t); uygulama(t); ekip(t); yazilar(t); r.render(sc, cam); };
