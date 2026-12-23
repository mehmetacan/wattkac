// Asistanın yanıtı: yazı, haritadaki ilk istasyonlar ve sıradaki adımlar.
import { rotaIstegiKoy } from "@/lib/rotaIstegi"
import { durum } from "@/motor/durum"
import { M } from "../cekirdek/depo"
import { selectStation } from "../cekirdek/secim"
import { IstasyonSatiri } from "../bilesen/IstasyonSatiri"
import type { Sonuc } from "./calistir"

type Oz = { r: Sonuc | null; soyle: (m: string) => void; kapat: () => void }

/** Dokununca söylenmiş gibi gönderilen kısa komutlar. */
const adimlar = ({ l }: Sonuc) => {
  if (!l) return []
  if (!l.length) return ["Geri al", "Filtreleri temizle"]
  return ["En ucuzu", "En güçlüsü", "Müsait olanlar", "Karşılaştır", M.yol ? "Birinciyi rotaya ekle" : "", "Geri al"]
}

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

export function Yanit({ r, soyle, kapat }: Oz) {
  return (
    <div className="as-yanit" role="status">
      {r && (
        <>
          <p>{r.yazi}</p>
          <Satirlar l={r.l} kapat={kapat} />
          <div className="as-adim">
            {r.rota && <Planla rota={r.rota} kapat={kapat} />}
            {r.l && (
              <button type="button" onClick={kapat}>
                Haritada göster
              </button>
            )}
            {adimlar(r)
              .filter(Boolean)
              .map(a => (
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
