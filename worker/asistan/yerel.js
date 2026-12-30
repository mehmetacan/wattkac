// Yerel komut motoru: Türkçe cümleyi yapay zekâ olmadan komuta çevirir ve ne kadar emin olduğunu söyler.
// Emin değilse (anlaşılmayan sözcük, belirsiz niyet) cümle yapay zekâya bırakılır; hiçbir komut tahminle çalıştırılmaz.
import { DOLGU } from "./sozluk.js"
import { birHata, hazirla, kokler } from "./metin.js"
import {
  aglar,
  akim,
  al,
  anlasma,
  bankalar,
  cevre,
  cikisMi,
  guc,
  hepsi,
  molaSaati,
  sayilar,
  gucAraligi,
  sinifla,
} from "./varlik.js"
import { HARITALAR, eylemEkle } from "./eylem.js"
import { bosKomut } from "./sema.js"
import { araYerler } from "./ara.js"
import { yerleriAl } from "./yer-adi.js"

/** Yazım hatası düzeltilen sözcükler; öteki sözcükler düzeltilmez (yanlış komut yerine yapay zekâya bırakılır). */
const DUZELT =
  `yakin yakinda yakindaki yakinimda yakinimdaki istasyon istasyonlar istasyonlari istasyonu goster listele temizle
  filtre filtreler filtreleri filtreyi sarjim batarya kampanya kampanyali kampanyasi kampanyalari trugo esarj voltrun otopriz garanti ziraat akbank
  ucuz ucuzu ucuzdan rota rotayi rotasi iptal musait uzeri sirala karsilastir hizli gizle bitiyor konumuma restoran starbucks`.split(
    /\s+/,
  )
const DOGRU = new Set([
  ...DUZELT,
  ..."yakit yaninda yanindaki kaldi kaldim yakti hizla hizda hizim gosterme sarjin sarjla sarji ucuza ucuzlar gizli sirada uzere rotam rotada".split(
    " ",
  ),
])
const DEYIS = [
  [/ sarz/g, " sarj"],
  [/ (?:gidiyom|gidiyoz|gidiyoruz)(?= )/g, " gidiyorum"],
  [/ (?:gidicem|gidecem|gidecegiz|gitcem|gidicez)(?= )/g, " gidecegim"],
  [/ (?:var mi|varmi|yok mu|yokmu)(?= )/g, " var"],
]
const kelimeDuzelt = w =>
  w.length < 4 || DOGRU.has(w) || DOLGU.has(w) ? w : (DUZELT.find(k => k.length > 4 && birHata(w, k)) ?? w)
function duzelt(s) {
  const t = DEYIS.reduce((x, [r, y]) => x.replace(r, y), s)
  return ` ${t.trim().split(" ").map(kelimeDuzelt).join(" ")} `
}

const SIRA_SOZ = [
  [1, / (?:ilk|birinci|1 inci)[a-z]{0,6}(?= )/],
  [2, / (?:ikinci|2 inci)[a-z]{0,6}(?= )/],
  [3, / (?:ucuncu|3 inci)[a-z]{0,6}(?= )/],
  [4, / (?:dorduncu|4 inci)[a-z]{0,6}(?= )/],
  [5, / (?:besinci|5 inci)[a-z]{0,6}(?= )/],
]
/** "ilkini değil ikinciyi" → 2; sıra sayısı söylenmediyse null. */
function siraNo(c) {
  for (const [, r] of SIRA_SOZ) al(c, new RegExp(`${r.source} degil(?= )`))
  const n = SIRA_SOZ.find(([, r]) => al(c, r))?.[0]
  // "99. durağı": listede olmayan sıra da komutla gider, kaç durak olduğu söylenir
  return (
    n ?? (/ \d{1,3} inci (?:dura[kg]|istasyon)/.test(c.ilk) ? Number(al(c, / (\d{1,3}) inci(?= )/)?.[1]) || null : null)
  )
}

