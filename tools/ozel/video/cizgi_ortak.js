// Üç boyutlu çizgi filmlerin ortak parçaları (three.js): ışık, malzeme, konuşan istasyon, insan, Faz, araba, son işlem. Kullanan: mola_sahne.js.
// Yüzler ve ağızlar VERI.KON / VERI.AGIZ ile oynar; pazar_sahne.js kendi kopyasını taşır (o video ayrı kaldı).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const { AGIZ, KON } = window.VERI, W = 1080, H = 1920;
const kis = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ara = (t, a, b) => { const x = kis((t - a) / (b - a)); return x * x * (3 - 2 * x); }, kar = (a, b, k) => a + (b - a) * k;
const yay = (t, b, hiz = 1) => t < b ? 0 : 1 - Math.exp(-7 * hiz * (t - b)) * Math.cos(12 * hiz * (t - b)), darbe = (t, b, s = 6, f = 18) => t < b ? 0 : Math.exp(-(t - b) * s) * Math.sin((t - b) * f);
const rast = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
// Ağız: ses varsa kayıttan, yoksa replik süresince hece hece açılıp kapanır.
const agiz = (ad, t) => { if (AGIZ) { const d = AGIZ[ad] || [], f = t * 30, i = Math.floor(f); return kar(d[i] || 0, d[i + 1] || 0, f - i); } const k = KON.find(c => c.kim === ad && t >= c.a && t < c.b - .12); if (!k) return 0; const u = t - k.a; return kis(.18 + .82 * Math.abs(Math.sin(u * 13.5 + .6 * Math.sin(u * 5)))) * ara(u, 0, .08) * (1 - ara(t, k.b - .25, k.b - .12)); };
const N = "#0F1B3D", S = "#FFCC14", T = "#0E8FA8", K = "#EF6A4C";

const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .98; document.getElementById("tuval").append(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color("#CFEBF7"); sc.fog = new THREE.Fog("#DDF0F5", 14, 40); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .42;
const cam = new THREE.PerspectiveCamera(30, W / H, .5, 70);
const gunes = new THREE.DirectionalLight("#FFE3B0", 3.3); gunes.position.set(-6, 10, 8); gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.radius = 4; gunes.shadow.bias = -.0004; gunes.shadow.normalBias = .03; Object.assign(gunes.shadow.camera, { left: -8, right: 9, top: 9, bottom: -5, far: 34 });
const GOK = new THREE.HemisphereLight("#EAF7FF", "#FFD9A0", .75), kenar = new THREE.DirectionalLight("#9FE3FF", 1.5); kenar.position.set(6, 5, -7); const dolgu = new THREE.DirectionalLight("#FFF4E2", 1.15); dolgu.position.set(1, 2.4, 10); sc.add(dolgu, gunes, kenar, GOK);

const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .45, clearcoat: .3, clearcoatRoughness: .35, ...o }), matt = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });
const M = { n: mat(N), s: mat(S), b: mat("#FFFFFF"), krem: mat("#FFF6E0", { roughness: .3 }), ten: mat("#F2BC94", { clearcoat: .08, roughness: .55 }), koyu: mat("#0A1024", { roughness: .12, clearcoat: 1 }), kil: matt("#3A251B"), tahta: matt("#C98B52"), tahta2: matt("#A86E3C"), pirinc: mat("#F2B51D", { metalness: .7, roughness: .28 }), simsek: mat("#FFC60A", { emissive: "#FFA800", emissiveIntensity: .38, roughness: .3 }), dil: mat("#FF7180"), agiz: mat("#5B1826", { roughness: .7 }), yanak: matt("#FF9E8E", { transparent: true, opacity: .75 }) };
const ag = (geo, m, x = 0, y = 0, z = 0) => { const a = new THREE.Mesh(geo, m); a.position.set(x, y, z); a.castShadow = a.receiveShadow = true; return a; };
const kutu = (w, h, d, R, m, ...p) => ag(new RoundedBoxGeometry(w, h, d, 5, R), m, ...p), top = (R, m, ...p) => ag(new THREE.SphereGeometry(R, 32, 22), m, ...p), kapsul = (R, l, m, ...p) => ag(new THREE.CapsuleGeometry(R, l, 8, 20), m, ...p), sil = (a, b, h, m, ...p) => ag(new THREE.CylinderGeometry(a, b, h, 32), m, ...p);
const grup = (...c) => { const g = new THREE.Group(); g.add(...c); return g; }, koy = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
const doku = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); const d = new THREE.CanvasTexture(c); d.colorSpace = THREE.SRGBColorSpace; d.anisotropy = 8; return d; };
const sekil = (n, o) => { const s = new THREE.Shape(); n.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ExtrudeGeometry(s, o); g.center(); return g; };
const SIMSEK = sekil([[.12, .5], [-.3, -.08], [-.03, -.08], [-.12, -.5], [.3, .1], [.04, .1]], { depth: .12, bevelEnabled: true, bevelSize: .045, bevelThickness: .045, bevelSegments: 3 });
const simsek = (o, ...p) => { const a = ag(SIMSEK, M.simsek, ...p); a.scale.setScalar(o); return a; };

