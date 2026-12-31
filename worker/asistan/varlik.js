// Cümledeki şarj ağları, akım türü, sayılı koşullar, bankalar ve yakındaki yerler. Tanınan her parça cümleden çıkarılır;
// sonunda kalan sözcükler "anlaşılmadı" demektir ve güveni düşürür.
import { AGLAR, BANKA_SOZ, YER_SOZ } from "./sozluk.js"
import { kokler } from "./metin.js"

/** İlk eşleşmeyi cümleden çıkarır ve döndürür. */
export function al(c, r) {
  const m = r.exec(c.s)
  if (m) c.s = `${c.s.slice(0, m.index)} ${c.s.slice(m.index + m[0].length)}`.replace(/ +/g, " ")
  return m
}
/** Bütün eşleşmeler çıkarılır; bulunduysa true. */
export function hepsi(c, r) {
  let n = 0
  while (n < 9 && al(c, r)) n++
  return n > 0
}

const OLMASIN =
  "(?:haric\\w*|disinda\\w*|olmasin\\w*|istemi\\w*|istemem|istemez\\w*|gosterme\\w*|gizle\\w*|cikar\\w*|kaldir\\w*|degil|olmayan\\w*|yok|sevmi\\w*|haricinde)"
const ARA = "(?: (?:istasyon\\w*|ag\\w*|marka\\w*|olan\\w*|sarj\\w*|cihaz\\w*|unite\\w*|soket\\w*|gucunde\\w*|hic))*"

/** En çok 4 sözcüklük en uzun ağ adı; son sözcük ek alabilir. */
function agBul(l, i) {
  for (let n = Math.min(4, l.length - i); n > 0; n--) {
    const bas = l.slice(i, i + n - 1).join("")
    for (const k of kokler(l[i + n - 1])) {
      const ad = AGLAR.get(bas + k)
      if (ad) return { ad, n }
    }
  }
  return null
}

/** Ağ adları "@0", "@1" olur. */
function isaretle(c) {
  const l = c.s.split(" ").filter(Boolean)
  const adlar = []
  const out = []
  for (let i = 0; i < l.length;) {
    const b = agBul(l, i)
    out.push(b ? `@${adlar.push(b.ad) - 1}` : l[i])
    i += b?.n ?? 1
  }
  c.s = ` ${out.join(" ")} `
  return adlar
}

const DIZI = "((?:@\\d+(?: (?:ve|ile|veya|ya|da|de|hem|ne))* )+)"
const sec = (m, adlar) => [...m[1].matchAll(/@(\d+)/g)].map(x => adlar[x[1]])

/** Ağlar: istenen, istenmeyen, "mümkünse" ile söylenen ve öncekine eklenen. */
export function aglar(c) {
  const adlar = isaretle(c)
  const o = { ag: [], agHaric: [], agTercih: [], agEkle: false, uygulama: [] }
  const topla = (alan, r) => {
    for (let m = al(c, r); m; m = al(c, r)) o[alan].push(...sec(m, adlar))
  }
  topla("agHaric", new RegExp(`${DIZI}${ARA.replace("(?: ", "(?:").replace("))*", ") )*")}${OLMASIN}(?= )`))
  // "Trugo uygulamamla": ağın kendisi değil, uygulamasıyla şarj başlatılabilen bütün istasyonlar
  topla(
    "uygulama",
    new RegExp(`${DIZI}(?:uygulama\\w*|app\\w*)(?: (?:ile|gecerli\\w*|kullan\\w*|calis\\w*|acil\\w*))*(?= )`),
  )
  // "Trugo ile şarj" da uygulamayla erişimdir; "Trugo istasyonları" ve "Trugo'nun işlettiği" ağın kendisidir
  topla("uygulama", new RegExp(`${DIZI}(?:ile|uzerinden) sarj\\w*(?= )`))
  topla("agTercih", new RegExp(`(?:mumkunse|tercihen|oncelikle) ${DIZI}`))
  topla("agTercih", new RegExp(`${DIZI}(?:olursa|tercih\\w*)(?: (?:iyi|guzel|ederim|sebebim))*(?= )`))
  if (/@\d+ (?:da |de )?(?:ekle|dahil|olsun)/.test(c.s)) o.agEkle = /@\d+ (?:da|de) |ekle|dahil/.test(c.s)
  topla("ag", new RegExp(DIZI))
  if (o.agEkle) hepsi(c, / (?:ekle|dahil)(?= )/)
  return o
}

