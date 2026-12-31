// Cümlenin anlaşılıp açık ekranda (harita ya da rota planı) çalıştırılması.
import type { PlanHali } from "@/lib/planHali"
import { git } from "@/uygulama/yol"
import { M } from "../cekirdek/depo"
import { calistir, type Sonuc } from "./calistir"
import { PLAN_DEGISTI, ULASILAMADI, asistanSor, type Komut } from "./istek"
import { haritaya, planKomut, planaGore } from "./planKomut"
import { sonYolda } from "./sohbet"
import type { Taslak } from "./taslak"
import { devirVar, devral } from "./yolUstu"

const YOKLAMA_MS = 200
const HARITA_BEKLE_MS = 15_000
/** Harita yeni açıldıysa istasyonlar yüklenene dek beklenir (en çok 15 sn; pencere kapanırsa durur). */
async function haritaHazir(gecerli: () => boolean, sinir = Date.now() + HARITA_BEKLE_MS): Promise<boolean> {
  if (M.yuklendi) return true
  if (!gecerli() || Date.now() >= sinir) return false
  await new Promise(ok => setTimeout(ok, YOKLAMA_MS))
  return haritaHazir(gecerli, sinir)
}

/** Açık planda, plan ekranının işi değilse haritada çalıştırılır; plan kapanacağı için önce sorulur. */
async function yap(k: Komut, olcut: string | undefined, { metin, gecerli, plan }: Soz) {
  if (plan) return (await planKomut(k, plan, gecerli, olcut)) ?? haritaya(k, plan, metin)
  if (!(await haritaHazir(gecerli))) return ULASILAMADI
  return calistir(k, olcut, gecerli)
}

export type Soz = { metin: string; once: string[]; gecerli: () => boolean; plan?: PlanHali; anlasildi: () => void }
/** Planın haritaya taşıdığı yolculuk, cümle sorulmadan önce kurulur. */
const hazirlan = async (gecerli: () => boolean, plan?: PlanHali) => {
  if (!plan && devirVar() && (await haritaHazir(gecerli))) await devral()
}
/** Son yolculuk: plan kapandıktan sonra söylenen çıkış şarjı ona uygulanır. */
let son: Komut | undefined
type Cevap = Awaited<ReturnType<typeof asistanSor>>
const sonaUygula = (c: Cevap): Cevap => {
  const k = c.komut
  return son && k?.cikis && !k.varis && k.sarj !== null ? { komut: { ...son, sarj: k.sarj, git: k.git } } : c
}
async function anla({ metin, once, plan }: Soz): Promise<Cevap> {
  if (!plan) return sonaUygula(await asistanSor(metin, { yol: !!M.yol, plan: false, once }))
  const c = await asistanSor(metin, { yol: false, plan: true, once })
  const komut = c.komut && planaGore(c.komut, plan)
  // Açık yolculuğa eklenen istekte çıkış şarjı yeniden sorulmaz
  return komut === c.komut ? c : { ...c, komut, soru: undefined }
}
/** Son yanıtta plana eklenebilecek seçeneklerden sözü edileni; plan değiştiyse seçenekler geçersizdir. */
function planSecenek({ siraNo }: Komut, plan: PlanHali): Sonuc | string {
  const l = sonYolda(plan)
  const y = siraNo ? l[siraNo - 1] : (l[1] ?? l[0])
  if (!y) return "Şu an ekranda böyle bir seçenek yok."
  y.sec()
  return { yazi: "", kapat: true }
}
async function calisan(komut: Komut, olcut: string | undefined, s: Soz) {
  if (!s.gecerli()) return PLAN_DEGISTI
  s.anlasildi()
  if (komut.varis) son = komut
  if (komut.secenek && s.plan) return planSecenek(komut, s.plan)
  return yap(komut, olcut, s).catch(() => ULASILAMADI)
}
/** Yanıt ekranda gösterildiyse konuşmaya yazılacak söz: haritadaki ya da plandaki iletinin kendisi. */
const YAPILDI = "Tamam, ekranda gösterdim."
type Yapilan = Sonuc | Taslak | string
function ekrandaki(r: Yapilan, yazi?: string): Yapilan {
  return typeof r === "string" || "tur" in r || !r.kapat ? r : { ...r, yazi: yazi || YAPILDI }
}
async function calisanVeYazisi(komut: Komut, olcut: string | undefined, s: Soz) {
  const onceki = M.msg
  let plandaki = ""
  const plan = s.plan && {
    ...s.plan,
    not: (t: string) => {
      plandaki = t
      s.plan?.not(t)
    },
  }
  const r = await calisan(komut, olcut, { ...s, plan })
  return ekrandaki(r, plandaki || (M.msg === onceki ? "" : M.msg?.t))
}
/** Cümle anlaşılır ve çalıştırılır; bilgi eksikse yalnızca sorusu döner. */
export async function cevapla(s: Soz) {
  const { gecerli, plan } = s
  await hazirlan(gecerli, plan)
  const { komut, ileti, soru, secenek, yazi, sayfa, olcut } = await anla(s)
  if (sayfa && gecerli()) {
    // Pencere kapandıktan sonra; yalnızca sitenin bölümleri açılır
    setTimeout(() => git(sayfa))
    return { r: { yazi: "Tamam, sayfayı açtım.", kapat: true } }
  }
  if (yazi) return { r: { yazi } }
  if (!komut || soru) return { r: soru ?? ileti ?? ULASILAMADI, soru, secenek }
  return { r: await calisanVeYazisi(komut, olcut, s) }
}