const cizgili = (a, b, n = 8) => doku(512, 64, x => { for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * 512 / n, 0, 512 / n + 1, 64); } });
const tente = (gen, der, a, b) => { const g = new THREE.Group(), n = 8, w = gen / n; for (let i = 0; i < n; i++) { const m = i % 2 ? matt(b) : matt(a), X = (i - (n - 1) / 2) * w, p = ag(new THREE.BoxGeometry(w, .05, der), m, X, 0, 0); p.rotation.x = .3; const e = ag(new THREE.CylinderGeometry(w / 2, w / 2, .05, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), m, X, -der * .15 - .13, der * .478); const u = ag(new THREE.BoxGeometry(w, .17, .05), m, X, -der * .15 - .05, der * .478); g.add(p, e, u); } return g; };

/* ---------- konuşan istasyon ---------- */
const goz = (g, x, y, z, R) => { const o = new THREE.Group(); o.position.set(x, y, z); const ak = top(R, M.b); ak.scale.set(1, 1.12, .55); const bb = grup(top(R * .56, M.koyu), top(R * .19, new THREE.MeshBasicMaterial({ color: "#fff" }), R * .2, R * .24, R * .48)); bb.children[0].scale.z = .5; bb.position.z = R * .4; o.add(ak, bb); g.add(o); return { o, bb }; };
const kolu = (g, y, X, Y, renk, el, kal = .12) => { const o = new THREE.Group(), d = new THREE.Group(); o.position.set(y * X, Y, .05); o.add(kapsul(kal, .34, renk, 0, -.24, 0)); d.position.y = -.48; d.add(kapsul(kal * .92, .3, renk, 0, -.2, 0), sil(kal * 1.25, kal * 1.25, .07, M.b, 0, -.4, 0)); const e = grup(top(kal * 1.42, el, 0, -.54, 0)); for (let i = -1; i < 2; i++) e.add(kapsul(kal * .4, kal * .7, el, i * kal * .75, -.54 - kal * 1.4, .02)); e.add(kapsul(kal * .4, kal * .6, el, -y * kal * 1.3, -.54, .05)); d.add(e); o.add(d); g.add(o); return { o, d }; };
const poz = ({ o, d }, a, b, k) => { o.rotation.set(kar(a[0], b[0], k), kar(a[1], b[1], k), kar(a[2], b[2], k)); d.rotation.set(kar(a[3], b[3], k), 0, kar(a[4], b[4], k)); }, ayna = p => [p[0], -p[1], -p[2], p[3], -p[4]];
const istasyon = (renk, onluk, biyikK, kasket) => {
  const g = new THREE.Group(), b = new THREE.Group(), m = mat(renk), yuz = new THREE.Group(); g.add(b); sc.add(g);
  b.add(kutu(1.3, 2.35, .86, .3, m, 0, 1.4, 0), kutu(1.08, .98, .12, .2, M.koyu, 0, 1.94, .4), kutu(.99, .89, .12, .18, M.krem, 0, 1.94, .425), kutu(1.12, .92, .07, .16, new THREE.MeshStandardMaterial({ map: cizgili(onluk, "#FFFFFF", 12), roughness: .95 }), 0, .82, .43), kutu(.5, .32, .05, .07, M.b, 0, .68, .48), simsek(.3, 0, .68, .53));
  for (const y of [-1, 1]) { b.add(kapsul(.03, .5, M.b, y * .47, 1.35, .44)); g.add(kapsul(.15, .1, M.n, y * .3, .2, 0), kutu(.38, .2, .56, .09, M.koyu, y * .3, .1, .1)); }
  const isik = new THREE.MeshStandardMaterial({ color: "#7CF2B4", emissive: "#1BE07F", emissiveIntensity: 1.4 }); for (const y of [-1, 1]) b.add(kutu(.05, 1.1, .07, .02, isik, y * .655, 1.75, .12));
  b.add(ag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.62, 1.5, -.1], [.95, 1.2, .05], [.98, .55, .12], [.8, .35, .2], [.7, .8, .26], [.72, 1.05, .28]].map(p => new THREE.Vector3(...p))), 50, .045, 10), M.n), kutu(.17, .36, .2, .07, M.n, .72, 1.2, .3));
  yuz.position.set(0, 1.94, .49); b.add(yuz); const gs = [goz(yuz, -.23, .14, 0, .165), goz(yuz, .23, .14, 0, .165)], ks = [-1, 1].map(y => { const k = kapsul(.036, .2, M.kil, y * .23, .345, .05); k.rotation.z = Math.PI / 2; yuz.add(k); return k; });
  const by = new THREE.Group(); by.position.set(0, -.11, .05); for (const y of [-1, 1]) { const k = new THREE.Mesh(new THREE.CapsuleGeometry(.062, .16, 8, 16), mat(biyikK, { roughness: .7, clearcoat: .1 })); k.position.set(y * .11, 0, 0); k.rotation.z = y * 1.25; k.castShadow = true; const u = top(.04, k.material, y * .235, .055, 0); by.add(k, u); } yuz.add(by, top(.062, m, 0, -.03, .06));
  const ag_ = top(1, M.agiz, 0, -.25, 0), dil = top(1, M.dil, 0, -.3, .03); yuz.add(ag_, dil); for (const y of [-1, 1]) { const a = top(.085, M.yanak, y * .39, -.1, -.01); a.scale.z = .25; yuz.add(a); }
  const sap = new THREE.Group(); sap.position.set(0, 2.55, 0); { const u = top(.62, matt(kasket), 0, .02, -.04); u.scale.set(1.05, .42, .8); const s = top(.42, matt(kasket), 0, -.05, .4); s.scale.set(1.15, .14, .8); s.rotation.x = .18; sap.add(u, s, top(.06, matt(kasket), 0, .28, -.04)); } b.add(sap);
  return { g, b, yuz, gs, ks, by, ag: ag_, dil, sap, isik, kol: [kolu(b, -1, .72, 1.45, m, M.b), kolu(b, 1, .72, 1.45, m, M.b)] };
};

