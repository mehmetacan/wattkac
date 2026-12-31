// Profil değişikliğinin yayılması: kaydet, hesaba gönder, bildirim kaydını güncelle, sayfayı yeniden çiz.
import type { Motor } from "@/motor/kampanya"
import { pushSync } from "@/lib/bildirim"
import { profilDuyur } from "@/lib/profilSurumu"
import { hesap, hesapGuncelle, hsDegisti, hsGonder, hsIstek, hsUygun } from "./hesapDeposu"
import { normalle, profilAta, profilKaydet } from "./kayit"

/** Profil değişti: kaydedilir, bildirim kaydı güncellenir; hesaptan gelmediyse (uzak değilse) hesaba da gönderilir. */
export function profilDegisti(K: Motor, uzak = false) {
  if (!uzak) {
    hsDegisti()
    hsGonder(K.profil)
  }
  profilKaydet(K.profil)
  void pushSync(K)
  profilDuyur()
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

/** Google kimliğiyle ya da e-posta koduyla giriş yapar; olmazsa hata fırlatır. */
export async function girisYap(K: Motor, bilgi: GirisBilgisi) {
  const j = await hsIstek("/giris", bilgi)
  const kayitli = j.profil && j.guncel
  hesapGuncelle({ jeton: j.jeton, ad: j.ad || "", foto: j.foto || "", t: kayitli ? 0 : hesap().t || Date.now() })
  const p = hsUygun(j)
  if (p) uzaktanAl(K, p)
  else hsGonder(K.profil)
}