const ANLASMA = / (?:anlasmali|uyesi|uye|abonesi|abone) (?:oldugum|bulundugum)\w*(?= )/
const PROFIL_AG = / profil\w* (?:(?:secili|kayitli|sectigim|olan) )*ag\w*(?= )/
const AGLARIM = / (?:sarj )?ag(?:lar\w*|im\w*|a|i)?(?= )/
const BANKALI = / (?:banka\w*|kampanya\w*|kart\w*|indirim\w*)(?= )/
/**
 * "Anlaşmalı olduğum istasyonlar": profilde seçilen ağlar. Yalnız "anlaşmalı" bankanın kampanyası da olabilir: cümlede ağ ya da
 * banka geçmiyorsa sorulur (belirsiz). Banka söylendiyse profil değil kampanya aranır.
 */
export function anlasma(c) {
  const benim = al(c, ANLASMA) || al(c, PROFIL_AG)
  if (!benim && !al(c, / anlasmali\w*(?= )/)) return { profil: false, belirsiz: false }
  if (BANKALI.test(c.s)) return { profil: false, belirsiz: false, banka: hepsi(c, / banka\w*(?= )/) }
  const ag = hepsi(c, AGLARIM)
  return { profil: Boolean(benim || ag), belirsiz: !benim && !ag }
}

const AKIM = [
  [/ (?:ultra|super|cok|asiri) hizli(?: (?:sarj\w*|istasyon\w*|dc))?(?= )| hpc(?= )/, ["hpc"]],
  [
    / hizli (?:sarj\w*|istasyon\w*|olan\w*|unite\w*|cihaz\w*|soket\w*)(?= )| dc(?:ler\w*|yi|ye|de|deki|den|li|lik)?(?= )| dogru akim(?= )/,
    ["dc", "hpc"],
  ],
  [
    / (?:yavas|normal) (?:sarj\w*|istasyon\w*|olan\w*)(?= )| ac(?:ler\w*|yi|ye|de|deki|den|li|lik)?(?= )| alternatif akim(?= )/,
    ["ac"],
  ],
]
const TERS = { ac: ["dc", "hpc"], dc: ["ac"], hpc: ["ac", "dc"] }

/** Akım türleri (haritadaki çiplerle aynı: ac, dc 120 kW altı, hpc 120 kW ve üstü); null söylenmedi. */
export function akim(c) {
  let secili = null
  for (const [r, l] of AKIM) {
    const olumsuz = al(c, new RegExp(`(?:${r.source})(?: ve)?${ARA} ${OLMASIN}(?= )`))
    if (olumsuz) secili = TERS[l[0]]
    else if (al(c, r)) secili = [...new Set([...(secili ?? []), ...l])]
  }
  return secili
}