/* ---------- yüz ve kol ---------- */
const INIK = [.1, 0, -.18, -.35, 0], ACIK = [-.55, 0, -.95, -.75, 0], KULAK = [-1.2, 0, -.98, -2.2, .12], KARIN = [-.5, 0, -.25, -1.15, 1.0], SEVINC = [-.3, 0, -2.75, -.3, .25];
const kirp = (t, k) => { const u = (t + k) % 2.7; return u < .14 ? Math.abs(u - .07) / .07 : 1; };
const yuzle = (P, m, o) => { const { kas = 0, uz = 0, bx = 0, by = 0, gz = 1, bas = 0 } = o; P.gs.forEach(g => { g.o.scale.set(1 + .06 * bas, Math.max(.07, gz * (1 + .1 * bas)), 1); g.bb.position.x = bx; g.bb.position.y = by; }); P.ks.forEach((k, i) => { const y = i ? 1 : -1; k.position.y = P.kasY + .08 * kas + .03 * m; k.rotation.z = Math.PI / 2 - y * uz; }); };
const gulus = (g, R, y, z) => { const a = ag(new THREE.TorusGeometry(R, R * .17, 10, 28, Math.PI * .8).rotateZ(Math.PI * 1.1), M.agiz, 0, y, z); g.add(a); return a; };
const agizla = (P, a, d, m, G, gul) => { const g = m < .1 && gul > .5; P.gl.visible = g; a.visible = d.visible = !g; a.scale.set(G * (1 + .25 * m) * (1 + .15 * gul), .014 + .115 * m * G / .15 + .01 * gul, .05); d.scale.set(G * .62, .001 + .045 * m, .035); };

