// Yapay zekânın yazdığı yer adı gerçekten söylendi mi: ek ve küçük yazım hatası kabul edilir ("isbartaya" → Isparta),
// başka bir yer kabul edilmez ("Burdur'a" → Bursa).

/** Başka bir yerin adına çok benzeyen sözcükler: yalnızca kendisi olarak kabul edilir. */
const KARISAN = ["antakya", "antalya", "izmit", "izmir", "marmara", "marmaris", "burda", "burada"]
const ON_EK = 5

/** İki sözcük arasındaki harf farkı (Levenshtein). */
function fark(a, b) {
  let onceki = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const satir = [i]
    for (let j = 1; j <= b.length; j++)
      satir.push(Math.min(onceki[j] + 1, satir[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    onceki = satir
  }
  return onceki[b.length]
}

function sozBenzer(soz, ad) {
  const baska = KARISAN.find(k => soz.startsWith(k))
  if (baska) return ad.startsWith(baska)
  if (soz.startsWith(ad.slice(0, ON_EK))) return true
  // Kısa adda tek harf başka sözcük yapar ("var" ↔ Van): yazım hatası yalnızca uzun adda kabul edilir
  if (ad.length < ON_EK || soz.slice(0, 2) !== ad.slice(0, 2)) return false
  return fark(soz.slice(0, ad.length), ad) <= (ad.length > 7 ? 2 : 1)
}

/** Sadeleştirilmiş cümlede (s) yerin (ad) ilk sözcüğü geçiyor mu. */
export function yerBenzer(s, ad) {
  const ilk = ad.split(/[^a-z0-9]+/).find(Boolean) ?? ""
  return ilk.length > 0 && s.split(" ").some(w => w && sozBenzer(w, ilk))
}
