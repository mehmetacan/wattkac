// Asistan penceresi: cümle yazılır ya da söylenir ve yapılır; sonuç haritada, rota planında ya da Google Haritalar'da açılır.
import { useEffect, useEffectEvent, useId, useRef, useState } from "react"
import { U } from "@/components/simge"
import { AltPencere } from "@/components/yerli"
import { ASISTAN_AD, asistanCumlesi, fazIsi } from "@/lib/asistanAc"
import { an } from "@/lib/olay"
import type { PlanHali } from "@/lib/planHali"
import { git } from "@/uygulama/yol"
import { M } from "../cekirdek/depo"
import { calistir, type Sonuc } from "./calistir"
import { PLAN_DEGISTI, ULASILAMADI, asistanSor, type Komut } from "./istek"
import "./asistan.css"
import { useDinle } from "./useDinle"
import { Asama } from "./Asama"
import { Onay } from "./Onay"
import { haritaya, planKomut, planaGore } from "./planKomut"
import { Karsilama } from "./Faz"
import { FazYuz } from "./FazYuz"
import { Yanit } from "./Yanit"
import type { Taslak } from "./taslak"
import { devirVar, devral } from "./yolUstu"

const EN_COK = 400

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

type Soz = { metin: string; gecerli: () => boolean; plan?: PlanHali; anlasildi: () => void }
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
async function anla(metin: string, plan?: PlanHali): Promise<Cevap> {
  if (!plan) return sonaUygula(await asistanSor(metin, { yol: !!M.yol, plan: false }))
  const c = await asistanSor(metin, { yol: false, plan: true })
  const komut = c.komut && planaGore(c.komut, plan)
  // Açık yolculuğa eklenen istekte çıkış şarjı yeniden sorulmaz
  return komut === c.komut ? c : { ...c, komut, soru: undefined }
}
async function calisan(komut: Komut, olcut: string | undefined, s: Soz) {
  if (!s.gecerli()) return PLAN_DEGISTI
  s.anlasildi()
  if (komut.varis) son = komut
  return yap(komut, olcut, s).catch(() => ULASILAMADI)
}
/** Cümle anlaşılır ve çalıştırılır; bilgi eksikse yalnızca sorusu döner. */
async function cevapla(s: Soz) {
  const { metin, gecerli, plan } = s
  await hazirlan(gecerli, plan)
  const { komut, ileti, soru, secenek, yazi, sayfa, olcut } = await anla(metin, plan)
  if (sayfa && gecerli()) {
    // Pencere kapandıktan sonra; yalnızca sitenin bölümleri açılır
    setTimeout(() => git(sayfa))
    return { r: { yazi: "", kapat: true } }
  }
  if (yazi) return { r: { yazi } }
  if (!komut || soru) return { r: soru ?? ileti ?? ULASILAMADI, soru, secenek }
  return { r: await calisan(komut, olcut, s) }
}

/** Yanıt geldiğinde pencere ve plan hâlâ soruldukları gibi mi. */
function useGecerlilik(plan?: PlanHali) {
  /** Pencere kapanınca artar: geç gelen yanıt haritayı değiştirmez. */
  const tur = useRef(0)
  /** Güncel plan örneği: asenkron sorgu sürerken rota/plan değişirse geç gelen yanıt eski plana yazılmaz. */
  const planRef = useRef(plan)
  useEffect(() => {
    planRef.current = plan
  }, [plan])
  const gecerliKur = () => {
    const t = tur.current
    const basPlan = plan?.plan
    const basYol = plan?.D.y
    return () => t === tur.current && (!plan || (planRef.current?.D.y === basYol && planRef.current?.plan === basPlan))
  }
  /** Pencere kapandı ya da istekten vazgeçildi mi (planın değişmesi bundan ayrıdır). */
  const vazgecildiKur = () => {
    const t = tur.current
    return () => t !== tur.current
  }
  const iptal = () => {
    tur.current++
  }
  return { gecerliKur, vazgecildiKur, iptal }
}

