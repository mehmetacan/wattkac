// Harita sayfası. Durum cekirdek/depo.ts'deki M'de tutulur; bileşenler useHarita ile yalnızca okudukları değere abone olur.
import { useEffect, useMemo, useRef, useState } from "react"
import { TIP } from "@/components/ipucu"
import { U } from "@/components/simge"
import { UstCubuk } from "@/components/Kabuk"
import { Kurulum, kurulumGerekli } from "@/profil/Kurulum"
import { E, M, degisti, filtreAc, kapatHepsi, motor, useHarita } from "./cekirdek/depo"
import { kampUygula } from "./cekirdek/eylem"
import { kampBul, kampSecili } from "./cekirdek/kampanya"
import { bolumGorunur } from "./cekirdek/konum"
import { haritaKur } from "./cekirdek/kurulum"
import { selectStation } from "./cekirdek/secim"
import { mFiltreSay } from "./cekirdek/suzme"
import { HASH, motorYukle, profilDegisti, profilEsitle, readHash } from "./cekirdek/veri"
import { aramaKapat } from "./cekirdek/yer"
import { AltPanel } from "./bilesen/AltPanel"
import { AramaKutusu, AramaSonuclari } from "./bilesen/Arama"
import { FiltrePenceresi } from "./bilesen/FiltrePenceresi"
import { NoktaPenceresi } from "./bilesen/NoktaPenceresi"
import { YolMenusu, YolTarifi } from "./bilesen/Pencereler"
import { AkimDugmeleri, FiltreCipleri, HizliFiltre, Ileti, KonumDugmesi } from "./bilesen/Ustler"
import { Yardim } from "./bilesen/Yardim"
import { YukleOneri } from "./bilesen/YukleOneri"

/** Bağlantıdaki kampanya ya da istasyon değişti (geri / ileri, elle yazılan adres). */
function hashDegisti() {
  readHash()
  if (HASH.kamp ? kampBul(HASH.kamp) !== kampSecili() : M.f.kamp) kampUygula(HASH.kamp)
  if (HASH.ist && M.byId.has(HASH.ist) && M.sel !== HASH.ist) selectStation(HASH.ist)
}

/** Esc arama sonuçlarını kapatır; bilgi kutusu açıksa önce o kapanır (TipKutu), pencereleri <dialog> kendisi kapatır. */
function tus(e: KeyboardEvent) {
  if (e.key !== "Escape" || document.querySelector("dialog[open]") || TIP.b) return
  if (!M.mqr && document.activeElement !== E.mq) return
  const sonuctaydi = document.getElementById("mqr")?.contains(document.activeElement)
  aramaKapat()
  if (sonuctaydi) return E.mq?.focus()
  E.mq?.blur()
  M.srch = false
  degisti()
}

/** Dışarı dokunmak arama sonuçlarını kapatır. */
function tik(e: MouseEvent) {
  if (M.mqr && e.target instanceof Element && !e.target.closest("#mqr, #msearch")) aramaKapat()
}

function useSayfaOlaylari() {
  useEffect(() => {
    addEventListener("hashchange", hashDegisti)
    document.addEventListener("keydown", tus)
    document.addEventListener("click", tik)
    return () => {
      removeEventListener("hashchange", hashDegisti)
      document.removeEventListener("keydown", tus)
      document.removeEventListener("click", tik)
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
      className="mbtn yrdbtn"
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
      ?
    </button>
  )
}

/** Haritanın görünen bölümü: harita, üstteki denetimler ve alt pencere. */
/** Harita ve istasyon verisinin kaynakları: köşede küçük atıf (OSM'nin ODbL'i ve Open Charge Map'in CC BY'ı adla atıf ister). */
const Atif = () => (
  <p className="atif">
    © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> ·{" "}
    <a href="https://openchargemap.org">Open Charge Map</a> · EPDK
  </p>
)

function HaritaAlani() {
  const harita = useRef<HTMLDivElement>(null)
  const ust = useRef<HTMLDivElement>(null)
  const { s, srch, detay } = useHarita(() => ({
    s: M.s,
    srch: M.srch,
    detay: !!M.sel,
  }))
  // Bölüm her göründüğünde çalışır (uygulama içinde başka bölümden dönüş): gizliyken değişen boyut ve profil
  // güncellenir, konum izlemesi yeniden başlar; bölüm gizlenince durur
  useEffect(() => {
    if (!harita.current) return
    E.map = harita.current
    haritaKur(harita.current)
    M.map?.invalidateSize()
    profilEsitle()
    bolumGorunur(true)
    return () => bolumGorunur(false)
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
          <YardimDugmesi />
          <Ileti />
          <AkimDugmeleri />
          <YukleOneri />
        </div>
        <Atif />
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
      {/* Telefonda üst çubuk yok: harita ekranın en üstünden başlar. Masaüstünde bölüm bağlantıları bu çubukta durur. */}
      <div className="hidden min-[900px]:block">
        <UstCubuk />
      </div>
      <main className="min-h-0 flex-1">
        <h1 className="sr-only">Elektrikli araç şarj istasyonları haritası</h1>
        <HaritaAlani />
      </main>
      <FiltrePenceresi />
      <YolMenusu />
      <YolTarifi />
      <NoktaPenceresi />
      <Yardim />
    </div>
  )
}