const R = {
  acil: / (?:acil\w*|bitmek uzere|bitiyor\w*|bitti|bitecek|bitmeden|yolda kal\w*|azaldi|kritik|cok az kaldi|cok az|yetmeyecek|yetmez|tukeniyor|tukendi)(?= )/,
  yardim:
    / (?:yardim\w*(?: et\w*)?|neler yap\w*|ne yapabil\w*|nasil kullan\w*|nasil calis\w*|ne sorabil\w*|komutlar\w*)(?= )/,
  geri: / (?:geri getir\w*|geri al\w*|onceki\w*(?: (?:hal\w*|liste\w*|sonuc\w*|filtre\w*))?(?: don\w*)?|eski hal\w*|az once gosterdig\w*)(?= )/,
  temizle:
    / (?:(?:butun |tum )?(?:filtre|suzgec)\w*(?: hepsini)? (?:temizle\w*|kaldir\w*|sil\w*|sifirla\w*|iptal\w*|kapat\w*)|(?:hepsini|her seyi) (?:temizle\w*|sifirla\w*|sil\w*)|temizle\w*|sifirla\w*|bastan basla\w*|filtresiz\w*)(?= )/,
  rotaSil:
    / (?:rota\w*|guzergah\w*|yol ustu\w*|yolculu\w*|navigasyon\w*|yolu)(?: (?:arama\w*|mod\w*))? (?:iptal\w*|kaldir\w*|sil\w*|temizle\w*|kapat\w*|bitir\w*|sonlandir\w*|durdur\w*|vazgec\w*)(?: et\w*)?(?= )| (?:(?:rota|guzergah|navigasyon)(?:m|mi)?dan|yol ustu(?:nden)?(?: (?:mod|arama)\w*)?) cik(?:alim|mak|ayim)?(?= )| iptal et\w* rota\w*(?= )/,
  durakSil:
    / (?:(?:son|ekledigim|en son)(?: ekle\w*)?(?: durag\w*| istasyon\w*)?|durag\w*) (?:kaldir\w*|sil\w*|cikar\w*|iptal\w*)(?: et\w*)?(?= )| vazgectim(?= )/,
  baska:
    / (?:(?:burasi|bura|burada|bu istasyon|bu durak|istasyon|durak)(?: (?:da|su an|simdi|cok))* )?(?:dolu|arizali|bozuk|kapaliymis|calismiyor\w*)(?: (?:ymis|cikti|gorunuyor))?(?= )| (?:(?:bu|su|o) )?(?:durag\w*|istasyonu\w*|bunu|burayi) (?:baska\w*(?: \w+)? )?degistir\w*(?= )|(?<= \w+(?:yla|yle)) degistir\w*(?= )| (?:yerine )?(?:baska|farkli|alternatif)(?: (?:bir|bi|tane\w*))*(?: (?:istasyon\w*|durak\w*|durag\w*|yer\w*))?(?: (?:bul\w*|oner\w*|goster\w*|sec\w*|var|olsun|getir\w*))?(?= )/,
  durakEkle:
    / (?:rota\w*|yol\w*|guzergah\w*|plan\w*|durak olarak|durak) ekle\w*(?= )| ekle\w* (?:rota\w*|yola)(?= )| (?:ugra\w*|durak yap\w*)(?= )/,
  konum:
    / (?:harita\w* )?(?:konumum\w*|bulundugum yer\w*|oldugum yer\w*|bana) (?:getir\w*|git\w*|don\w*|odakla\w*|ortala\w*|goster\w*)(?= )| (?:neredeyim|nerdeyim)(?= )/,
  karsilastir: / (?:karsilastir\w*|kiyasla\w*|farki ne\w*|arasindaki fark\w*)(?= )/,
  maliyet:
    / (?:ne kadar tut\w*|kaca (?:dolar\w*|sarj\w*|mal\w*|gelir|doldur\w*)|kac (?:tl|lira|para)\w*(?: (?:tut\w*|oder\w*|eder\w*|yazar\w*))?|maliyet\w*|ucreti ne\w*|ne kadar ode\w*|ne kadara\w*|fiyati ne\w*)(?: hesapla\w*)?(?= )/,
  yeter:
    / (?:(?:sarj|batarya|menzil|pil)\w* )?(?:yetec\w*|yetece\w*|yettig\w*|yetisebil\w*|varabilecegim|ulasabilecegim|gidebilecegim)(?= )/,
  menzil:
    / (?:kac km (?:gid\w*|yol\w*)|kac kilometre (?:gid\w*|yol\w*)|kac km yol gid\w*|ne kadar (?:gid\w*|yol gid\w*)|menzilim (?:ne\w*(?: kadar)?|kac(?: km| kilometre)?)|menzil\w* hesapla\w*|nereye kadar gid\w*|yeter mi|yetermi|yetisir mi|varabilir mi\w*|ulasabilir mi\w*)(?= )/,
  ekle: / ekle\w*(?= )/,
  detay: / (?:detay\w*|ayrinti\w*|bilgi\w*)(?= )/,
  yolTarifi: / (?:yol tarifi\w*|navigasyon\w*|tarif et\w*)(?: (?:al\w*|ver\w*|baslat\w*|ac\w*))?(?= )/,
  yolUstu:
    / (?:yol(?:un|um|umun)? ustu\w*|guzergah\w* ustu\w*|yol(?:umu|u) uzatma\w*|yoldan sapma\w*|yolumdaki\w*|yoldaki\w*|yolundaki\w*|yolunda|yolda(?= .*(?:istasyon|yerler))|yolu(?= (?:sarj )?istasyon)|(?:yol\w*|guzergah\w*|rota\w*) (?:uzeri\w*|boyu\w*)|(?:istikamet|yonunde|guzergahinda|rotasinda)\w*|giden yol\w*|yolu ustu\w*|rotamdaki\w*|rotadaki\w*|guzergahtaki\w*|guzergahimdaki\w*|onumde\w*|onumuzde\w*|ilerideki\w*)(?= )/,
  plan: / (?:rota\w*|guzergah\w*|yolculu\w*|seyahat\w*)(?: (?:planla\w*|olustur\w*|ciz\w*|yap\w*|hesapla\w*|kur\w*|cikar\w*))?(?= )| (?:planla\w*|gidecegim|gitmek|gitmeli\w*|gidelim|gideyim|gidebil\w*|gitmem|git|sur|nasil (?:gid|ulas|var)\w*|gotur\w*|surelim|yonlendir\w*|yol (?:goster|ciz)\w*)(?= )/,
  gidis: / (?:gidiyor\w*|giderken|yoldayim|yola ciktim|gidis\w*|variyorum)(?= )/,
  yakin:
    / (?:en yakin\w*|yakin\w*|cevre\w*|etraf\w*|civar\w*|buraya|burada|buralarda|bulundugum yer\w*|konumum\w*)(?= )/,
  musait: / (?:musait\w*|bos(?:ta|lari|lar| olan\w*)?|uygun olan\w*|calisan\w*|kullanilabilir\w*)(?= )/,
  kampanya: / (?:kampanya\w*|indirim\w*|bonus\w*|firsat\w*|avantaj\w*)(?: olan\w*)?(?= )/,
  yapamaz:
    / (?:donus yol\w*|karsi (?:yon\w*|serit\w*|taraf\w*)|saat \d+\w*|yarin\w*|aksam\w*|sabah\w*|rezerv\w*|randevu\w*|hava durumu\w*|trafik\w*)(?: (?:gosterme\w*|olmasin|varmak|orada|ol\w*|et\w*|yap\w*))*(?= )/,
}

