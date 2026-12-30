// Rota planı açıkken söylenenler: plana dair sorular ("ne zaman varırım") ve yol üstünde arama ("Domino's hangi istasyonda").
// Bunlar planı değiştirmez ve haritaya götürmez: yanıtı plan ekranı, kendi hesabından verir. Yalnızca yeni istemciye (s: 3) gider.
import { hazirla } from "./metin.js"
import { bosKomut } from "./sema.js"
import { yerelAnla } from "./yerel.js"

const YOLCULUK = "(?:rota\\w*|plan\\w*|yol\\w*|guzergah\\w*|yolculu\\w*|seyahat\\w*)"
/** Sorulan bilgi ve sözleri; ilk uyan geçerlidir. */
const BILGI = [
  [
    "sonraki",
    / (?:sonraki|siradaki|onumdeki|gelecek|ilk) (?:dura[kg]|mola|sarj)\w* .*(?:kac|ne|nere\w*|nerde\w*|uzak\w*|kaldi\w*|hangi\w*)(?= )/,
  ],
  ["sonraki", / (?:kac km|kac kilometre|ne kadar)(?: yol\w*)? (?:kaldi\w*|var)(?= )/],
  [
    "varis",
    / (?:ne zaman|saat kac\w*|kacta|kac gibi) (?:orada\w*|var(?:ir|ac|mis)\w*|ulas\w*|gelir\w*)(?= )| varis saat\w*(?= )| (?:ne kadar|kac saat|kac dakika) (?:sur\w*|cek\w*)(?= )/,
  ],
  ["maliyet", / (?:kac (?:tl|lira|para)|ne kadar|kaca)\w* (?:tut\w*|oder\w*|eder\w*|mal\w*|harca\w*)(?= )/],
  ["maliyet", / (?:toplam |sarj )(?:maliyet\w*|masraf\w*|ucret\w*|tutar\w*)(?= )/],
  ["durak", / kac (?:kere|kez|defa|yerde|durak\w*|mola\w*)(?= )/],
  [
    "durak",
    / (?:nerede|nerelerde|nerde|nerlerde|hangi istasyon\w*) (?:dur\w*|mola\w*|sarj (?:ol|ed)\w*)(?= )| duraklar\w* (?:ne\w*|hangi\w*|say\w*|goster\w*|listele\w*)(?= )/,
  ],
  [
    "ozet",
    new RegExp(
      ` ${YOLCULUK} (?:ozet\\w*|anlat\\w*|analiz\\w*|acikla\\w*|degerlendir\\w*|nasil)(?= )| (?:ozetle\\w*|analiz et\\w*) ${YOLCULUK}(?= )`,
    ),
  ],
]
const SUZGEC = ["cevre", "ag", "agHaric", "uygulama", "banka", "ara"]
/** Başka bir istek de taşıyan cümle (yer, ağ, şarj miktarı, varış) yalnızca bilgi sorusu değildir. */
const yalnizSoru = k => !SUZGEC.some(a => k[a].length) && [k.varis, k.yer, k.kwh, k.sarj].every(v => v === null)

/** "Öbür güzergâhtan gidelim": siraNo 0, seçili olmayan sıradaki güzergâh. */
const OBUR_YOL =
  / (?:diger|obur|oteki|baska|farkli|alternatif)(?: bir)? (?:guzergah\w*|rota\w*|yol(?:u|da|dan|a)?)(?= )(?!.* (?:var|varmi)(?= ))/
/** "Konya'dan geçmeyelim". */
const KACIN =
  / (?:(?:gec|gir)me(?:yelim|yeyim|yeyin|den|sin)?|ugrama(?:yalim|yayim|dan|sin)?|(?:gecmek|girmek|ugramak) istemi\w*)(?= )/
const sehri = k => k.ara[0] ?? k.yer ?? k.varis ?? k.baslangic

/** Yalnızca plana dair söz: bilgi sorusu, öbür güzergâh ya da geçilmek istenmeyen şehir; değilse null. Yapay zekâya gidilmez. */
export function planSozu(metin) {
  const { s } = hazirla(metin)
  const k = yerelAnla(metin, { yol: true, plan: true }).komut
  const bilgi = BILGI.find(([, r]) => r.test(s))?.[0]
  if (bilgi && yalnizSoru(k)) return { ...bosKomut(), niyet: "PLAN_INFO", bilgi }
  if (OBUR_YOL.test(s) && yalnizSoru(k)) return { ...bosKomut(), niyet: "PLAN_ROUTE", siraNo: 0 }
  if (KACIN.test(s) && sehri(k) && !k.cevre.length) return { ...bosKomut(), niyet: "REMOVE_STOP", ara: [sehri(k)] }
  return null
}

const SORU =
  / (?:hangi\w*|nere\w*|nerde\w*|var|varmi|goster\w*|bul|bulur\w*|bulsana|bulabil\w*|listele\w*|ara|arar|kac\w*|neler\w*)(?= )/
