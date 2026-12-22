// Profil değişikliğinin yayılması: kaydet, hesaba gönder, bildirim kaydını güncelle, sayfayı yeniden çiz.
import { useSyncExternalStore } from "react"
import type { Motor } from "@/motor/kampanya"
import { pushSync } from "@/lib/bildirim"
import { hesap, hesapGuncelle, hsDegisti, hsGonder, hsIstek, hsUygun } from "./hesapDeposu"
import { normalle, profilAta, profilKaydet } from "./kayit"

let surum = 0
const dinleyen = new Set<() => void>()
const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
/** Profil her değiştiğinde artan sayı; bileşenler bununla yeniden çizilir. */
export const useProfilSurumu = () => useSyncExternalStore(abone, () => surum)

/** Profil değişti: kaydedilir, bildirim kaydı güncellenir; hesaptan gelmediyse (uzak değilse) hesaba da gönderilir. */
export function profilDegisti(K: Motor, uzak = false) {
  if (!uzak) {
    hsDegisti()
    hsGonder(K.profil)
  }
  profilKaydet(K.profil)
  void pushSync(K)
  surum++
  for (const f of dinleyen) f()
}

const uzaktanAl = (K: Motor, p: unknown) => {
  profilAta(K, normalle(K, p))
  profilDegisti(K, true)
}

/** Açılışta: oturum varsa hesaptaki profil yeniyse alınır, bu cihazdaki yeniyse gönderilir. */
export async function hesapEsitle(K: Motor) {
  if (!hesap().jeton) return
  try {
    const j = await hsIstek("")
    const p = hsUygun(j)
    if (p) uzaktanAl(K, p)
    else if (hesap().t > (j.guncel || 0)) hsGonder(K.profil)
  } catch {
    /* Bağlantı yoksa bu cihazdaki profil kullanılır. */
  }
}

export type GirisBilgisi = { kimlik: string } | { eposta: string; kod: string }

/** Google kimliğiyle ya da e-posta koduyla giriş yapar; kullanıcıya gösterilecek iletiyi döndürür, olmazsa hata fırlatır. */
export async function girisYap(K: Motor, bilgi: GirisBilgisi) {
  hesapGuncelle({ durum: "Giriş yapılıyor…" })
  try {
    const j = await hsIstek("/giris", bilgi)
    hesapGuncelle({ jeton: j.jeton, ad: j.ad || "", foto: j.foto || "" })
    if (j.profil && j.guncel) {
      hesapGuncelle({ t: 0 })
      const p = hsUygun(j)
      if (p) uzaktanAl(K, p)
      hesapGuncelle({ durum: "Seçimlerin hesabından yüklendi." })
      return "Hesabındaki seçimler bu cihaza yüklendi."
    }
    hesapGuncelle({ eposta: j.eposta || "", izin: !!j.izin, ...(hesap().t ? {} : { t: Date.now() }) })
    hsGonder(K.profil)
    return "Giriş yapıldı; seçimlerin hesabına kaydediliyor."
  } catch (e) {
    hesapGuncelle({ durum: "" })
    throw e
  }
}