/** Kişinin kendi kartına göre istiyor; "bana en uygun", "öner" ve "en avantajlı" da profile bakar. */
const KARTLI =
  / (?:kart(?!al)\w*|uygulamalarim\w*|banka\w*|profil\w*|bana (?:en )?uygun\w*|oner\w*|tavsiye\w*|en (?:karli|avantajli|indirimli|cok indirim|cok kazan)\w*)(?= )/

const SIRALAMA = [
  ["yakin", / en yakin\w* (?:(?:dan )?sirala\w*|hangisi|once)(?= )/],
  ["kamp", / (?:kart\w*|kampanya\w*) en (?:ucuz\w*|uygun\w*)(?= )/],
  ["ucuz", / ucuzdan pahaliya\w*(?: sirala\w*)?(?= )/],
  ["pahali", / pahalidan ucuza\w*(?: sirala\w*)?(?= )/],
  ["pahali", / (?:en pahali\w*|pahali\w*(?: (?:dan|sirala\w*))?)(?= )/],
  [
    "ucuz",
    / (?:(?:en|daha) (?:ucuz\w*|uygun(?: fiyatli\w*)?|uygunu\w*|hesapli\w*|ekonomik\w*)|ucuz\w*|hesapli\w*|ekonomik\w*|uygun fiyatli\w*|fiyat\w* (?:gore|sirala\w*))(?= )/,
  ],
  ["guc", / (?:en|daha) (?:hizli\w*|guclu\w*|yuksek guclu\w*)(?= )| guc\w* (?:gore|sirala\w*)(?= )/],
]

