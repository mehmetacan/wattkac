// Tarayıcı depolaması. Gizli pencerede ya da depolama kapalıyken erişim hata verebilir; sayfa o zaman kayıtsız çalışır.

export type Alan = "local" | "session"

const depo = (alan: Alan): Storage | null => {
  try {
    return alan === "local" ? localStorage : sessionStorage
  } catch {
    return null
  }
}

/** Anahtarın metin değeri; yoksa ya da depolama kullanılamıyorsa null. */
export function oku(anahtar: string, alan: Alan = "local"): string | null {
  try {
    return depo(alan)?.getItem(anahtar) ?? null
  } catch {
    return null
  }
}

/** Metin değeri yazar; yazılabildiyse true. */
export function yaz(anahtar: string, deger: string, alan: Alan = "local"): boolean {
  try {
    depo(alan)?.setItem(anahtar, deger)
    return true
  } catch {
    return false
  }
}

/** JSON değeri okur; ayrıştırılamazsa null. */
export function jsonOku(anahtar: string, alan: Alan = "local"): unknown {
  const metin = oku(anahtar, alan)
  if (metin === null) return null
  try {
    return JSON.parse(metin)
  } catch {
    return null
  }
}

/** Değeri JSON olarak yazar. */
export const jsonYaz = (anahtar: string, deger: unknown, alan: Alan = "local") =>
  yaz(anahtar, JSON.stringify(deger), alan)