/** Süren iş: cümle anlaşılıyor ("anla") ya da komut çalışıyor ("yap"). Vazgeçilen işin geç gelen bildirimi yok sayılır. */
function useAsama() {
  const [asama, setAsama] = useState<"anla" | "yap" | null>(null)
  const no = useRef(0)
  const faz = useRef<ReturnType<typeof fazIsi>>(undefined)
  const basla = () => {
    const is = ++no.current
    const yaz = (a: typeof asama) => is === no.current && setAsama(a)
    yaz("anla")
    const fazBitti = fazIsi()
    faz.current = fazBitti
    const bitti = (sonucVar: boolean) => {
      yaz(null)
      fazBitti(sonucVar)
    }
    return { anlasildi: () => void yaz("yap"), bitti }
  }
  const birak = () => {
    no.current++
    faz.current?.(false)
    setAsama(null)
  }
  return { asama, basla, birak }
}

type Devret = (metin: string) => void

function useAsistan(kapat: () => void, plan?: PlanHali, devret?: Devret) {
  const [metin, setMetin] = useState("")
  const [hata, setHata] = useState("")
  /** Eksik bilgi sorulduysa önceki cümle ve sorunun dokunulabilir yanıtları. */
  const [once, setOnce] = useState<{ m: string; l?: string[] } | null>(null)
  const { asama, basla, birak: isiBirak } = useAsama()
  const bek = asama !== null
  const [taslak, setTaslak] = useState<Taslak | null>(null)
  const [sonuc, setSonuc] = useState<Sonuc | null>(null)
  const { gecerliKur, vazgecildiKur, iptal } = useGecerlilik(plan)
  const isle = (r: Awaited<ReturnType<typeof calistir>>) => {
    if (typeof r === "string") return setHata(r)
    if ("tur" in r) return setTaslak(r)
    setMetin("")
    if (r.kapat) kapat()
    else setSonuc(r)
  }
  const gonder = async (m: string) => {
    if (bek) return
    const tam = [once?.m, m.trim()].filter(Boolean).join(" · ").slice(0, EN_COK)
    if (!m.trim() || tam.length < 3) return setHata("Ne istediğini yaz ya da mikrofona basıp söyle.")
    if (devret) {
      setMetin("")
      return devret(tam)
    }
    an("filtre", "asistan")
    setHata("")
    setSonuc(null)
    const { anlasildi, bitti } = basla()
    const gecerli = gecerliKur()
    const vazgecildi = vazgecildiKur()
    const c = await cevapla({ metin: tam, gecerli, plan, anlasildi })
    bitti(typeof c.r !== "string")
    if (vazgecildi()) return
    if (c.soru) {
      setMetin("")
      setOnce({ m: tam, l: c.secenek })
    } else if (typeof c.r !== "string") setOnce(null)
    isle(c.r)
  }
  /** Söylenen cümle hemen gönderilir. */
  const soyle = (m: string) => {
    if (!m) return
    setMetin(m)
    void gonder(m)
  }
  /** Süren işten vazgeçilir; geç gelen yanıt haritayı değiştirmez, cümle kutuda kalır. */
  const vazgec = () => {
    iptal()
    isiBirak()
  }
  const birak = () => {
    vazgec()
    setTaslak(null)
    setSonuc(null)
    setOnce(null)
    setHata("")
  }
  /** Henüz bir şey sorulmadı: karşılama görünür. */
  const bos = !sonuc && !once && !hata
  return { bos, once, metin, setMetin, hata, bek, asama, taslak, sonuc, gonder, soyle, vazgec, birak }
}
type Hal = ReturnType<typeof useAsistan>

/** Mikrofon düğmesi: duraksamalarda dinlemeyi sürdürür, yeniden dokununca söylenen gönderilir. Tarayıcı ses tanımayı desteklemiyorsa çizilmez. */
function Mikrofon({ soyle, kapali }: { soyle: (m: string) => void; kapali: boolean }) {
  const ses = useDinle(soyle)
  if (!ses.var) return null
  return (
    <div className="as-ses">
      <button
        type="button"
        className="as-mik"
        aria-label={ses.dinliyor ? "Bitir ve gönder" : "Sesle söyle"}
        aria-pressed={ses.dinliyor}
        disabled={kapali}
        onClick={ses.bas}
      >
        <U id="s-mik" />
      </button>
      <p role="status" className="text-center text-[15px] font-semibold">
        {ses.ileti || "Dokun ve söyle"}
      </p>
    </div>
  )
}