/** Cümlenin ne istediğini gösteren sözler; bulunanlar cümleden çıkarılır. */
function belirtiler(c) {
  const o = {}
  for (const k of ["yapamaz", "geri", "rotaSil", "durakSil", "baska", "durakEkle"]) o[k] = R[k].exec(c.s)?.[0].trim()
  for (const k in o) hepsi(c, R[k])
  return o
}
/** Kalan belirtiler; süzgeç sözcükleri ayrıldıktan sonra. */
function digerBelirtiler(c, o) {
  for (const k of Object.keys(R)) if (!(k in o)) o[k] = hepsi(c, R[k])
  return o
}

const akimHiz = (b, sira) => (b.plan && sira === "guc" ? "hizli" : null)
const VARIS_ISE = l => l.find(y => y.g === "varis")

const adi = y => y?.ad ?? null
const yolculukMu = (b, bas) => Boolean(b.plan || b.yolUstu || b.gidis || bas)

/** Yolculuğun iki ucu: eklerinden, yoksa sırasından ("Antalya Ankara rota"). */
function uclar(yerler, b) {
  const bas = yerler.find(y => y.g === "baslangic")
  const yalin = yerler.filter(y => y.g === "yalin")
  const varis = VARIS_ISE(yerler) ?? (yolculukMu(b, bas) ? yalin.at(-1) : undefined)
  return { varis, ilk: bas ?? (b.plan && yalin.length > 1 ? yalin[0] : undefined) }
}

/** Yerlerin görevi: varış, başlangıç ve arama yeri. */
function yerGorevi(yerler, b) {
  const { varis, ilk } = uclar(yerler, b)
  const kalan = yerler.filter(y => y !== varis && y !== ilk)
  // "Ankara'ya yakın istasyonlar": varış değil arama yeri
  if (varis && b.yakin && !yolculukMu(b, ilk)) return { baslangic: null, varis: null, yer: varis.ad, fazla: kalan }
  if (varis) return { baslangic: adi(ilk), varis: varis.ad, yer: null, fazla: kalan }
  return { baslangic: adi(ilk), varis: null, yer: adi(kalan[0]), fazla: kalan.slice(1) }
}

const SUZGEC_LISTE = ["ag", "agHaric", "agTercih", "uygulama", "cevre"]
const SUZGEC_DEGER = ["profil", "akim", "guc", "musait", "yakinKm", "sapmaDk", "sapmaKm"]
const suzgecVar = k => SUZGEC_LISTE.some(a => k[a].length > 0) || SUZGEC_DEGER.some(a => k[a])