/** Planın değişmesi istenen sözler: soru değildir. */
const DEGISSIN =
  / (?:sadece|yalniz\w*|planla\w*|olsun|olmasin|mola ver\w*|dur(?:mak|alim|ayim)|ekle\w*|degistir\w*|cikar\w*|kaldir\w*|yeniden)(?= )/
const CEVREMDE = / (?:yakinim|cevrem|etraf|civar|bulundugum|konumum|burada|buralarda)\w*(?= )/
const ARANAN = new Set([
  "FIND_NEARBY_POI",
  "SEARCH_ALONG_ROUTE",
  "SEARCH_NEARBY",
  "FILTER_STATIONS",
  "SORT_STATIONS",
  "STATION_DETAILS",
])
const kosullu = k => [k.cevre, k.ag, k.agHaric, k.uygulama].some(l => l.length) || Boolean(k.akim || k.guc || k.sira)
/** Aranan istasyon mu; "yakınımdaki" yolu değil bulunulan çevreyi, yer adı orayı anlatır. */
const yoldaMi = (k, s) => ARANAN.has(k.niyet) && k.siraNo === null && !k.varis && !k.yer && !CEVREMDE.test(s)

const YOL_SECIMI = / (?:guzergah\w*|rota\w*|yol(?:u|da|dan|un)?)(?= )/
/** "İkinci güzergâhta Domino's var mı": yer bütün güzergâhlarda aranır, karşılaştırması plan ekranındadır. */
const guzergahta = (k, s) => k.cevre.length > 0 && / guzergah\w*(?= )/.test(s)
/** "İkinci güzergâhı seç": sıra durağın değil yolundur. */
const guzergahSecimi = (k, s) => k.siraNo !== null && YOL_SECIMI.test(s) && !/ (?:dura[kg]|istasyon)\w*(?= )/.test(s)

const CIKSIN = / (?:cikar\w*|kaldir\w*|sil\w*|iptal\w*|vazgec\w*)(?= )/
/** "Afyon'dan gidelim": plan açıkken başlangıç değil, geçilecek yer. */
const YOLUNDAN = / (?:gidelim|gideyim|gitmek|gitsek|gitsem)(?= )/
const MOLADA = / (?:mola\w*|yemek|yiy\w*|kahve|icel\w*|icmek|dinlen\w*|dur(?:alim|mak|ayim)|sarj (?:ol|ed|et)\w*)(?= )/
const LISTELE = / (?:istasyonlar\w*|goster\w*|listele\w*|hangi\w*|var)(?= )/
/** "Afyon'dan gidelim" denen yer; yolculuğun kendisi anlatılıyorsa null. */
const yolundaki = (k, s) => (!k.varis && k.sarj === null && YOLUNDAN.test(s) ? k.baslangic : null)
const adiGecen = (k, yolundan) => (k.ara.length ? k.ara : [k.yer ?? k.varis ?? yolundan].filter(Boolean))
const molaMi = (k, s) => Boolean(k.yer) && MOLADA.test(s) && !LISTELE.test(s)

/** Planda adı geçen şehir: yoldan çıkar, orada mola ver ya da oraya uğra; haritada aranacak yerse null. */
function sehirli(k, s) {
  const yolundan = yolundaki(k, s)
  const ara = adiGecen(k, yolundan)
  if (!ara.length) return null
  const o = { ...k, niyet: "ADD_STOP", baslangic: null, varis: null, yer: null, ara, siraNo: null, eksik: [] }
  if (CIKSIN.test(s)) return { ...o, niyet: "REMOVE_STOP", molaYeri: null, durakta: / dura[kg]\w*(?= )/.test(s) }
  if (molaMi(k, s)) return { ...o, molaYeri: k.yer, birDurakta: k.cevre, herDurakta: [] }
  return k.niyet === "ADD_STOP" || yolundan ? o : null
}

/** Açık planda söylenen: şehir yola eklenir ya da çıkar, istasyon yol üstünde aranır. durakta: önce planın kendi duraklarına bakılır. */
export function planaUygula(k, metin) {
  const { s } = hazirla(metin)
  const sehir = sehirli(k, s)
  if (sehir) return sehir
  if (!k.varis && !k.yer) {
    if (guzergahta(k, s)) return { ...k, niyet: "FIND_NEARBY_POI", siraNo: null, birDurakta: k.cevre, herDurakta: [] }
    if (guzergahSecimi(k, s)) return { ...k, niyet: "PLAN_ROUTE" }
  }
  return yoldaAranan(k, s)
}

/** Planın yolunda arama ya da ekleme; plan değişmesi istenen cümle olduğu gibi kalır. */
function yoldaAranan(k, s) {
  if (!yoldaMi(k, s) || !kosullu(k)) return k
  if (/ ekle\w*(?= )/.test(s)) return { ...k, niyet: "ADD_STOP" }
  if (!SORU.test(s) || DEGISSIN.test(s)) return k
  return { ...k, niyet: "LIST_ON_ROUTE", durakta: / dura[kg]\w*(?= )/.test(s), birDurakta: [], herDurakta: [] }
}
