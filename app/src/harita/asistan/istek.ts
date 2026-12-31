// Asistanın sunucu ucu (/api/asistan): cümle üyenin oturumuyla gider, alanlara ayrılmış istek gelir. Konum ve profil gönderilmez.
import { ASISTAN_UC as UC } from "@/lib/asistanAc"
import { hesap, hsBitir } from "@/profil/hesapDeposu"

/** Cümleden anlaşılanlar (worker/asistan/sema.js → komutTemizle); null ya da boş: söylenmedi. */
export type Komut = {
  niyet: string
  baslangic: string | null
  varis: string | null
  /** Çevresinde istasyon aranan yer. */
  yer: string | null
  /** Yolda sırayla uğranacak yerler; molaYeri: bunlardan şarj ve mola için durulacak olan. */
  ara: string[]
  molaYeri: string | null
  /** Molanın istendiği saat, gece yarısından dakika. */
  molaSaat: number | null
  /** Şu anki, doldurulacak ve varışta istenen şarj, %. */
  sarj: number | null
  /** Söylenen şarj yola çıkış şarjı mı. */
  cikis: boolean
  hedefSarj: number | null
  varisSarj: number | null
  /** İstasyona varırken en az şarj, % ve otoyol hızı, km/s. */
  istasyonSarj: number | null
  hiz: number | null
  /** Şarj etmeden gidebileceğini söylediği yol. */
  menzilKm: number | null
  /** Yalnızca söylenen şarjla varılabilecek istasyonlar. */
  yeter: boolean
  kwh: number | null
  akim: string[] | null
  guc: { enAz: number | null; enCok: number | null; dahil: boolean } | null
  /** Yalnızca istenen, istenmeyen ve olursa iyi olan ağlar; agEkle: seçililere eklenir. */
  ag: string[]
  agHaric: string[]
  agTercih: string[]
  agEkle: boolean
  /** Uygulamasıyla şarj başlatılacak ağlar. */
  uygulama: string[]
  /** Yalnızca profilde seçilen ağlar ve uygulamalar. */
  profil: boolean
  musait: boolean
  yakinKm: number | null
  sapmaKm: number | null
  sapmaDk: number | null
  cevre: string[]
  birDurakta: string[]
  herDurakta: string[]
  banka: string[]
  kampanya: boolean
  sira: "yakin" | "ucuz" | "pahali" | "guc" | "kamp" | null
  tercih: "ucuz" | "hizli" | null
  /** "ikinciyi" → 2; açık planda 0: öbür güzergâh. */
  siraNo: number | null
  /** Son yanıttaki seçeneklerden biri (siraNo; 0: ekranda açık olmayan). */
  secenek?: boolean
  /** git: Google Haritalar açılsın; tek: liste değil, en uygun tek istasyon. */
  git: boolean
  tek: boolean
  /** Açık plana dair soru (PLAN_INFO) ve istasyonun planın kendi duraklarında aranması (LIST_ON_ROUTE). */
  bilgi?: "sonraki" | "varis" | "maliyet" | "durak" | "ozet"
  durakta?: boolean
  /** Karşılanamayan istekler, kişinin sözcükleriyle. */
  yapilamayan: string[]
}

const SURE_MS = 15_000
export const ULASILAMADI = "Asistana ulaşılamadı. Bağlantını kontrol edip tekrar dene."

/** ileti: gösterilecek ileti; soru: eksik bilgi sorusu (yanıtı aynı cümleye eklenir), secenek: dokunulabilir yanıtları; yazi: hazır yanıt; sayfa: açılacak bölüm; olcut: neye göre arandığı. */
type Cozum = {
  komut?: Komut
  ileti?: string
  soru?: string
  secenek?: string[]
  yazi?: string
  sayfa?: string
  olcut?: string
}

/** Cümlenin komutu ya da neden çalıştırılamayacağı. once: konuşmanın önceki sözleri; acik: ekranda yol üstü ya da rota planı açık ("sadece hızlılar" ona uygulanır). */
export const asistanSor = (metin: string, acik: { yol: boolean; plan: boolean; once: string[] }): Promise<Cozum> =>
  fetch(UC, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + hesap().jeton },
    body: JSON.stringify({ metin, s: 3, ...acik }),
    signal: AbortSignal.timeout(SURE_MS),
  })
    .then(r => {
      // Oturum düşmüş: pencerede giriş ekranı açılır, cümle kutuda kalır
      if (r.status === 401) hsBitir()
      return r.json()
    })
    .catch(() => ({}))

/** Yanıt gelene dek plan yenilendi (gerçek sapmalar geldi, durak değişti). */
export const PLAN_DEGISTI = "Bu sırada planın güncellendi. Bir daha gönder, yeni plana göre bakayım."

/** Planın yolundaki istasyon; sec: planda olanın durağını açar, olmayanı durak olarak ekler. */
export type YoldakiSatir = {
  id: string
  baslik: string
  bilgi: string
  ek: string
  /** Plana etkisi: "yol 4 km uzuyor, 12 dk geç varıyorsun". */
  fark?: string
  dugme: string
  /** Düğmenin tam adı; yoksa "durak olarak ekle". */
  is?: string
  planda: boolean
  sec: () => void
}