const N = "(\\d{1,4}(?: virgul \\d{1,2})?)"
const KW = "(?: (?:kw|kilovat|kilowatt|kilovatt)\\w*)"
const ALT = "(?:alti\\w*|asagi\\w*|dusuk\\w*|az\\w*)"
const UST = "(?:uzeri\\w*|ustu\\w*|ust|yukari\\w*|fazla\\w*|yuksek\\w*|buyuk\\w*|guclu\\w*)"
/** "100-200 kW", "100 ile 200 kW arası"; birim en az bir kez söylenmeli (yüzde ve km aralığıyla karışmasın). */
const ARASI = "(?:kadar|ara[ls]\\w*)"
const GUC_ARALIGI = [
  `${N}${KW}? (?:ile |ve |ila )?${N}${KW} ${ARASI}`,
  `${N}${KW} (?:ile |ve |ila )?${N} ara[ls]\\w*`,
  `${N}${KW}? (?:ile|ila) ${N}${KW}(?! ${UST}| ${ALT})`,
].map(r => new RegExp(` ${r}(?= )`))
/** Güç aralığı; şarj yüzdesinden önce ayrılır ("hızlı şarj 100-200 kW"). */
export function gucAraligi(c) {
  const m = GUC_ARALIGI.map(r => al(c, r)).find(Boolean)
  if (!m) return null
  const [a, b] = [Number(m[1]), Number(m[2])].toSorted((x, y) => x - y)
  return { enAz: a, enCok: b, dahil: true }
}

/** Haritadaki DC+ sınırı, kW. */
const HIZLI_KW = 120
/**
 * "DC" elektrik türüdür (dc ve hpc); söylenen güç hangi güç sınıflarına düşüyorsa yalnızca onlar seçilir.
 * yalin: "50 kW DC" gibi sınırsız söylenen güç kendi sınıfında kalır.
 */
export function sinifla(akimlar, g, yalin = false) {
  if (!akimlar || !g) return akimlar
  const uyan = {
    ac: true,
    dc: g.enAz === null || g.enAz < HIZLI_KW,
    hpc: yalin ? g.enAz >= HIZLI_KW : g.enCok === null || g.enCok > HIZLI_KW || (g.enCok === HIZLI_KW && g.dahil),
  }
  const l = akimlar.filter(a => uyan[a])
  return l.length ? l : akimlar
}

/** Güç koşulları sırayla: [kalıp, eşleşmeden koşul]. "150 üzeri" ve "150 altı" 150'yi dışarıda, "150 ve üzeri" içeride bırakır. */
const GUC = [
  [`${N}${KW}? (?:dan |den )?${ALT}(?: olan\\w*)? ${OLMASIN}`, n => ({ enAz: n, dahil: true })],
  [`${N}${KW}? (?:dan |den )?${UST}(?: olan\\w*)? ${OLMASIN}`, n => ({ enCok: n })],
  [`(?:en az|minimum|asgari|min) ${N}${KW}`, n => ({ enAz: n, dahil: true })],
  [`(?:en fazla|en cok|maksimum|azami|max) ${N}${KW}`, n => ({ enCok: n })],
  [`${N}${KW}? (?:ve|veya|ya da)(?: daha)? ${UST}`, n => ({ enAz: n, dahil: true })],
  [`${N}${KW}? (?:dan |den )?(?:daha )?${UST}`, n => ({ enAz: n, dahil: false })],
  [`${N}${KW} kadar`, n => ({ enCok: n })],
  [`${N}${KW}? ve (?:daha )?${ALT}`, n => ({ enCok: n })],
  [`${N}${KW}? (?:dan |den )?(?:daha )?${ALT}`, n => ({ enCok: n, dahil: false })],
  [`${N}${KW}? (?:lik|luk)\\w*`, n => ({ enAz: n, yalin: true })],
  [`${N}${KW}`, n => ({ enAz: n, yalin: true })],
].map(([r, f]) => [new RegExp(` ${r}(?= )`), f])

/** Güç koşulu, kW; söylenmediyse null. yalin: sınır belirtilmeden söylendi ("50 kW"). */
export function guc(c) {
  for (const [r, f] of GUC) {
    const m = r.exec(c.s)
    const n = Number(m?.[1])
    if (!m || n < 3 || n > 1000) continue
    al(c, r)
    return { enAz: null, enCok: null, dahil: true, ...f(n) }
  }
  return null
}

