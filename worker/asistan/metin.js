// Türkçe cümlenin ayrıştırmaya hazırlanması: sadeleştirme, yazıyla söylenen sayılar, ekler ve küçük yazım hataları.
import { sade } from "./sozluk.js"

const SAYI = {
  iki: 2,
  uc: 3,
  dort: 4,
  bes: 5,
  yedi: 7,
  sekiz: 8,
  dokuz: 9,
  on: 10,
  yirmi: 20,
  otuz: 30,
  kirk: 40,
  elli: 50,
  altmis: 60,
  yetmis: 70,
  seksen: 80,
  doksan: 90,
  yuz: 100,
}
const SAYI_EKI = /(?:y?l[ae]|[iu]|a|e|ye|ya|de|da|den|dan|te|ta|ten|tan|nin|un|in)$/

/** Sözcüğün sayı değeri; ekli de olabilir ("yirmide"). "yuzde" sayı değil, yüzde işaretidir. */
function sayiDegeri(w) {
  if (w === "yuzde") return undefined
  return SAYI[w] ?? SAYI[w.replace(SAYI_EKI, "")]
}

/** Toplama ya da çarpma ile büyüyebilir mi: "yuz elli" → 150, "iki yuz" → 200; "bes on" ayrı sayılardır. */
function birlestir(n, v) {
  if (v === 100 && n > 1 && n < 10) return n * 100
  if (n >= 100 && n % 100 === 0 && v < 100) return n + v
  return n >= 10 && n % 10 === 0 && v < 10 ? n + v : null
}

/** "altı" hem 6 hem "aşağısı" demektir: yalnızca sayının parçasıyken 6'dır ("yüzde altı", "yirmi altı"). */
const altiSayi = (once, acik, sonra) =>
  once === "yuzde" || (acik && /^\d*[2-9]0$/.test(once) && !/^(?:olmasin|olan|istem|goster)/.test(sonra ?? ""))
/** "onu", "ona", "ondan" zamirdir; 10 yalnızca yüzde ya da sayı ardından okunur. */
const zamir = (w, once) => /^on./.test(w) && once !== "yuzde"

const deger = (w, once, acik, sonra) => {
  if (w === "alti") return altiSayi(once, acik, sonra) ? 6 : undefined
  return zamir(w, once) ? undefined : sayiDegeri(w)
}

/** Yazıyla söylenen sayılar rakama çevrilir. */
function rakamla(l) {
  const out = []
  let acik = false
  l.forEach((w, i) => {
    const v = deger(w, out.at(-1), acik, l[i + 1])
    // "yüz elli iki yüz elli": ikinci "yüz"den önceki rakam yeni sayıyı başlatır
    const yeni = v > 1 && v < 10 && sayiDegeri(l[i + 1] ?? "") === 100
    const b = acik && v !== undefined && !yeni ? birlestir(Number(out.at(-1)), v) : null
    if (b === null) out.push(String(v ?? w))
    else out[out.length - 1] = String(b)
    acik = v !== undefined
  })
  return out
}

