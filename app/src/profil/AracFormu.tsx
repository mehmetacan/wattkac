// Araç ekle / düzenle formu: marka → model → sürüm (araclar.json), değerlerin kaynağı ve takma ad.
import { useState } from "react"
import type { Motor, ProfilArac } from "@/motor/kampanya"
import { an } from "@/lib/olay"
import { kisaOndalik } from "@/lib/bicim"
import { KapatDugme } from "@/components/Pencere"
import { aracKopya, type AracKayit } from "./arac"
import { Secimler, useAracListesi, useSecim } from "./AracSecici"
import { aracYaz } from "./kayit"
import { Bilgi } from "./ortak"

const KAYNAK: Record<string, string> = {
  resmi: "Değerler üreticinin resmi sayfasından alındı.",
  db: "Değerler dolubatarya.com derlemesinden alındı (üçüncü taraf derleme, resmi sayfada doğrulanmadı).",
}

function Degerler({ k }: { k: AracKayit }) {
  const tip =
    (KAYNAK[k.k] ?? "Değerler OpenEV Data (CDLA-Permissive-2.0) verisinden alındı.") +
    " Rota planlamada hız, eğim ve hava sıcaklığına göre düzeltilir."
  return (
    <div className="abil" id="as-bil">
      <span style={{ float: "right", margin: "-4px -6px 0 0" }}>
        <Bilgi tip={tip} label="Kaynak" linkAd="Kaynak" link={/^https?:\/\//.test(k.u || "") ? k.u : undefined} />
      </span>
      <b>Batarya</b> {kisaOndalik(k.kwh)} kWh{k.brut ? " (brüt)" : ""} · <b>Menzil</b> {k.menzil} km {k.dongu || "WLTP"}
      <br />
      <b>Ortalama tüketim</b> {kisaOndalik(k.wh / 10)} kWh/100 km · <b>Şarj</b> AC {kisaOndalik(k.ac || 0)} kW
      {k.dc ? ` · DC ${Math.round(k.dc)} kW` : ""}
      {k.dk ? ` · %${k.dka || "10-80"}: ${kisaOndalik(k.dk)} dk` : ""}
    </div>
  )
}

type Oz = { i: number; K: Motor; kapat: () => void; degisti: () => void }

/** Profile yazılacak araç: seçilen sürümün değerleri ya da (listede kalmadıysa) eski kaydın kendisi, takma adla. */
function yeniArac(K: Motor, k: AracKayit | null, eski: ProfilArac | null, ad: string) {
  const o: Record<string, unknown> = k ? aracKopya(k) : { ...eski }
  delete o.ad
  const takma = ad.trim().slice(0, 30)
  if (takma) o.ad = takma
  return K.aracNorm([o])[0]
}

function TakmaAd({ ad, setAd, kaydet }: { ad: string; setAd: (v: string) => void; kaydet: () => void }) {
  return (
    <label className="alab">
      Takma ad <small>(isteğe bağlı)</small>
      <input
        className="field"
        id="as-ad"
        maxLength={30}
        placeholder="ör. Benim Togg"
        autoComplete="off"
        value={ad}
        onChange={e => setAd(e.target.value)}
        onKeyDown={e => {
          if (e.key !== "Enter") return
          e.preventDefault()
          if (!e.nativeEvent.isComposing) kaydet()
        }}
      />
    </label>
  )
}

const YAZI = {
  yeni: { baslik: "Araç ekle", dugme: "Ekle" },
  duzenle: { baslik: "Aracı düzenle", dugme: "Kaydet" },
}

function SecimBilgisi({ k, eskiKaldi }: { k: AracKayit | null; eskiKaldi: boolean }) {
  return (
    <>
      {k && <Degerler k={k} />}
      {eskiKaldi && (
        <div className="abil" id="as-bil">
          Bu araç artık listede yok; kayıtlı değerleri korunur. Başka sürüm seçebilirsin.
        </div>
      )}
    </>
  )
}

export function AracFormu({ i, K, kapat, degisti }: Oz) {
  const eski = K.profil.araclar[i] ?? null
  const { L, hata } = useAracListesi()
  const s = useSecim(L, eski)
  const [ad, setAd] = useState(eski?.ad ?? "")
  const eskiKaldi = !!eski && !s.k && eski.marka === s.marka && eski.model === s.model
  const ok = !!s.k || eskiKaldi
  const yazi = eski ? YAZI.duzenle : YAZI.yeni
  const kaydet = () => {
    const a = ok ? yeniArac(K, s.k, eski, ad) : undefined
    if (!a) return
    aracYaz(K.profil, eski ? i : null, a)
    an("profil", "araç " + a.marka)
    degisti()
    kapat()
  }
  return (
    <>
      <div className="fs-h">
        <span id="as-t">{yazi.baslik}</span>
        <KapatDugme kapat={kapat} />
      </div>
      <div className="fs-b" id="as-b">
        <Secimler L={L} hata={hata} s={s} />
        <SecimBilgisi k={s.k} eskiKaldi={eskiKaldi} />
        <TakmaAd ad={ad} setAd={setAd} kaydet={kaydet} />
        <p className="note" id="as-msg" role="status" aria-live="polite">
          {hata ? "Araç listesi yüklenemedi. Bağlantını kontrol edip yeniden dene." : ""}
        </p>
      </div>
      <div className="fs-f">
        <button type="button" className="btn" id="as-vz" onClick={kapat}>
          Vazgeç
        </button>
        <button type="button" className="btn primary" id="as-ok" disabled={!ok} onClick={kaydet}>
          {yazi.dugme}
        </button>
      </div>
    </>
  )
}
