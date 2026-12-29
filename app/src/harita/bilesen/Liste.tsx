// Alt penceredeki liste: süzgeçler, sıralama, yol üstünde yoldan çıkma uyarısı ve istasyon satırları.
import { memo, useRef, useSyncExternalStore } from "react"
import { adet } from "@/lib/bicim"
import { CEVRE, logoMu } from "@/lib/cevre"
import { durum, durumDinle, durumSurumu, durumYenile } from "@/motor/durum"
import { M, filtreAc, genis, motor, sheetDurum, useHarita, veri, zincirAc } from "../cekirdek/depo"
import { cevreSec, mTemizle, oneriUygula, siralamaSec, tumSec } from "../cekirdek/eylem"
import { dahaFazla, listeOgeleri } from "../cekirdek/liste"
import { mFiltreVar, odak } from "../cekirdek/suzme"
import type { Siralama } from "../cekirdek/tipler"
import { locate } from "../cekirdek/konum"
import { mesafeKaynagi } from "../cekirdek/hesap"
import { yolYenile } from "../cekirdek/yol"
import { IstasyonSatiri } from "./IstasyonSatiri"
import { AkimDugmeleri, BanaDugmesi, HizliFiltre } from "./Ustler"
import { seciliAdlar } from "../cekirdek/oneri"
import { kisaAdlar, zincirAdlari } from "./filtreSecenek"
import { useGorunurken } from "./gorunurken"
import { useYarimListe } from "./yarimListe"

function siralamalar(yol: boolean): [Siralama, string][] {
  const P = motor.K.profil
  if (yol)
    return [
      ["yol", "Yol sırası"],
      ["ucuz", "En ucuz"],
    ]
  const kart: [Siralama, string][] =
    P.banka.length || P.uyg.length ? [["kamp", P.banka.length ? "Kartımla en ucuz" : "Uygulamamla en ucuz"]] : []
  return [["yakin", "En yakın"], ["ucuz", "En ucuz"], ...kart, ["guc", "En güçlü"], ["pahali", "En pahalı"]]
}

/** Yakındaki yer süzgeçleri: [bit, kısa ad]; en sonda "Diğer" (öbür zincirler). */
const YAKIN: [number, string][] = [
  [1, "Market"],
  [4, "Restoran"],
  [8, "Kafe"],
  [32, "AVM"],
  [128, "Starbucks"],
  [256, "Köfteci"],
  [16, "Petrol"],
  [64, "Mescit"],
]

/** Öbür restoran ve kafe zincirlerini seçme penceresini açar (aşağı ok): seçim yoksa "Diğer", varsa "Mado +1". */
function DigerCipi() {
  const ad = useHarita(() => zincirAdlari().join("|"))
  const l = ad ? ad.split("|") : []
  return (
    <button
      type="button"
      className={"chip pen" + (ad ? " on" : "")}
      aria-haspopup="dialog"
      aria-label={"Yakınında diğer restoran ve kafeler" + (ad ? ": " + l.join(", ") : "")}
      onClick={zincirAc}
    >
      🍽️ {ad ? kisaAdlar(l, 1) : "Diğer"}
    </button>
  )
}

function YakinCipi({ bit, kisa }: { bit: number; kisa: string }) {
  const secili = useHarita(() => !!(M.f.cevre & bit))
  const [, simge, ad] = CEVRE.find(c => c[0] === bit) || [0, "", kisa]
  return (
    <button
      type="button"
      className="chip"
      aria-pressed={secili}
      aria-label={`Yakınında ${bit === 16 ? kisa : ad}`}
      onClick={() => cevreSec(bit)}
    >
      {logoMu(simge) ? <span className={"zlg " + simge} aria-hidden="true" /> : simge} {kisa}
    </button>
  )
}
const yakinCipi = ([bit, kisa]: [number, string]) => <YakinCipi key={bit} bit={bit} kisa={kisa} />

function CevreCipleri() {
  return (
    <div className="sbcevre" role="group" aria-label="Yakınında">
      <BanaDugmesi cip />
      {YAKIN.map(yakinCipi)}
      {veri.zincirler.length > 0 && <DigerCipi />}
    </div>
  )
}