/* ---------- insan: { mont, atki, sac, sakal, bere } ---------- */
const insan = ({ mont, atki, sac: sr, sakal, bere }) => {
  const g = new THREE.Group(), b = new THREE.Group(), kafa = new THREE.Group(), mm = mat(mont, { roughness: .7, clearcoat: .05 }), sac = mat(sr, { roughness: .55 }), at = mat(atki, { roughness: .9 }); g.add(b); sc.add(g);
  const l = ag(new THREE.LatheGeometry([[.02, 0], [.46, .02], [.52, .12], [.47, .5], [.4, .85], [.34, 1.02], [.12, 1.12], [.02, 1.13]].map(p => new THREE.Vector2(...p)), 40), mm, 0, .55, 0); l.scale.z = .8; b.add(l); for (const y of [.75, .98, 1.2]) b.add(top(.045, M.n, 0, y, .4 - (y - .75) * .13));
  b.add(ag(new THREE.TorusGeometry(.23, .1, 16, 36).rotateX(Math.PI / 2), at, 0, 1.66, .02), kutu(.17, .46, .09, .04, at, .17, 1.42, .33));
  const bacak = [-1, 1].map(y => { const o = grup(kapsul(.12, .34, M.n, 0, -.24, 0), kutu(.25, .17, .42, .08, mat("#B5432F"), 0, -.49, .07)); o.position.set(y * .18, .58, 0); g.add(o); return o; });
  kafa.position.set(0, 1.78, 0); b.add(kafa); const kure = (R, m, ...p) => ag(new THREE.SphereGeometry(R, 96, 64), m, ...p), h = kure(.44, M.ten, 0, .4, 0); h.scale.set(1, 1.02, .93); const s = kure(.485, sac, 0, .46, -.09); s.scale.set(1.04, 1.03, .95); kafa.add(h, s, top(.05, M.ten, 0, .32, .425));
  for (const y of [-1, 1]) { const yn = top(.08, M.yanak, y * .26, .25, .335); yn.scale.z = .3; kafa.add(top(.085, M.ten, y * .44, .35, .02), yn); }
  if (bere) { const k = mat(bere, { roughness: .95, clearcoat: 0 }), u = ag(new THREE.SphereGeometry(.5, 48, 24, 0, Math.PI * 2, 0, 1.45), k, 0, .66, -.03); u.scale.set(1, .98, .98); kafa.add(u, ag(new THREE.TorusGeometry(.46, .075, 14, 40).rotateX(Math.PI / 2), k, 0, .73, -.02), top(.13, M.krem, 0, 1.17, -.03)); }
  else { kafa.add(top(.25, sac, 0, .98, -.16), ag(new THREE.TorusGeometry(.13, .045, 10, 24).rotateX(1.35), at, 0, .85, -.13)); for (const y of [-1, 1]) { const p = top(.24, sac, y * .2, .72, .22); p.scale.set(1.15, .55, .75); p.rotation.z = -y * .45; kafa.add(p, top(.05, M.pirinc, y * .45, .22, .06)); } }
  if (sakal) { const k = ag(new THREE.SphereGeometry(.45, 96, 48, 0, Math.PI * 2, 1.95, 1.19), sac, 0, .4, .015); k.scale.set(1, 1.05, .95); kafa.add(k); for (const y of [-1, 1]) { const c = kapsul(.038, .1, sac, y * .075, .262, .415); c.rotation.z = y * 1.25; kafa.add(c); } }
  const gs = [goz(kafa, -.16, .43, .36, .115), goz(kafa, .16, .43, .36, .115)], ks = [-1, 1].map(y => { const k = kapsul(.024, .13, sac, y * .16, .565, .43); k.rotation.z = Math.PI / 2; kafa.add(k); return k; }), a = top(1, M.agiz, 0, .17, .4), dil = top(1, M.dil, 0, .14, .415); kafa.add(a, dil);
  return { g, b, kafa, bacak, gs, ks, kasY: .565, ag: a, dil, gl: gulus(kafa, .1, .23, .405), kol: [kolu(b, -1, .4, 1.5, mm, M.ten, .1), kolu(b, 1, .4, 1.5, mm, M.ten, .1)] };
};
/* oyuncu(P, ad, t, {yer, ry, otur, kollar:[[a,b,k],[a,b,k]], yuz}): otur=1 iken bacaklar öne uzanır */
function oyuncu(P, ad, t, o) { const m = agiz(ad, t), { yer, ry = 0, otur = 0, kollar, yuz = {}, bas = [0, 0, 0], f = 0 } = o; P.g.position.set(yer[0], yer[1] - .08 * otur, yer[2]); P.g.rotation.y = ry; P.bacak.forEach(k => { k.rotation.x = -1.45 * otur; }); P.b.scale.y = 1 + .01 * Math.sin(t * 3 + f) + .02 * m; P.b.rotation.z = .02 * Math.sin(t * 2.4 + f); P.kafa.rotation.set(bas[0] + .07 * m, bas[1], bas[2] + .04 * Math.sin(t * 3 + f)); yuzle(P, m, { ...yuz, gz: kirp(t, f) * (yuz.gz ?? 1) }); agizla(P, P.ag, P.dil, m, .1, yuz.gul ?? 1); kollar.forEach(([a, b, k], i) => poz(P.kol[i], i ? ayna(a) : a, i ? ayna(b) : b, k)); }

