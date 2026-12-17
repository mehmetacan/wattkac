// Harita sayfası. Durum cekirdek/depo.ts'deki M'de tutulur; bileşenler useHarita ile yalnızca okudukları değere abone olur.
import { useEffect, useMemo, useRef, useState } from "react"
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { TIP, TipKutu, closeTip } from "@/components/ipucu"
import { U } from "@/components/simge"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { Kurulum, kurulumGerekli } from "@/profil/Kurulum"
import { E, M, degisti, filtreAc, kapatHepsi, motor, useHarita } from "./cekirdek/depo"
import { kampUygula } from "./cekirdek/eylem"
import { kampBul, kampSecili } from "./cekirdek/kampanya"
import { haritaKur } from "./cekirdek/kurulum"
import { selectStation } from "./cekirdek/secim"
import { mFiltreSay } from "./cekirdek/suzme"
import { HASH, motorYukle, profilDegisti, readHash } from "./cekirdek/veri"
import { aramaKapat } from "./cekirdek/yer"
import { AltPanel } from "./bilesen/AltPanel"
import { AramaKutusu, AramaSonuclari } from "./bilesen/Arama"
import { FiltrePenceresi } from "./bilesen/FiltrePenceresi"
import { KonumKaydet, YolMenusu, YolTarifi } from "./bilesen/Pencereler"
import { AkimDugmeleri, FiltreCipleri, HizliFiltre, Ileti, KonumDugmesi } from "./bilesen/Ustler"
import { Yardim } from "./bilesen/Yardim"
import { YukleOneri } from "./bilesen/YukleOneri"
import { SEMBOLLER } from "./semboller"

/** Bağlantıdaki kampanya ya da istasyon değişti (geri / ileri, elle yazılan adres). */
function hashDegisti() {
  readHash()
  if (HASH.kamp ? kampBul(HASH.kamp) !== kampSecili() : M.f.kamp) kampUygula(HASH.kamp)
  if (HASH.ist && M.byId.has(HASH.ist) && M.sel !== HASH.ist) selectStation(HASH.ist)
}

/** Esc: önce bilgi kutusu, sonra arama sonuçları (pencereleri <dialog> kendisi kapatır). */
function tus(e: KeyboardEvent) {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return
  if (TIP.b) return closeTip(true)
  if (!M.mqr && document.activeElement !== E.mq) return
  const sonuctaydi = document.getElementById("mqr")?.contains(document.activeElement)
  aramaKapat()
  if (sonuctaydi) return E.mq?.focus()
  E.mq?.blur()
  M.srch = false
  degisti()
}

/** Dışarı dokunmak bilgi kutusunu ve arama sonuçlarını kapatır. */
function tik(e: MouseEvent) {
  const t = e.target
  if (!(t instanceof Element)) return
  if (TIP.b && !t.closest("#tip, [aria-controls=tip]")) closeTip()
  if (M.mqr && !t.closest("#mqr, #msearch")) aramaKapat()
}

function useSayfaOlaylari() {
  useEffect(() => {
    const boyut = () => closeTip()
    addEventListener("hashchange", hashDegisti)
    document.addEventListener("keydown", tus)
    document.addEventListener("click", tik)
    addEventListener("resize", boyut)
    return () => {
      removeEventListener("hashchange", hashDegisti)
      document.removeEventListener("keydown", tus)
      document.removeEventListener("click", tik)
      removeEventListener("resize", boyut)
    }
  }, [])
}

/** İlk ziyarette hızlı kurulum (kartlar → uygulamalar → araç); kapanınca bir daha açılmaz. */
function IlkKurulum() {
  const [acik, setAcik] = useState(false)
  useEffect(() => {
    void motorYukle().then(() => setAcik(kurulumGerekli(motor.K)))
  }, [])
  return <Kurulum acik={acik} K={motor.K} kapandi={() => setAcik(false)} degisti={profilDegisti} />
}

function FiltreDugmesi() {
  const n = useHarita(mFiltreSay)
  return (
    <button
      type="button"
      className={"mbtn" + (n ? " on" : "")}
      id="mf-open"
      ref={el => {
        E.mfOpen = el
      }}
      aria-haspopup="dialog"
      aria-label="Filtreler: akım türü, uygulama, marka"
      title="Filtreler"
      onClick={e => {
        e.currentTarget.focus({ preventScroll: true })
        filtreAc()
      }}
    >
      <U id="s-filtre" />
      <i id="mf-n" hidden={!n}>
        {n || ""}
      </i>
    </button>
  )
}

function YardimDugmesi() {
  return (
    <button
      type="button"
      className="wk-ikon ml-auto"
      id="help"
      aria-label="Yardım: bu ekranda ne var?"
      title="Yardım"
      aria-haspopup="dialog"
      onClick={e => {
        e.currentTarget.focus({ preventScroll: true })
        kapatHepsi()
        M.yardimAcik = true
        degisti()
      }}
    >
      <span aria-hidden="true" className="text-lg font-extrabold">
        ?
      </span>
    </button>
  )
}

/** Haritanın görünen bölümü: harita, üstteki denetimler ve alt pencere. */
function HaritaAlani() {
  const harita = useRef<HTMLDivElement>(null)
  const ust = useRef<HTMLDivElement>(null)
  const { s, srch, detay } = useHarita(() => ({
    s: M.s,
    srch: M.srch,
    detay: !!M.sel,
  }))
  useEffect(() => {
    if (!harita.current) return
    E.map = harita.current
    haritaKur(harita.current)
  }, [])
  // İçerik bir kez oluşturulur: alt pencerenin konumu değişince yalnızca bu bölümün öznitelikleri güncellenir
  const icerik = useMemo(
    () => (
      <>
        <div id="map" ref={harita} role="application" aria-label="Şarj istasyonları haritası" />
        <div className="ov mtop">
          <AramaKutusu />
          <FiltreDugmesi />
        </div>
        <AramaSonuclari />
        <FiltreCipleri />
        <HizliFiltre />
        <div className="panel-ust" ref={ust}>
          <KonumDugmesi />
          <Ileti />
          <AkimDugmeleri />
          <YukleOneri />
        </div>
        <IlkKurulum />
        <AltPanel ust={ust} />
      </>
    ),
    [],
  )
  return (
    <section
      id="v-harita"
      className={"view mapview" + (srch ? " srch" : "") + (detay ? " detay" : "")}
      aria-label="Harita"
      data-s={s}
      ref={el => {
        E.view = el
      }}
    >
      {icerik}
    </section>
  )
}

export function Harita() {
  useSayfaOlaylari()
  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <svg
        width="0"
        height="0"
        className="absolute"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: SEMBOLLER }}
      />
      <UstCubuk sag={<YardimDugmesi />} />
      <BolumCubugu secili="harita" />
      <main className="min-h-0 flex-1">
        <h1 className="sr-only">Elektrikli araç şarj istasyonları haritası</h1>
        <HaritaAlani />
      </main>
      <FiltrePenceresi />
      <YolMenusu />
      <YolTarifi />
      <KonumKaydet />
      <Yardim />
      <GeriBildirimKarti />
      <TipKutu />
    </div>
  )
}