/** Niyet kuralları sırayla; ilk uyan geçerlidir. x: {k komut, b belirtiler, bag bağlam}. */
const NIYETLER = [
  ["PLAN_ROUTE", ({ b, k }) => k.cikis && !b.menzil && !b.maliyet],
  // Plan açıkken "şarjım %34 oldu": kalan yol o şarjla yeniden planlanır
  ["PLAN_ROUTE", ({ b, k, bag }) => bag.plan && k.sarj !== null && !b.menzil && !b.maliyet && !b.baska],
  ["SEARCH_NEARBY", ({ k }) => k.yeter && !k.varis && !k.yer],
  [
    "LOW_BATTERY_ASSISTANCE",
    ({ b, k }) => !k.varis && (b.acil || (k.sarj !== null && k.sarj <= 15 && !b.maliyet && !b.menzil)),
  ],
  ["HELP", ({ b, k }) => b.yardim && !k.varis && !suzgecVar(k)],
  ["FOLLOW_UP", ({ b }) => b.geri],
  ["CLEAR_ROUTE", ({ b }) => b.rotaSil],
  ["REPLACE_STATION", ({ b }) => b.baska],
  ["ADD_STOP", ({ b, k }) => b.durakEkle || (k.siraNo !== null && b.ekle)],
  ["REMOVE_STOP", ({ b }) => b.durakSil],
  ["RESET_FILTERS", ({ b, k }) => b.temizle && !suzgecVar(k)],
  // Hız ve istasyona varış şarjı yalnızca planda anlamlıdır; varış söylenmediyse sorulur
  ["PLAN_ROUTE", ({ b, k }) => (k.hiz !== null || k.istasyonSarj !== null) && !b.menzil && !b.maliyet],
  ["CALCULATE_COST", ({ b, k }) => (b.maliyet || k.kwh !== null) && !k.varis],
  ["CALCULATE_RANGE", ({ b, k }) => b.menzil && !k.varis],
  ["SEARCH_ALONG_ROUTE", ({ b, k }) => (b.gidis || b.yolUstu) && !b.plan && (k.varis || b.yolUstu)],
  ["PLAN_ROUTE", ({ b, k }) => k.varis || b.plan || b.gidis],
  ["COMPARE_STATIONS", ({ b }) => b.karsilastir],
  ["STATION_DETAILS", ({ b, k }) => b.detay || b.yolTarifi || k.siraNo !== null],
  ["SEARCH_LOCATION", ({ k }) => k.yer],
  ["FIND_CAMPAIGN", ({ b, k }) => b.kampanya || k.banka.length],
  ["SEARCH_NEARBY", ({ b }) => b.yakin],
  ["SHOW_LOCATION", ({ b, k }) => b.konum && !suzgecVar(k) && !k.sira],
  ["FIND_NEARBY_POI", ({ k }) => k.cevre.length && !suzgecVar({ ...k, cevre: [] })],
  ["SORT_STATIONS", ({ k }) => k.sira && !suzgecVar(k)],
  ["FILTER_STATIONS", ({ k }) => suzgecVar(k)],
  ["CALCULATE_RANGE", ({ k }) => k.sarj !== null || k.menzilKm !== null],
  ["PLAN_ROUTE", ({ k }) => k.varisSarj !== null],
  ["SEARCH_NEARBY", ({ c }) => /istasyon|sarj/.test(c.ilk)],
]

/** Niyet ve cümlede kalan (anlaşılmayan) sözcükler. */
const anlasilmayan = c =>
  c.s
    .trim()
    .split(" ")
    .filter(w => w && !kokler(w).some(k => DOLGU.has(k)))

const sapma = s => s.sapmaKm ?? (s.sapmaM ? s.sapmaM / 1000 : null)
function uzaklik(s) {
  if (s.yaklasikKm) return Math.round(s.yaklasikKm * 1.2)
  return s.yakinKm ?? (s.yakinM ? s.yakinM / 1000 : null)
}

/** Sıralama; kişinin kartı söz konusuysa en ucuz, onun ödeyeceği fiyata göredir. */
function sirala(c) {
  const kartli = KARTLI.test(c.s)
  const sira = SIRALAMA.find(([, r]) => al(c, r))?.[0] ?? null
  return kartli && (!sira || sira === "ucuz") ? "kamp" : sira
}

