// Yolculukta uğranacak yerler: "Afyon üzerinden", "Bolu'ya uğrayarak", "önce Burdur, sonra Afyon", "Afyon'da yemek molası".
// Sıra cümledeki sıradır; varış ve başlangıç bunlardan değildir.

/** Yerin ardından gelince onu ara durak yapan sözler ("ara durak ekle", "durak olarak ekle"). */
const ARDINDAN = /^(?:uzerinden|ugra\w*|gecerek|gecip|gecelim|gecmek|ara|durak|durag\w*)$/
const SIRALI = /^(?:once|sonra)$/
const MOLA =
  / (?:mola\w*|yemek|yiy\w*|kahve|icel\w*|icmek|dinlen\w*|dur(?:alim|mak|ayim|acagim|acagiz|aklayalim)|sarj (?:ol\w*|et\w*)|namaz)(?= )/
const LISTE = / (?:istasyonlar\w*|goster\w*|listele\w*)(?= )/
const ARTIK =
  / (?:uzerinden|ugra\w*|gecerek|gecip|gecelim|gecmek|(?:ara )?dura[kg]\w*(?: olarak)?(?: ekle\w*)?|once|sonra)(?= )/g
const MOLA_ARTIK =
  / (?:mola\w*(?: ver\w*| yap\w*)?|dinlen\w*|dur(?:alim|mak|ayim|acagim|acagiz|aklayalim)|ic(?:elim|eyim|ecegim))(?= )/g

/** Gidilen yön ekiyle söylenen yer durak değil varıştır ("Ankara'ya durak ekle"); "uğra" ayrıdır. */
const ardindanAra = y => ARDINDAN.test(y.sonra) && (y.g !== "varis" || y.sonra.startsWith("ugra"))
/** "önce X, sonra Y, Z'ye": sıralananların sonuncusu varıştır. */
const siradaAra = (y, i, l) => SIRALI.test(y.once) && l.slice(i + 1).some(z => z.g !== "baslangic")

function araIsaretle(l) {
  const ara = l.map((y, i) => ardindanAra(y) || siradaAra(y, i, l))
  // "Burdur ve Afyon üzerinden"
  for (let i = l.length - 2; i >= 0; i--) ara[i] ||= ara[i + 1] && l[i].g === "yalin" && l[i].sonra === "ve"
  return ara
}

/** {ara: uğranacak yerler, mola: durup şarj edilecek yer, diger: öbür yerler, s: sözleri ayrılmış cümle}. */
export function araYerler(yerler, s) {
  const isaret = araIsaretle(yerler)
  const yolcu = yerler.some((y, i) => !isaret[i] && y.g === "varis")
  const molada = yolcu && MOLA.test(s) && !LISTE.test(s)
  const mola = molada ? yerler.find((y, i) => !isaret[i] && y.g === "yer") : undefined
  const ara = yerler.filter((y, i) => isaret[i] || y === mola)
  if (!ara.length) return { ara: [], mola: null, diger: yerler, s }
  const kalan = s.replace(ARTIK, "")
  return {
    ara: ara.map(y => y.ad),
    mola: mola?.ad ?? null,
    diger: yerler.filter(y => !ara.includes(y)),
    s: mola ? kalan.replace(MOLA_ARTIK, "") : kalan,
  }
}