const KM = "(?:km|kilometre)\\w*"
const DK = "(?:dk|dakika)\\w*"
const METRE = "(?:metre\\w*|m(?:yi|den|ye)?)"
const EN_COK = "(?:en fazla |en cok |maksimum )?"
/** "sapma sınırı", "sapma mesafesi". */
const SAPMA_ADI = "(?: (?:sinir|limit|mesafe)\\w*)?"
const sapmaKaliplari = birim => [
  new RegExp(
    ` ${EN_COK}${N} ${birim}(?: (?:dan|den|fazla|uzun|cok|yoldan))*(?: sap\\w*${SAPMA_ADI}| uzat\\w*| uzas\\w*)(?= )`,
  ),
  new RegExp(
    ` ${EN_COK}sapma\\w*${SAPMA_ADI}(?: (?:en|fazla|cok))* ${N} ${birim}(?: (?:gecmesin|olsun|asmasin))?(?= )`,
  ),
]
/** Sayılı koşullar: [alan, kalıp]; ilk uyan geçerlidir. */
const SAYILI = [
  [
    "hiz",
    new RegExp(
      ` (?:en fazla |en cok |saatte |ortalama )?${N} ${KM}(?: (?:s|sa|saat))? (?:hiz\\w*|sabit\\w*)(?: (?:gid\\w*|git|sur\\w*))?(?= )`,
    ),
  ],
  ["hiz", new RegExp(` hizim\\w*(?: (?:en fazla|ortalama))? ${N}(?: ${KM})?(?: (?:s|sa|saat))?(?= )`)],
  [
    "istasyonSarj",
    / (?:istasyon(?:a|lara)?|dura(?:ga|klara))(?: (?:var\w*|gel\w*|ulas\w*))? en az(?: (?:sarj\w*|batarya\w*))? yuzde (\d{1,3})(?: (?:sarj\w*|ile|var\w*|gel\w*|ulas\w*|kalsin|olsun))*(?= )/,
  ],
  [
    "istasyonSarj",
    / (?:istasyon(?:a|lara)?|dura(?:ga|klara)) yuzde (\d{1,3})(?: (?:sarj\w*|ile))* (?:var\w+|gel\w*|ulas\w*)(?= )/,
  ],
  // "çıkış şarj yüzdesi 80", "yola çıkarken yüzde 90", "yüzde 90 ile çıkıyorum"
  [
    "cikisSarj",
    / (?:(?:yola )?cikis\w*|cikar\w*ken|yola cik(?!ti)\w*|baslangic\w*|kalkis\w*)(?: (?:sarj\w*|batarya\w*|yuzdesi\w*|yuzdem\w*|yuzdeyi|seviye\w*|en az))* (?:yuzde )?(\d{1,3})(?: (?:yap\w*|olsun|olarak|olacak|ayarla\w*|ile|sarj\w*))*(?= (?!kw|km|dk|dakika|tl|inci|dakikasi))/,
  ],
  [
    "cikisSarj",
    / (?:yola )?yuzde (\d{1,3})(?: (?:sarj\w*|batarya\w*|ile|dolu\w*))* (?:yola cik(?!ti)\w*|cik(?:iyor|acag|ayim|is)\w*)(?: (?:sarj\w*|yap\w*|olsun))*(?= )/,
  ],
  ["hedefSarj", / yuzde (\d{1,3}) (?:e |a )?(?:kadar|doldur\w*|cikar\w*|sarj et\w*|cikmak)(?= )/],
  [
    "varisSarj",
    / (?:vardigim\w*|varinca|varis\w*)(?: (?:sarj\w*|batarya\w*|en az))* yuzde (\d{1,3})(?: (?:kalsin|olsun|ile|sarj\w*))*(?= )/,
  ],
  [
    "sarj",
    / (?:sarj\w*|batarya\w*|pil\w*|aku\w*)(?: (?:su an|simdi|seviye\w*|durumu\w*|sadece))* (?:yuzde )?(\d{1,3})(?: (?:kaldi\w*|var|oldu|kalmis|dustu))?(?= (?!kw|km|dk|dakika|tl))/,
  ],
  ["sarj", / yuzde (\d{1,3})(?: (?:sarj\w*|batarya\w*|pil\w*))?(?: (?:kaldi\w*|var|oldu|kalmis|dustu|ile))?(?= )/],
  [
    "sapmaDk",
    new RegExp(` (?:en fazla |en cok |maksimum )?${N} ${DK}(?: (?:dan|den|fazla|uzun|cok))*(?: sap\\w*| uza\\w*)(?= )`),
  ],
  ["sapmaDk", new RegExp(` sapma\\w*(?: (?:en|fazla|cok|suresi))* ${N} ${DK}(?: (?:gecmesin|olsun|asmasin))?(?= )`)],
  ...sapmaKaliplari(KM).map(r => ["sapmaKm", r]),
  ...sapmaKaliplari(METRE).map(r => ["sapmaM", r]),
  [
    "menzilKm",
    new RegExp(
      ` (?:menzil\\w*|en fazla|en cok|ancak|sadece)?(?: (?:kalan|yaklasik))? ?${N} ${KM}(?: (?:daha|yol|kadar))*(?: (?:gid\\w*|menzil\\w*|yeter\\w*)(?: kaldi\\w*)?)(?= )`,
    ),
  ],
  ["menzilKm", new RegExp(` menzil\\w*(?: (?:kalan|yaklasik))* ${N}(?: ${KM})?(?: kaldi\\w*)?(?= )`)],
  [
    "yaklasikKm",
    new RegExp(
      ` (?:yaklasik|asagi yukari|asagiyukari|civari) ${N} ${KM}(?: (?:ic\\w*|yakin\\w*|cevre\\w*|mesafe\\w*|civar\\w*|cap\\w*|uzak\\w*))*(?= )`,
    ),
  ],
  [
    "yakinKm",
    new RegExp(
      ` (?:en fazla |en cok |maksimum )?${N} ${KM}(?: (?:ic\\w*|yakin\\w*|cevre\\w*|mesafe\\w*|civar\\w*|cap\\w*|uzak\\w*|den|dan|gecmesin|yaricap\\w*))*(?= )`,
    ),
  ],
  [
    "yakinM",
    / (?:en fazla |en cok |maksimum )?(\d{2,4}) (?:m|metre\w*)(?: (?:ic\w*|yakin\w*|cevre\w*|mesafe\w*|civar\w*|cap\w*|uzak\w*|den|dan|gecmesin|yaricap\w*))*(?= (?!sap|uza))/,
  ],
  ["kwh", / (\d{1,3}(?: virgul \d{1,2})?) kwh\w*(?= )/],
]
const ARALIK = {
  menzilKm: 1500,
  yakinKm: 300,
  yakinM: 9999,
  yaklasikKm: 300,
  sapmaKm: 50,
  sapmaM: 9999,
  sapmaDk: 120,
  kwh: 250,
  hiz: 150,
}

