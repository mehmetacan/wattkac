// Asistanın yanıtı: haritada gösterilemeyenler (maliyet, menzil, karşılaştırma, sonuç yok).
import { asistanPencere } from "@/lib/asistanAc"
import { git } from "@/uygulama/yol"
import { rotaIstegiKoy } from "@/lib/rotaIstegi"
import { durum } from "@/motor/durum"
import { M } from "../cekirdek/depo"
import { selectStation } from "../cekirdek/secim"
import { IstasyonSatiri } from "../bilesen/IstasyonSatiri"
import type { Sonuc } from "./calistir"

type Oz = { r: Sonuc | null; soyle: (m: string) => void; kapat: () => void }

function Satirlar({ l, kapat }: { l: Sonuc["l"]; kapat: () => void }) {
  const ac = (id: string) => {
    kapat()
    selectStation(id)
  }
  return l?.map(s => (
    <IstasyonSatiri
      key={s.id}
      s={s}
      hesap={M.hesap}
      secili={false}
      ucuz={false}
      kartli={M.sort === "kamp"}
      yol={!!M.yol}
      durum={durum(s) ?? ""}
      sec={ac}
    />
  ))
}

/** İstek yalnızca bağlantıya dokununca bırakılır: vazgeçilen plan rota sayfasına taşınmaz. */
const Planla = ({ rota, kapat }: { rota: NonNullable<Sonuc["rota"]>; kapat: () => void }) => (
  <a
    href={rota.yol}
    onClick={() => {
      rotaIstegiKoy(rota.istek)
      kapat()
    }}
  >
    Rotayı planla
  </a>
)

const Haritada = ({ metin, kapat }: { metin: string; kapat: () => void }) => (
  <button
    type="button"
    onClick={() => {
      kapat()
      git("/harita/")
      asistanPencere(true, metin)
    }}
  >
    Haritada yap
  </button>
)

export function Yanit({ r, soyle, kapat }: Oz) {
  return (
    <div className="as-yanit" role="status">
      {r && (
        <>
          <p>{r.yazi}</p>
          <Satirlar l={r.l} kapat={kapat} />
          <div className="as-adim">
            {r.metin && <Haritada metin={r.metin} kapat={kapat} />}
            {r.rota && <Planla rota={r.rota} kapat={kapat} />}
            {r.l?.length === 0 &&
              ["Geri al", "Filtreleri temizle"].map(a => (
                <button key={a} type="button" onClick={() => soyle(a)}>
                  {a}
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  )
}