/* ---------- Faz: uygulamadaki asistan ---------- */
const FZ = new THREE.Group(), fb = new THREE.Group(), fk = new THREE.Group(), sari = mat("#FFC72C", { roughness: .5 }), yesil = mat("#0F5B57"), krem = mat("#FFF6DD", { roughness: .6 }); FZ.add(fb); sc.add(FZ);
{ const g = top(.36, sari, 0, .43, 0); g.scale.set(1, .98, .85); const k = top(.25, krem, 0, .4, .125); k.scale.set(1, .95, .82); fb.add(g, k); for (const y of [-1, 1]) { const a = top(.145, yesil, y * .17, .075, .06); a.scale.set(1, .55, 1.35); FZ.add(a); } fk.position.y = .93; fb.add(fk);
  const b = top(.41, sari); b.scale.set(1.02, .96, .92); const m = top(.3, krem, 0, -.14, .135); m.scale.set(1.04, .72, .86); fk.add(b, m); const s = simsek(.27, 0, .235, .345); s.material = mat("#FFFFFF", { emissive: "#FFFFFF", emissiveIntensity: .25 }); s.rotation.x = -.6; fk.add(s);
  for (const y of [-1, 1]) { const e = new THREE.Group(); e.position.set(y * .24, .3, -.02); e.rotation.z = -y * .36; const pr = [[.115, 0], [.125, .1], [.1, .22], [.0, .42]].map(q => new THREE.Vector2(...q)), eg = new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(20), 28), uc = new THREE.LatheGeometry(new THREE.SplineCurve([[.095, .245], [.05, .35], [0, .428]].map(q => new THREE.Vector2(...q))).getPoints(12), 28), q1 = ag(eg, sari), q2 = ag(uc, yesil); q2.scale.set(1.09, 1.005, 1.09); const eb = grup(q1, q2); eb.scale.z = .7; e.add(eb); e.name = "kulak"; fk.add(e); const yn = top(.062, M.yanak, y * .285, -.085, .27); yn.scale.z = .35; fk.add(yn); } fk.add(top(.028, M.koyu, 0, -.055, .392)); }