/** Söylenen sayılar: şarj yüzdeleri, menzil, uzaklık, sapma ve enerji; aralık dışındakiler alınmaz. */
export function sayilar(c) {
  const o = {}
  for (const [alan, r] of SAYILI) {
    const n = Number(r.exec(c.s)?.[1].replace(" virgul ", ".") ?? NaN)
    if (o[alan] !== undefined || !(n >= 0 && n <= (ARALIK[alan] ?? 100))) continue
    al(c, r)
    o[alan] = n
  }
  return o
}

const CIKIS =
  / (?:(?:yola )?cikis\w*|yola cikar\w*|baslangic\w*|kalkis\w*)(?: (?:sarj\w*|batarya\w*|yuzde\w*|seviye\w*))+(?: (?:degistir\w*|duzelt\w*|guncelle\w*|gir\w*|yap\w*|ayarla\w*|sor\w*|ne\w*|kac\w*))*(?= )/
/** Şarj yola çıkış için mi söylendi; yüzdesi söylenmediyse sorulur. o: sayilar() sonucu. */
export function cikisMi(c, o) {
  const soz = al(c, CIKIS)
  if (o.cikisSarj === undefined) return Boolean(soz)
  o.sarj = o.cikisSarj
  return true
}

const SAAT =
  / (?:saat )(\d{1,2})(?: dakikasi (\d{2}))?(?: (?:civar\w*|gibi|sular\w*|de|da|te|ta|olsun|olmali|olacak))*(?= )/
