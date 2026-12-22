// Metin yardımcıları: Türkçe sadeleştirme, sıralama, HTML ve düzenli ifade kaçışı.

const ASCII: Record<string, string> = { ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c" }
const TR_HARF = /[ışğüöç]/g

/** Küçük harfe çevirir ve Türkçe harfleri ASCII karşılığına indirir: aramada ve eşleştirmede kullanılır. */
export const fold = (s: unknown) =>
  String(s)
    .toLocaleLowerCase("tr")
    .replace(TR_HARF, h => ASCII[h] ?? h)

const ANAHTAR = new Map<string, string>()
/**
 * Ad karşılaştırma anahtarı: sadeleştirilmiş, yalnızca harf ve rakam. Aynı ağ adları binlerce istasyon için
 * yeniden karşılaştırıldığından sonuç saklanır (farklı ad sayısı birkaç yüzdür).
 */
export function tarKey(n: string) {
  let k = ANAHTAR.get(n)
  if (k === undefined) {
    k = fold(n || "").replace(/[^a-z0-9]/g, "")
    ANAHTAR.set(n, k)
  }
  return k
}

/** Düzenli ifadede özel anlamı olan karakterleri kaçırır. */
export const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Türkçe alfabetik karşılaştırma. */
export const trSira = (a: string, b: string) => a.localeCompare(b, "tr")

const HTML_KACIS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}
/** HTML metni ve öznitelik değeri için kaçış. */
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => HTML_KACIS[c] ?? c)

/** Tümü küçük harfle yazılmış adın ilk harfini büyütür (veride "otojet" gibi yazımlar var); diğerlerine dokunmaz. */
export const pretty = (n: string) =>
  n && n === n.toLocaleLowerCase("tr") ? n.charAt(0).toLocaleUpperCase("tr") + n.slice(1) : n

/** Yalnızca http(s) bağlantısına ve sitenin kendi yoluna ("/…") izin verir; diğerleri "#". */
export const safeUrl = (u?: string) => (u && /^(https?:\/\/|\/(?![/\\]))/i.test(u) ? u : "#")

/** Boş olmayan sınıf adlarını boşlukla birleştirir. */
export const siniflar = (...l: (string | false | null | undefined)[]) => l.filter(Boolean).join(" ")
