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

/** Plana dair bilgi sorusunun komutu; değilse null. Yapay zekâya gidilmez. */
export function planBilgisi(metin) {
  const { s } = hazirla(metin)
  const bilgi = BILGI.find(([, r]) => r.test(s))?.[0]
  if (!bilgi || !yalnizSoru(yerelAnla(metin, { yol: true, plan: true }).komut)) return null
  return { ...bosKomut(), niyet: "PLAN_INFO", bilgi }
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

/** Açık planda arama: istasyonlar yol üstünde aranır, plan değişmez. durakta: önce planın kendi duraklarına bakılır. */
export function planaUygula(k, metin) {
  const { s } = hazirla(metin)
  if (!yoldaMi(k, s) || !kosullu(k)) return k
  if (/ ekle\w*(?= )/.test(s)) return { ...k, niyet: "ADD_STOP" }
  if (!SORU.test(s) || DEGISSIN.test(s)) return k
  return { ...k, niyet: "LIST_ON_ROUTE", durakta: / dura[kg]\w*(?= )/.test(s), birDurakta: [], herDurakta: [] }
}