/** Güç koşulu ve ona uyan akım sınıfları. */
function gucSinif(akimlar, g) {
  if (!g) return { guc: null, akim: akimlar }
  const { enAz, enCok, dahil, yalin } = g
  return { guc: { enAz, enCok, dahil }, akim: sinifla(akimlar, g, yalin) }
}

const SAYI_ALANLARI = ["sarj", "hedefSarj", "varisSarj", "istasyonSarj", "hiz", "menzilKm", "sapmaKm", "sapmaDk", "kwh"]
function doldur(c, b) {
  const k = bosKomut()
  k.siraNo = siraNo(c)
  const { profil, belirsiz, banka } = anlasma(c)
  b.anlasma = belirsiz
  k.profil = profil
  Object.assign(k, aglar(c))
  k.akim = akim(c)
  const aralik = gucAraligi(c)
  const s = sayilar(c)
  k.cikis = cikisMi(c, s)
  Object.assign(k, gucSinif(k.akim, aralik ?? guc(c)))
  for (const a of SAYI_ALANLARI) k[a] = s[a] ?? null
  k.yakinKm = uzaklik(s)
  k.sapmaKm = sapma(s)
  k.banka = bankalar(c)
  k.sira = sirala(c) ?? (banka ? "kamp" : null)
  Object.assign(k, cevre(c))
  digerBelirtiler(c, b)
  k.musait = b.musait
  k.yeter = Boolean(b.yeter)
  k.kampanya = b.kampanya || Boolean(banka)
  return k
}

/** Rota planının tercihi: "en ucuz" / "en hızlı"; istasyon sıralaması değildir. */
function planaUyarla(k, b) {
  if (k.niyet !== "PLAN_ROUTE") return
  k.tercih = k.sira === "ucuz" ? "ucuz" : akimHiz({ plan: true }, k.sira)
  k.sira = null
  if (b.acele) k.tercih = "hizli"
}

/** Mola saati ya da uğranacak yer söylendiyse yolculuk planlanır; varış söylenmediyse uğranacak yer açık yola eklenir. */
function araUygula(k) {
  if (k.molaSaat !== null) k.niyet = "PLAN_ROUTE"
  if (!k.ara.length) return
  k.niyet = k.varis ? "PLAN_ROUTE" : "ADD_STOP"
  if (!k.molaYeri) return
  k.birDurakta = [...new Set([...k.birDurakta, ...k.herDurakta])]
  k.herDurakta = []
}

const EKSIKLER = {
  PLAN_ROUTE: (k, bag) => (k.varis || bag.plan ? [] : ["varis"]),
  SEARCH_ALONG_ROUTE: (k, bag) => (k.varis || bag.yol ? [] : ["varis"]),
}

/** Sorulacak bilgi: "anlaşmalı" sözünün neyi anlattığı, sonra varış. */
const eksikler = (k, bag, b) => {
  if (b.anlasma) return ["anlasma"]
  return [...(k.cikis && k.sarj === null ? ["cikis"] : []), ...(EKSIKLER[k.niyet]?.(k, bag) ?? [])]
}

/**
 * Cümle → {komut, guven, kalan}. guven: 1 bütün sözcükler anlaşıldı ve niyet belli; her anlaşılmayan sözcük 0,25,
 * çelişki 0,5 düşürür; niyet yoksa 0.
 */
