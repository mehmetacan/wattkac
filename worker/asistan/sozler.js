// Asistanın sabit sözleri: eksik bilgi soruları ve yardım. Burada durur ki sitenin indirdiği paket büyümesin.
const YARDIM =
  "Şunları söyleyebilirsin: “Yakınımdaki DC istasyonlar”, “Trugo olmasın”, “180 kW ve üzeri”, “En ucuzu hangisi?”, “Garanti kampanyası olanlar”, “Ankara'ya rota planla, şarjım %60”, “İkinciyi rotama ekle”, “40 kWh kaç TL?”, “Şarjım bitiyor”."
const NEREYE = "Nereye gideceğini anlayamadım. Gideceğin yeri de ekle, ör. “Ankara'ya gidiyorum”."
const MIKTAR = "Ne kadar şarj edeceğini söyle, ör. “40 kWh kaç TL” ya da “yüzde 20'den 80'e kaç TL”."
const SARJ = "Şarjının yüzde kaç olduğunu söyle, ör. “şarjım yüzde 40, kaç km giderim”."

const YETER = "Şarjın yüzde kaç? Söyle ya da yaz, ör. “yüzde 30”."

const CIKIS = "Yola çıkarken şarjın yüzde kaç olacak?"
/** Çıkış şarjı sorusunun dokunulabilir yanıtları; "Bilmiyorum": kayıtlı tercihle planlanır. */
const CIKIS_SECENEK = ["%100", "%80", "%60", "%40", "%20", "Bilmiyorum"]
const BILMEZ = /[.,]? *(?:bilmiyorum|bilmem|fark ?etmez|emin değilim|sen seç|önemli değil)[.!]?$/i
/** Şarjını söylemek istemeyen yanıt cümleden ayrılır. */
export const bilmez = metin => ({ metin: metin.replace(BILMEZ, "") || metin, sorma: BILMEZ.test(metin) })

const bos = (...l) => l.every(v => v === null)
const ANLASMA =
  "“Anlaşmalı” derken profilindeki şarj ağlarını mı, bankanın kampanyasını mı kastediyorsun? “Ağlarım” ya da “bankam” de."
/** Rota planı çıkış şarjına göre kurulur: söylenmediyse tahmin edilmez, sorulur. */
const cikisSor = (k, sorma) => !sorma && rotaMi(k) && !bos(k.varis) && bos(k.sarj, k.menzilKm) && CIKIS
/** Komutu çalıştırmak için eksik olan bilginin sorusu; eksik yoksa undefined. Yanıt, önceki cümleye eklenip yeniden sorulur. */
const SORU = {
  PLAN_ROUTE: (k, { plan, sorma }) => (bos(k.varis) && !plan && NEREYE) || cikisSor(k, sorma),
  SEARCH_ALONG_ROUTE: (k, { yol, sorma }) => (bos(k.varis) && !yol && NEREYE) || cikisSor(k, sorma),
  ADD_STOP: (k, { yol }) => k.ara.length > 0 && !yol && NEREYE,
  SEARCH_NEARBY: k => k.yeter && bos(k.sarj, k.menzilKm) && YETER,
  CALCULATE_COST: k => bos(k.kwh, k.sarj) && MIKTAR,
  CALCULATE_RANGE: k => bos(k.sarj, k.menzilKm) && SARJ,
}

/** Sorunun kullanıcıya gösterilecek açıklaması; hata kodu eski istemciler için ayrıca döner. */
export const ILETI = {
  // Güncel sayfa giriş ekranını açar; bunu yalnızca eski sürümü açık kalan sayfa gösterir
  giris: "Asistan artık üyelere açık. WattKaç'ı kapatıp yeniden aç, sonra giriş yap.",
  sinir: "Çok sık sordun. Bir dakika sonra tekrar dene.",
  gunluk: "Asistan bugünlük sınırına ulaştı. Kısa komutları, aramayı ve Rota planla'yı kullanabilirsin.",
  kapali: "Asistan şu an kapalı.",
  hizmet: "Bunu şu an anlayamadım. Daha kısa söyle ya da birazdan tekrar dene.",
  anlasilmadi: "Bunu anlayamadım. Başka sözcüklerle söyle ya da örneklerden birine dokun.",
}

/** Rota planının bilmediği koşullar: hesaba katılmadığı kullanıcıya yazılır. */
const PLANA_GIRMEZ = [
  ["dakikayla sapma sınırı", k => k.sapmaDk],
  ["müsaitlik", k => k.musait],
  ["kampanya", k => k.kampanya || k.banka.length],
  ["ağ tercihi", k => k.agTercih.length],
]
/** Yol üstü durak seçmez; öbür yolculuklar rota planıdır (app: taslakKur ile aynı kural). */
const rotaMi = k => k.niyet === "PLAN_ROUTE" || (k.niyet === "SEARCH_ALONG_ROUTE" && k.varis && k.birDurakta.length > 0)
const plandaYok = (k, plan) => (plan || rotaMi(k) ? PLANA_GIRMEZ.filter(([, f]) => f(k)).map(([ad]) => ad) : [])

/** Sitenin hesapladığı en büyük sapma, km. */
const SAPMA_EN_COK = 10
const yolculukMu = k => k.niyet === "PLAN_ROUTE" || k.niyet === "SEARCH_ALONG_ROUTE"
/** Sapma yalnızca yol varken ölçülür. */
function sapmaSiniri(k, yol) {
  if (!k.sapmaKm) return []
  if (!yol && !yolculukMu(k)) return ["sapma sınırı (önce gideceğin yeri söyle)"]
  return k.sapmaKm > SAPMA_EN_COK ? [`${SAPMA_EN_COK} km'den uzun sapma`] : []
}
/** Sitenin uygulayamadığı koşullar komuta yazılır. yol: haritada yol üstü açık, plan: rota planı açık. */
export const planSiniri = (k, { yol, plan }) => ({
  ...k,
  sapmaKm: k.sapmaKm && Math.min(k.sapmaKm, SAPMA_EN_COK),
  yapilamayan: [...k.yapilamayan, ...plandaYok(k, plan), ...sapmaSiniri(k, yol)],
})

function soruBul(k, acik) {
  if (k.eksik.includes("anlasma")) return ANLASMA
  return (k.eksik.includes("cikis") && CIKIS) || SORU[k.niyet]?.(k, acik) || undefined
}
/** Komuta eşlik eden söz: soru (varsa dokunulabilir yanıtlarıyla) ya da doğrudan gösterilecek yazı. */
export function sozler(k, acik) {
  const soru = soruBul(k, acik)
  return {
    soru,
    secenek: soru === CIKIS ? CIKIS_SECENEK : undefined,
    yazi: k.niyet === "HELP" ? YARDIM : undefined,
  }
}