const gF = [-1, 1].map(y => { const o = new THREE.Group(); o.position.set(y * .16, .045, .345); const k = top(.068, M.koyu); k.scale.set(.86, 1.2, .5); o.add(k, top(.022, new THREE.MeshBasicMaterial({ color: "#fff" }), .018, .034, .034)); fk.add(o); return o; }), kulakF = fk.children.filter(c => c.name === "kulak"), aF = top(1, M.agiz, 0, -.17, .385), dF = top(1, M.dil, 0, -.195, .4); fk.add(aF, dF);
const kolF = [-1, 1].map(y => { const o = new THREE.Group(); o.position.set(y * .3, .56, .03); o.add(kapsul(.07, .24, sari, 0, -.17, 0), top(.082, sari, 0, -.32, 0)); fb.add(o); return o; });
const Ff = { gl: gulus(fk, .085, -.13, .385) };
/* faz(t, {yer, ry, olcek, dus (0–1 iniş), el: [sol, sağ] açıları}) */
function faz(t, { yer, ry = 0, olcek = 1, dus = 1, u = 9, el, zip = 0 }) { const m = agiz("faz", t), ez = u > 0 ? .3 * Math.exp(-u * 7) * Math.cos(u * 20) : 0, e = 1 - ez + .025 * m + .01 * Math.sin(t * 3); FZ.visible = dus > 0; FZ.scale.setScalar(olcek); FZ.position.set(yer[0], yer[1] + 4.6 * (1 - dus * dus) + zip, yer[2]); FZ.rotation.y = ry + (u < 0 ? -u * 14 : 0); fb.scale.set(1 + (1 - e) * .6, e, 1 + (1 - e) * .6); fk.rotation.set(.06 * m - .05, .1 * Math.sin(t * 1.8), .07 * Math.sin(t * 2.6)); kulakF.forEach((k, j) => { k.rotation.z = (j ? -1 : 1) * (.36 + .3 * ez + .05 * Math.sin(t * 6 + j)); }); gF.forEach(g => { g.scale.y = Math.max(.08, kirp(t, 1.1)); }); agizla(Ff, aF, dF, m, .085, 1); kolF[0].rotation.set(-.25, 0, el[0]); kolF[1].rotation.set(-.25, 0, el[1]); }

