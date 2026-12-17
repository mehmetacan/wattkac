// Araç ekle / düzenle formu: marka → model → sürüm (araclar.json), değerlerin kaynağı ve takma ad.
import { useEffect, useState } from "react"
import type { Motor, ProfilArac } from "@/motor/kampanya"
import { an } from "@/lib/olay"
import { kisaOndalik } from "@/lib/bicim"
import { trSira } from "@/lib/metin"
import { KapatDugme } from "@/components/Pencere"
import { aracKopya, aracVeri, surumYazisi, type AracKayit } from "./arac"
import { aracYaz } from "./kayit"
import { Bilgi } from "./ortak"

/** Araç listesi; indirilemezse hata true olur. */
function useAracListesi() {
  const [L, setL] = useState<AracKayit[] | null>(null)
  const [hata, setHata] = useState(false)
  useEffect(() => {
    aracVeri().then(
      d => setL(d.araclar),
      () => setHata(true),
    )
  }, [])
  return { L, hata }
}

const essiz = (l: string[]) => [...new Set(l)].toSorted(trSira)
const modelleri = (L: AracKayit[], marka: string) => essiz(L.filter(x => x.marka === marka).map(x => x.model))
const surumleri = (L: AracKayit[], marka: string, model: string) =>
  L.filter(x => x.marka === marka && x.model === model)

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

type Secenekler = { deger: string; degis: (v: string) => void; l: { v: string; ad: string }[] }

function Secici({
  ad,
  id,
  bos,
  kapali,
  deger,
  degis,
  l,
}: Secenekler & { ad: string; id: string; bos?: string; kapali?: boolean }) {
  return (
    <label className="alab">
      {ad}
      <select id={id} aria-label={ad} disabled={kapali} value={deger} onChange={e => degis(e.target.value)}>
        {bos !== undefined && <option value="">{bos}</option>}
        {l.map(x => (
          <option key={x.v} value={x.v}>
            {x.ad}
          </option>
        ))}
      </select>
    </label>
  )
}

const markaYazisi = (yuklendi: boolean, hata: boolean) => {
  if (yuklendi) return "Marka seç"
  return hata ? "Araç listesi yüklenemedi" : "Yükleniyor…"
}

const adlar = (l: string[]) => l.map(v => ({ v, ad: v }))

/** Marka / model / sürüm seçimi; tek seçenek kalınca kendiliğinden seçilir. */
function useSecim(L: AracKayit[] | null, eski: ProfilArac | null) {
  const [marka, setMarka] = useState(eski?.marka ?? "")
  const [model, setModel] = useState(eski?.model ?? "")
  const [surum, setSurum] = useState(eski?.id ?? "")
  const modelSec = (md: string, m = marka) => {
    setModel(md)
    const ss = L && md ? surumleri(L, m, md) : []
    setSurum(ss.length === 1 ? ss[0].id : "")
  }
  const markaSec = (m: string) => {
    setMarka(m)
    const ms = L && m ? modelleri(L, m) : []
    modelSec(ms.length === 1 ? ms[0] : "", m)
  }
  const k = L?.find(x => x.id === surum) ?? null
  return { marka, model, surum: k ? surum : "", k, markaSec, modelSec, setSurum }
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

function Secimler({ L, hata, s }: { L: AracKayit[] | null; hata: boolean; s: ReturnType<typeof useSecim> }) {
  const surumler = L && s.model ? surumleri(L, s.marka, s.model) : []
  return (
    <>
      <Secici
        ad="Marka"
        id="as-marka"
        bos={markaYazisi(!!L, hata)}
        deger={s.marka}
        degis={s.markaSec}
        l={L ? adlar(essiz(L.map(x => x.marka))) : []}
      />
      <Secici
        ad="Model"
        id="as-model"
        bos={s.marka ? "Model seç" : undefined}
        kapali={!s.marka}
        deger={s.model}
        degis={v => s.modelSec(v)}
        l={L && s.marka ? adlar(modelleri(L, s.marka)) : []}
      />
      <Secici
        ad="Sürüm"
        id="as-surum"
        bos={surumler.length > 1 ? "Sürüm seç" : undefined}
        kapali={!surumler.length}
        deger={s.surum}
        degis={s.setSurum}
        l={surumler.map(x => ({ v: x.id, ad: surumYazisi(x) }))}
      />
    </>
  )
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