const OGLE = / ogle(?:n|yin|de|nde)?(?= )/
/** Bu saatten önce söylenen mola öğleden sonradır: "saat 1'de yemek" → 13.00. */
const SABAH = 6
const MOLADA = / (?:mola\w*|yemek|kahve|dinlen\w*|yiy\w*|namaz)(?= )/
/** Molanın istendiği saat, gece yarısından dakika; mola sözü yoksa saat varış ya da çıkıştır, alınmaz. */
export function molaSaati(c, mola) {
  if (!mola && !MOLADA.test(c.s)) return null
  const m = al(c, SAAT)
  if (!m) return al(c, OGLE) ? 12 * 60 + 30 : null
  const saat = Number(m[1])
  return (saat < SABAH ? saat + 12 : saat) * 60 + Number(m[2] ?? 0)
}

const soz = x => new RegExp(` ${x}(?:${x.length < 4 ? "" : "[a-z]{0,6}"})(?= )`)
const kimlikler = l => l.map(([x, id]) => [soz(x), id])
const BANKA_R = kimlikler(BANKA_SOZ)
const YER_R = kimlikler(YER_SOZ)

/** Sözlükteki bütün kimlikler, bir kez. */
function kimlikAl(c, l) {
  const o = new Set()
  for (const [r, id] of l) if (hepsi(c, r)) o.add(id)
  return [...o]
}
export function bankalar(c) {
  return kimlikAl(c, BANKA_R)
}

const YEMEK = new Set(["restoran", "kafe"])
const GENEL = new Set([...YEMEK, "market", "avm", "akaryakit", "mescit"])
const HER =
  / (?:her durak\w*|durakta|duraklarda|durdugum\w*(?: yer\w*)?|sarj durag\w*|duraginda|sarj ederken|sarj olurken|muhakkak|mutlaka)(?= )/
/** "Sadece kafesi olan": her durakta. */
const SADECE = / (?:sadece|yalniz|yalnizca) (?:yaninda |yakininda )?(\w+) (?:olan\w*|olsun)(?= )/
function herMi(s) {
  const ad = SADECE.exec(s)?.[1]
  return HER.test(s) || (!!ad && YER_R.some(([r]) => r.test(` ${ad} `)))
}
/** Zincirde yenecek şey ayrı bir koşul değildir: "Domino's'ta pizza". */
const YENEN = / (?:pizza|hamburger|burger|tavuk|doner|iskender|dondurma|tatli|simit)\w*(?= )/
/** Yakındaki yerler: her durakta ya da bir kez istenen. */
export function cevre(c) {
  const her = herMi(c.s)
  const bulunan = kimlikAl(c, YER_R)
  // "Köfteci Yusuf'ta yemek", "Starbucks'ta kahve": yer adı söylendiyse genel sözcük ayrı bir koşul değildir
  const zincirli = bulunan.some(x => !GENEL.has(x))
  if (zincirli) hepsi(c, YENEN)
  const l = zincirli ? bulunan.filter(x => !YEMEK.has(x)) : bulunan
  if (l.length) hepsi(c, HER)
  return { cevre: l, birDurakta: her ? [] : l, herDurakta: her ? l : [] }
}