/* ---------- park etmiş araba (yan duruş, x ekseni boyunca) ---------- */
const araba = renk => { const g = new THREE.Group(), m = mat(renk, { clearcoat: 1, clearcoatRoughness: .12, roughness: .3 }), cam_ = mat("#26384F", { roughness: .08, clearcoat: 1 }), kabin = (o, d) => { const s = sekil([[-1.05, 0], [-.72, .62], [.42, .62], [1.02, 0]].map(([x, y]) => [x * o, y * o]), { depth: d, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 6 }); return s; };
  g.add(kutu(3.5, .62, 1.55, .27, m, 0, .68, 0), kutu(3.3, .3, 1.6, .12, M.koyu, 0, .42, 0), ag(kabin(1, 1.05), m, -.12, 1.24, 0)); const c = ag(kabin(.8, 1.18), cam_, -.12, 1.2, 0); g.add(c, kutu(.09, .56, 1.42, .03, m, -.1, 1.2, 0));
  for (const x of [-1.12, 1.12]) for (const z of [-.7, .7]) { const k = sil(.36, .36, .26, M.koyu, x, .36, z), j = sil(.2, .2, .28, M.b, x, .36, z); k.rotation.x = j.rotation.x = Math.PI / 2; g.add(k, j); }
  for (const z of [-.5, .5]) g.add(kutu(.12, .14, .4, .05, new THREE.MeshStandardMaterial({ color: "#FFF7DC", emissive: "#FFE9A8", emissiveIntensity: .8 }), 1.72, .78, z), kutu(.1, .12, .4, .04, mat("#D9342B"), -1.73, .8, z)); return g; };
const kablo = (n, R = .045) => ag(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n.map(p => new THREE.Vector3(...p))), 60, R, 10), M.n);
const agac = (x, z, o = 1, r = ["#6DBB7B", "#86CC8D", "#5FAE70"]) => { const g = grup(sil(.13, .18, 1.9, M.tahta2, 0, .95, 0), top(1, matt(r[0]), 0, 2.6, 0), top(.75, matt(r[1]), .5, 3.2, .2), top(.7, matt(r[2]), -.55, 3.05, .1)); g.position.set(x, 0, z); g.scale.setScalar(o); return g; };
const el = id => document.getElementById(id), pop = (e, p, ek = "") => { e.style.visibility = p > .01 ? "" : "hidden"; e.style.opacity = kis(p * 4); e.style.transform = `${ek} scale(${.6 + .4 * p})`; };
const altyazi = t => { const k = KON.find(c => t >= c.a && t < c.b), a = el("alt"); a.style.visibility = k ? "" : "hidden"; if (k) { if (a.dataset.k !== k.yazi) { a.dataset.k = k.yazi; a.innerHTML = `<span>${k.yazi}</span>`; } a.className = k.kim; a.style.transform = `scale(${.86 + .14 * yay(t, k.a - .03, 1.6)})`; } };

/* ---------- son işlem: köşe gölgesi, alan derinliği, ışıma ---------- */
const hedef = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), kmp = new EffectComposer(r, hedef); kmp.addPass(new RenderPass(sc, cam));
const O = window.VERI.EFEKT || {}; let ao; if (O.ao !== 0) { const g = ao = new GTAOPass(sc, cam, W, H); g.updateGtaoMaterial({ radius: .35, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 8 }); const b = g.setSize.bind(g); g.setSize = (w, h) => b(w / 2, h / 2); kmp.addPass(g); }
const bokeh = new BokehPass(sc, cam, { focus: 7, aperture: .0011, maxblur: .0075 }); if (O.bokeh !== 0) kmp.addPass(bokeh); if (O.isima !== 0) kmp.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), .16, .5, .95)); kmp.addPass(new OutputPass());
const cizim = (odak, sade) => { bokeh.uniforms.focus.value = cam.position.distanceTo(odak) - .5; if (ao) ao.enabled = !sade; bokeh.enabled = !sade; kmp.render(); };

export { THREE, sc, cam, gunes, dolgu, GOK, kis, ara, kar, yay, darbe, rast, agiz, N, S, T, K, mat, matt, M, ag, kutu, top, kapsul, sil, grup, koy, doku, simsek, cizgili, tente, istasyon, poz, ayna, INIK, ACIK, KULAK, KARIN, SEVINC, kirp, yuzle, gulus, agizla, insan, oyuncu, faz, FZ, araba, kablo, agac, el, pop, altyazi, cizim };