/** Listenin başında, süzgeçlerin altında sıralama satırı ve konum kapalıysa referans bilgisi. */
function Siralamalar() {
  const { sort, yol, kaynak } = useHarita(() => ({
    sort: M.sort,
    yol: !!M.yol,
    kaynak: mesafeKaynagi(),
    p: motor.surum,
  }))
  return (
    <>
      <label className="srsat">
        <span>Sıralama</span>
        <select
          className="sira"
          aria-label="Sırala"
          value={sort}
          onChange={e => siralamaSec(e.target.value as Siralama)}
        >
          {siralamalar(yol).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      {kaynak === "merkez" && (
        <p className="note" role="status">
          Konum kapalı: mesafeler haritanın ortasına göre hesaplanıyor.{" "}
          <button type="button" className="underline font-semibold" onClick={() => locate()}>
            Konumumu aç
          </button>
        </p>
      )}
    </>
  )
}

/** Uygulama seçicisi: seçim yoksa "Uygulama", varsa ilk seçilenin adı ("ZES +1"). */
function UygulamaDugmesi() {
  const ad = useHarita(() => seciliAdlar(M.f).join("|"))
  const l = ad ? ad.split("|") : []
  return (
    <button
      type="button"
      className={"uygb" + (ad ? " on" : "")}
      aria-haspopup="dialog"
      aria-label={"Uygulama seç" + (ad ? ": " + l.join(", ") : "")}
      onClick={filtreAc}
    >
      <span>{ad ? kisaAdlar(l, 1) : "Uygulama"}</span>
    </button>
  )
}

function ListeleDugmesi() {
  const { n, yol } = useHarita(() => ({ n: M.view.length, yol: !!M.yol }))
  if (!n && yol)
    return (
      <div className="ltum">
        <ListeBos />
      </div>
    )
  return (
    <div className="ltum">
      <button type="button" className="btn primary" onClick={() => sheetDurum("full")}>
        {n ? `${adet(n)} istasyonu listele` : "Bu alanda istasyon yok"}
      </button>
    </div>
  )
}

/**
 * Süzgeçler: akım, indirim düğmeleri ve uygulama; altında yakındaki yerler. Telefonda yarım pencerede yalnızca bunlar ve
 * "Listele" düğmesi görünür. Sıralama listenin başındadır.
 */
function Suzgecler() {
  const ref = useRef<HTMLDivElement>(null)
  useYarimListe(ref)
  return (
    <div className="sortbar" ref={ref}>
      <AkimDugmeleri />
      <HizliFiltre cls="sbind" />
      <UygulamaDugmesi />
      {veri.cevreVar && <CevreCipleri />}
      <ListeleDugmesi />
    </div>
  )
}

/** Yol üstünde yoldan çıkınca yenileme (alternatif güzergâhlar haritada seçilir). */
function YolDisari() {
  const disari = useHarita(() => !!M.yol?.disari)
  if (!disari) return null
  return (
    <div className="ydis" role="status">
      <span>Yoldan çıkmışsın gibi görünüyor.</span>
      <button type="button" className="btn" onClick={() => yolYenile()}>
        ↻ Yolu buradan yenile
      </button>
    </div>
  )
}

function bosMetin() {
  const y = M.yol
  // Yer kartı açıkken başlık ("0 istasyon · Ev çevresinde") yeterli; açıklama kalabalık etmesin
  if (!y && M.yer) return ""
  if (!y) return "Haritadaki alanda bu filtrelerle istasyon yok. Haritayı kaydır ya da uzaklaş."
  return M.oneri?.metin ?? "Sapmalar hesaplanıyor…"
}

/** Liste boşsa açıklama ve çıkış yolları. */
function ListeBos() {
  const { metin, n, sz, temizle, dugme } = useHarita(() => ({
    metin: bosMetin(),
    n: M.filtered.length,
    sz: !!(M.f.kamp || M.f.q || M.f.bana || M.f.uyg.size || M.f.brands.size),
    // Yolda yalnızca sonuç verecek olan önerilir
    temizle: !M.yol && mFiltreVar(),
    dugme: M.oneri?.dugme,
  }))
  return (
    <>
      {metin && <p className="note">{metin}</p>}
      {sz && n > 0 && (
        <button type="button" className="btn more" onClick={() => odak(true)}>
          En yakın {n === 1 ? "istasyona" : "istasyonlara"} git
        </button>
      )}
      {dugme && (
        <button type="button" className="btn more" onClick={() => void oneriUygula()}>
          {dugme}
        </button>
      )}
      {temizle && (
        <button type="button" className="btn more" onClick={mTemizle}>
          Filtreleri temizle
        </button>
      )}
    </>
  )
}

/** Liste açıkken anlık durumu tazeler. Ayrı bileşen: alt pencere açılıp kapanınca satırlar yeniden çizilmez. */
function DurumTazele() {
  const acik = useHarita(() => M.s !== "peek" || genis())
  useGorunurken(acik, () => durumYenile(listeOgeleri()))
  return null
}

/** Görünen satırlar; anlık durum gelince yalnızca durumu değişen satır yeniden çizilir. */
function Satirlar() {
  const x = useHarita(() => ({
    hesap: M.hesap,
    sel: M.sel,
    ucuz: M.ucuzId,
    kartli: M.sort === "kamp",
    yol: !!M.yol,
    shown: M.shown,
    group: M.group,
    view: M.view,
  }))
  useSyncExternalStore(durumDinle, durumSurumu)
  return listeOgeleri().map(s => (
    <IstasyonSatiri
      key={s.id}
      s={s}
      hesap={x.hesap}
      secili={s.id === x.sel}
      ucuz={s.id === x.ucuz}
      kartli={x.kartli}
      yol={x.yol}
      durum={durum(s) || ""}
    />
  ))
}

function DahaFazla() {
  const kalan = useHarita(() => M.view.length - M.shown)
  if (kalan <= 0) return null
  return (
    <button type="button" className="btn more" id="more" onClick={dahaFazla}>
      Daha fazla göster ({kalan})
    </button>
  )
}

function Tanimsiz() {
  const gizli = useHarita(() => (M.f.tum ? 0 : M.cnt?.unk || 0))
  if (!gizli) return null
  return (
    <button type="button" className="btn more" onClick={() => tumSec(true)}>
      Tanımsız {gizli} istasyonu da göster
    </button>
  )
}

function ListeIcerik() {
  const { grup, yuklendi, yol, bos } = useHarita(() => ({
    grup: !!M.group && listeOgeleri().length > 0,
    yuklendi: M.all.length > 0,
    yol: !!M.yol,
    bos: !M.view.length,
  }))
  if (grup) return <Satirlar />
  if (!yuklendi) return <p className="note">İstasyonlar yükleniyor…</p>
  return (
    <>
      <Suzgecler />
      <div className="lst">
        {yol && <YolDisari />}
        {!bos && <Siralamalar />}
        <Satirlar />
        <DahaFazla />
        {bos && <ListeBos />}
        <Tanimsiz />
      </div>
    </>
  )
}

/** Alt pencerenin konumu değişince yeniden çizilmez; kendi seçtiği değerlere abonedir. */
export const Liste = memo(() => (
  <>
    <DurumTazele />
    <ListeIcerik />
  </>
))
