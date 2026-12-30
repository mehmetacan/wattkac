// Cümledeki il ve ilçe adları (yerler.json) ve ekten anlaşılan görevi: "Ankara'ya" varış, "İzmir'den" başlangıç, "Bolu'da" arama yeri.
import yerler from "../../site/yerler.json" with { type: "json" }
import { AGLAR, anahtar, sade } from "./sozluk.js"

const DIGER_AD = {
  afyon: "Afyonkarahisar",
  antep: "Gaziantep",
  urfa: "Şanlıurfa",
  maras: "Kahramanmaraş",
  izmit: "İzmit, Kocaeli",
}
/** Günlük sözcükle aynı ilçe adları; tek başına yer sayılmaz. */
const BELIRSIZ = new Set(
  "merkez pazar kale of cay bor ulas saray hani araban dogu mazi ortakoy yenisehir bozkir cat tut eskil gole ova hizan sur pinar derik imranli aralik kas ilic kemer guce orta bahce maden susuz konak kiraz adalar evren selim kumlu hamur ula cine mut ermenek olur".split(
    " ",
  ),
)
const IL = new Map(yerler.iller.map(r => [sade(r[0]), String(r[0])]))
const ILCE = new Map()
for (const r of yerler.ilceler) {
  const k = sade(r[0])
  if (IL.has(k) || BELIRSIZ.has(k)) continue
  ILCE.set(k, ILCE.has(k) ? String(r[0]) : `${r[0]}, ${yerler.iller[r[1]][0]}`)
}
for (const [k, ad] of Object.entries(DIGER_AD)) IL.set(k, ad)
IL.set("ev", "Ev")
IL.set("isyeri", "İşyeri")

const EKLER = [
  ["varis", /^(?:y?[ae]|n[ae])$/],
  ["baslangic", /^n?[dt][ae]n$/],
  ["yer", /^n?[dt][ae](?:ki|kiler|kileri)?$/],
  ["yalin", /^(?:|n?[iu]n|y?[iu]|l[iu]|)$/],
]
const gorev = ek => EKLER.find(([, r]) => r.test(ek))?.[0]

/** Sözcük bir il / ilçe adıyla mı başlıyor ve kalanı geçerli bir ek mi; en uzun ad önce. */
function cozum(w) {
  for (let n = w.length; n >= 2; n--) {
    const k = w.slice(0, n)
    const ad = IL.get(k) ?? ILCE.get(k)
    const g = ad && gorev(w.slice(n))
    if (g && (n > 3 || IL.has(k) || g !== "yalin")) return { ad, g, il: IL.has(k) }
  }
  return null
}

/** Sözlükte olmayan ama kesme işaretiyle yazılmış yer ("Kartalkaya'ya"). */
function ozgunYer(w, ozgun) {
  const o = ozgun.get(w)
  // "Trugo'ya": gidilecek yer adı değil, şarj ağı
  if (o && AGLAR.has(anahtar(o.ad))) return null
  const g = o && gorev(o.ek)
  return g === "varis" || g === "baslangic" ? { ad: o.ad, g, il: false } : null
}

/** "Kadıköy İstanbul'a": ilçe ile ili tek yer olur; görev ek alanındır. */
function birlestir(l) {
  const out = []
  for (const y of l) {
    const o = out.at(-1)
    const ayni = o && o.i === y.i - 1 && o.il !== y.il && (o.g === "yalin" || y.g === "yalin")
    if (!ayni) {
      out.push(y)
      continue
    }
    const [ilce, il] = o.il ? [y, o] : [o, y]
    out[out.length - 1] = {
      ...y,
      once: o.once,
      ad: `${ilce.ad.split(",")[0]}, ${il.ad}`,
      g: o.g === "yalin" ? y.g : o.g,
    }
  }
  return out
}

/** Yerin ardındaki sözcük; "Afyon'a da uğra"daki bağlaç atlanır. */
const ardi = (l, i) => (/^d[ae]$/.test(l[i + 1] ?? "") ? l[i + 2] : l[i + 1]) ?? ""

/** Cümledeki yerler (sırayla) ve yerler çıkarılmış cümle. */
export function yerleriAl(s, ozgun) {
  const l = s.split(" ").filter(Boolean)
  const bulunan = l.flatMap((w, i) => {
    const y = cozum(w) ?? ozgunYer(w, ozgun)
    return y ? [{ ...y, i, once: l[i - 1] ?? "", sonra: ardi(l, i) }] : []
  })
  const yerde = new Set(bulunan.map(y => y.i))
  return { yerler: birlestir(bulunan), kalan: ` ${l.filter((_, i) => !yerde.has(i)).join(" ")} ` }
}
