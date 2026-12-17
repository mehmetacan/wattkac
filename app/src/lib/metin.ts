// Metin yardımcıları: Türkçe sadeleştirme, sıralama, HTML ve düzenli ifade kaçışı.

/** Küçük harfe çevirir ve Türkçe harfleri ASCII karşılığına indirir: aramada ve eşleştirmede kullanılır. */
export const fold = (s: unknown) =>
  String(s)
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")

/** Ad karşılaştırma anahtarı: sadeleştirilmiş, yalnızca harf ve rakam. */
export const tarKey = (n: string) => fold(n || "").replace(/[^a-z0-9]/g, "")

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

/** Yalnızca http(s) bağlantısına izin verir; diğerleri "#". */
export const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : "#")

/** Boş olmayan sınıf adlarını boşlukla birleştirir. */
export const siniflar = (...l: (string | false | null | undefined)[]) => l.filter(Boolean).join(" ")
