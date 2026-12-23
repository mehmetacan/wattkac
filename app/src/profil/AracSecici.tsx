// Marka → model → sürüm açılır listeleri (araclar.json): Profilim'deki araç formu ve ilk açılıştaki hızlı kurulum kullanır.
import { useEffect, useState } from "react"
import type { ProfilArac } from "@/motor/kampanya"
import { trSira } from "@/lib/metin"
import { aracVeri, surumYazisi, type AracKayit } from "./arac"

/** Araç listesi; indirilemezse hata true olur. Liste ilk kez `acik` olunca indirilir. */
export function useAracListesi(acik = true) {
  const [L, setL] = useState<AracKayit[] | null>(null)
  const [hata, setHata] = useState(false)
  useEffect(() => {
    if (!acik) return
    aracVeri().then(
      d => setL(d.araclar),
      () => setHata(true),
    )
  }, [acik])
  return { L, hata }
}

const essiz = (l: string[]) => [...new Set(l)].toSorted(trSira)
const modelleri = (L: AracKayit[], marka: string) => essiz(L.filter(x => x.marka === marka).map(x => x.model))
export const surumleri = (L: AracKayit[], marka: string, model: string) =>
  L.filter(x => x.marka === marka && x.model === model)

type Secenekler = { deger: string; degis: (v: string) => void; l: { v: string; ad: string }[] }

function Secici({
  ad,
  id,
  bos,
  kapali,
  eksik,
  deger,
  degis,
  l,
}: Secenekler & { ad: string; id: string; bos?: string; kapali?: boolean; eksik?: string }) {
  return (
    <label className="alab">
      {ad}
      <select
        id={id}
        aria-label={ad}
        aria-invalid={!!eksik && !deger}
        aria-describedby={eksik && !deger ? eksik : undefined}
        disabled={kapali}
        value={deger}
        onChange={e => degis(e.target.value)}
      >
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
export function useSecim(L: AracKayit[] | null, eski: ProfilArac | null) {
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

type Oz = {
  L: AracKayit[] | null
  hata: boolean
  s: ReturnType<typeof useSecim>
  /** Sürüm listesi yalnızca seçilecek birden çok sürüm varsa gösterilir. */
  kisa?: boolean
  /** Eksik seçim uyarısının kimliği: boş kalan listeler bu uyarıyla işaretlenir. */
  eksik?: string
}

export function Secimler({ L, hata, s, kisa, eksik }: Oz) {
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
        bos={s.marka ? "Model seç" : "Önce marka seç"}
        kapali={!s.marka}
        eksik={eksik}
        deger={s.model}
        degis={v => s.modelSec(v)}
        l={L && s.marka ? adlar(modelleri(L, s.marka)) : []}
      />
      {(!kisa || surumler.length > 1) && (
        <Secici
          ad="Sürüm"
          id="as-surum"
          bos={surumler.length > 1 ? "Sürüm seç" : undefined}
          kapali={!surumler.length}
          eksik={eksik}
          deger={s.surum}
          degis={s.setSurum}
          l={surumler.map(x => ({ v: x.id, ad: surumYazisi(x) }))}
        />
      )}
    </>
  )
}