export function yerelAnla(metin, bag = {}) {
  const { s, ozgun } = hazirla(metin)
  const c = { s: duzelt(s), ilk: s }
  // "%50 indirimli": şarj yüzdesi değil kampanya oranı
  hepsi(c, / (?:yuzde |%)? ?\d+ (?=(?:indirim|bonus)\w* )/)
  const acele = hepsi(c, / (?:acelem|acele|bir an once|cabucak|en kisa surede)(?= )/)
  const dis = hepsi(c, HARITALAR)
  const { yerler, kalan } = yerleriAl(c.s, ozgun)
  const { ara, mola, diger, s: arasiz } = araYerler(yerler, kalan)
  c.s = arasiz
  const molaSaat = molaSaati(c, mola)
  const b = belirtiler(c)
  Object.assign(b, { acele, yolAcik: bag.yol === true })
  let k = doldur(c, b)
  const { fazla, ...yer } = yerGorevi(diger, b)
  Object.assign(k, yer, { ara, molaYeri: mola, molaSaat })
  k.niyet = NIYETLER.find(([, f]) => f({ k, b, bag, c }))?.[0] ?? "UNKNOWN"
  k = eylemEkle(k, b, s, dis)
  araUygula(k)
  planaUyarla(k, b)
  k.eksik = eksikler(k, bag, b)
  if (b.yapamaz) k.yapilamayan.push(b.yapamaz)
  const art = [...anlasilmayan(c), ...fazla.map(y => y.ad)]
  const celiski = k.ag.some(a => k.agHaric.includes(a)) || (b.temizle && k.niyet !== "RESET_FILTERS")
  const guven = k.niyet === "UNKNOWN" ? 0 : Math.max(0, 1 - 0.25 * art.length - 0.5 * celiski)
  return { komut: k, guven, kalan: art }
}

const AYRAC = " · "
const YUZDE =
  /^ (?:sarj\w* )?(?:yaklasik )?(?:yuzde )?(\d{1,3})(?: (?:falan|filan|civar\w*|gibi|kadar|ol\w*|ile|var|sarj\w*|cik\w*|dolu|kaldi))* $/
const DOLU = /^ (?:sarj\w* )?(?:tam|tamamen|ful\w*)?(?: ?dolu\w*)? $/
const yuzdesi = s => YUZDE.exec(s)?.[1] ?? (s.trim() && DOLU.test(s) ? 100 : null)

/**
 * Sorulan sorunun yanıtı önceki cümleden " · " ile ayrılmış gelir (Asistan.tsx).
 * Yolculuğun ardından söylenen yüzde yola çıkış şarjıdır; yanıt yerine yeni bir istek söylendiyse önceki bırakılır.
 */
export function yanitiBirlestir(metin, bag) {
  const i = metin.lastIndexOf(AYRAC)
  const once = metin.slice(0, Math.max(i, 0)).replaceAll(AYRAC, ". ")
  if (!once) return metin
  const yanit = metin.slice(i + AYRAC.length)
  const n = yuzdesi(hazirla(yanit).s)
  if (n !== null) {
    const o = yerelAnla(once, bag).komut
    return o.yeter && !o.varis ? `${once}. Şarjım yüzde ${n}` : `${once}. Çıkış şarjım yüzde ${n}`
  }
  const { komut, guven } = yerelAnla(yanit, bag)
  const yeni = guven === 1 && (komut.varis || komut.sarj === null)
  return yeni && yerelAnla(once, bag).komut.varis ? yanit : `${once}. ${yanit}`
}

/**
 * Isınma: düzenli ifadeler ilk kullanımda derlenir (~100 ms). Worker açılırken yapılır; açılışın süre sınırı (1 sn) istek başına
 * işlemci sınırından (ücretsiz planda 10 ms) ayrıdır, böylece ilk kullanıcının isteği bu sınıra takılmaz.
 */
const ISINMA = [
  "Antalya'dan Ankara'ya rota planla, şarjım %60, varışta yüzde 20 kalsın, yolda Köfteci Yusuf olsun",
  "yakınımdaki 150 kW ve üzeri trgo olmasn en fazla 10 km sapma, müsait olsun",
  "Kadıköy'deki en ucuz istasyonlar, garanti kampanyası",
  "ikinciyi rotama ekle",
  "40 kWh kaç TL tutar",
  "şarjım bitiyor kaç km giderim",
]
for (const m of ISINMA) yerelAnla(m)