/** Soru ya da hata: Faz'ın yüzüyle. */
const Ileti = ({ id, hata }: { id: string; hata: string }) => (
  <div className="as-soz">
    {hata && <FazYuz />}
    <p id={id} role="alert" className="text-sm font-semibold text-warn empty:hidden">
      {hata}
    </p>
  </div>
)

function Soru({ h, kapat, plan }: { h: Hal; kapat: () => void; plan: boolean }) {
  const id = useId()
  const gonder = (e: React.FormEvent) => {
    e.preventDefault()
    void h.gonder(h.metin)
  }
  return (
    <form className="as-form" onSubmit={gonder} noValidate>
      {h.bos && <Karsilama plan={plan} bek={h.bek} soyle={h.soyle} />}
      <Yanit r={h.sonuc} soyle={h.soyle} kapat={kapat} />
      {h.asama ? <Asama ne={h.asama} vazgec={h.vazgec} /> : <Mikrofon soyle={h.soyle} kapali={h.bek} />}
      {h.once && <p className="as-once text-sm text-muted-foreground">{h.once.m}</p>}
      <Ileti id={`${id}-h`} hata={h.hata} />
      <div className="as-adim">
        {h.once?.l?.map(y => (
          <button key={y} type="button" disabled={h.bek} onClick={() => h.soyle(y)}>
            {y}
          </button>
        ))}
      </div>
      <div className="as-kutu">
        <textarea
          id={id}
          className="as-metin"
          rows={1}
          maxLength={EN_COK}
          enterKeyHint="send"
          autoComplete="off"
          aria-label="Ne istiyorsun?"
          aria-describedby={`${id}-h`}
          aria-invalid={!!h.hata}
          placeholder={`ör. ${plan ? "İkinci durağı değiştir" : "Kartıma uygun istasyon"}`}
          value={h.metin}
          onChange={e => h.setMetin(e.target.value)}
          onKeyDown={e => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            e.currentTarget.form?.requestSubmit()
          }}
        />
        <button
          type="submit"
          className="as-gonder"
          aria-label={h.bek ? "Anlamaya çalışıyorum…" : "Gönder"}
          disabled={h.bek}
        >
          {h.bek ? <U id="c-bekle" className="animate-spin" /> : <U id="c-gonder" />}
        </button>
      </div>
    </form>
  )
}

const BILGI =
  "Cümlen sunucumuzda anlaşılır, gerekirse Cloudflare'in yapay zekâsına gönderilir; konumun, aracın ve hesabın gönderilmez. Cümleye kişisel bilgi yazma. Araç kullanırken yanındaki kişi kullansın."

type Oz = {
  acik: boolean
  kapat: () => void
  plan?: PlanHali
  /** Harita dışındaki bölümde (Kampanyalar): cümle burada çalışmaz, haritadaki pencereye bırakılır. */
  devret?: Devret
}

export default function Asistan({ acik, kapat, plan, devret }: Oz) {
  const h = useAsistan(kapat, plan, devret)
  const bekleyen = useEffectEvent(() => {
    const m = asistanCumlesi()
    if (m) h.soyle(m)
  })
  // Plan ekranından haritaya bırakılan cümle, pencere haritada açılınca çalışır
  useEffect(() => {
    if (!acik || plan || devret) return
    const t = setTimeout(bekleyen)
    return () => clearTimeout(t)
  }, [acik, plan, devret])
  const bitir = () => {
    kapat()
    h.birak()
  }
  return (
    <AltPencere acik={acik} kapat={bitir} baslik={`${ASISTAN_AD}, şarj asistanın`} bilgi={BILGI}>
      {h.taslak ? <Onay t={h.taslak} bitir={bitir} /> : <Soru h={h} kapat={bitir} plan={!!plan} />}
    </AltPencere>
  )
}