/** Fold sonrası karışan sözcükler önceden ayrılır: "aç" (AC değil), "işe" ("ise" değil), "on dijital" (10 değil). */
const ONCE = [
  [/(^|[\s,.])aç(?=$|[\s,.!?])/gi, "$1detayac"],
  [/(^|[\s,.])(?:[iİ]şe|[iİ]şime|[iİ]ş ?yerim?e|[iİ]ş ?yerine)(?=$|[\s,.!?])/gi, "$1isyeri'ye"],
  [/(^|[\s,.])(?:[iİ]şten|[iİ]ş ?yerim?den)(?=$|[\s,.!?])/gi, "$1isyeri'nden"],
  [/(^|[\s,.])(?:eve|evime)(?=$|[\s,.!?])/gi, "$1ev'e"],
  [/(^|[\s,.])evimden(?=$|[\s,.!?])/gi, "$1ev'den"],
  [/on dijital/gi, "ondijital"],
  [/sharz\.net/gi, "sharz"],
  [/%\s*(\d)/g, " yuzde $1"],
  [/(\d)\s*%/g, "yuzde $1"],
  // 1 km'den kısa uzaklık metre olur: "0,25 km" ile "250 metre" aynı komuttur
  [/(^|[^\d.,])0[.,](\d{1,3})\s*(?:kilometre|km)/gi, (_, on, k) => `${on}${Number(k.padEnd(3, "0"))} metre`],
  [/yarım\s*(?:kilometre|km)/gi, "500 metre"],
  [/(\d)[.,](\d{3})(?!\d)/g, "$1$2"],
  // Küsurat yalnızca kWh'de korunur; "buçuk" da yarımdır
  [/(\d)[.,](\d{1,2})\d*(?=\s*(?:kwh|km|kilometre))/gi, "$1 virgul $2 "],
  [/ buçuk(?=\s*(?:kwh|km|kilometre))/gi, " virgul 5"],
  // Saat: "13.00 civarı", "saat 13:30'da"
  [/(^|\s)(?:saat\s+)?([01]?\d|2[0-3])[.:]([0-5]\d)(?=\s*(?:['’`]|civar|gibi|sular))/gi, "$1saat $2 dakikasi $3 "],
  [/(^|\s)saat\s+([01]?\d|2[0-3])[.:]([0-5]\d)(?!\d)/gi, "$1saat $2 dakikasi $3 "],
  [/(\d)[.,]\d+/g, "$1"],
  [/(\d\s*(?:kw)?)\s*[-–—]\s*(?=\d+\s*(?:kw|kilo))/gi, "$1 ile "],
  [/dc\s*(?:\+|plus|artı)/gi, " hpc "],
  [/(\d|kw)\s*\+/gi, "$1 ve uzeri "],
  [/(\d)\.(?=\s)/g, "$1inci"],
]
/** Rakama bitişik birim ayrılır: "150kw", "20ye". */
const BITISIK = [
  [/(\d+)(?:[iu]?nc[iu])[a-z]*/g, "$1 inci "],
  [/(\d+)(kwh|kw|km|dk|tl|inci|dakika|metre|m\b|lik|luk|li|lu)/g, "$1 $2 "],
  [/(\d+)(?:y?l[ae]|nin|nun|in|un|ye|ya|e|a|de|da|den|dan|te|ta|ten|tan|i|u|yi|yu|si)(?= |$)/g, "$1"],
]

/** Kesme işaretiyle ayrılmış özgün sözcükler: sade biçimi → yazıldığı gibi (sözlükte olmayan yer adları için). */
const ozgunler = metin =>
  new Map(
    [...metin.matchAll(/([a-zçğıİöşüâîû]{3,})['’`]([a-zçğıİöşüâîû]{1,4})/gi)].map(m => [
      sade(m[1] + m[2]),
      { ad: m[1], ek: sade(m[2]) },
    ]),
  )

/** Cümlenin boşlukla ayrılmış, başı ve sonu boşluklu sade hâli. */
export function hazirla(metin) {
  let s = String(metin).normalize("NFC")
  for (const [r, y] of ONCE) s = s.replace(r, y)
  const ozgun = ozgunler(s)
  s = sade(s)
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
  for (const [r, y] of BITISIK) s = s.replace(r, y)
  return { s: ` ${rakamla(s.split(" ").filter(Boolean)).join(" ")} `, ozgun }
}

const EK =
  /(?:(?:lar|ler)(?:i|in|inin|ini|inda|inde|a|e|da|de|dan|den)?|[iu]?n[iu]n|[iu]n|[ys]?[iu](?:n[iu]|nda|nde|na|ne)?|y?[ae]|[dt][ae](?:n|ki|kiler|kileri|kini)?|y?l[ae]|l[iu]|s[iu]z)$/
/** Sözcüğün kendisi ve ekleri atılmış olası kökleri (en az 3 harf). */
export function kokler(w) {
  const l = [w]
  for (let i = 0; i < l.length && l.length < 5; i++) {
    const k = l[i].replace(EK, "")
    if (k !== l[i] && k.length >= 3) l.push(k)
  }
  return l
}

/** Tek harf hatası mı: ekleme, silme, değiştirme ya da yan yana iki harfin yer değişmesi. */
export function birHata(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return a === b
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const x = a.slice(i)
  const y = b.slice(i)
  if (x.slice(1) === y || y.slice(1) === x || x.slice(1) === y.slice(1)) return true
  return x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)
}
