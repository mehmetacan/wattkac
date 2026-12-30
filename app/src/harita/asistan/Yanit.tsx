// Asistanın yanıtı: haritada gösterilemeyenler (maliyet, menzil, karşılaştırma, sonuç yok).
import { asistanPencere } from "@/lib/asistanAc"
import { git } from "@/uygulama/yol"
import { rotaIstegiKoy } from "@/lib/rotaIstegi"
import { durum } from "@/motor/durum"
import { M, sheetDurum, useHarita } from "../cekirdek/depo"
import { oneriUygula } from "../cekirdek/eylem"
import { selectStation } from "../cekirdek/secim"
import { IstasyonSatiri } from "../bilesen/IstasyonSatiri"
import type { Sonuc } from "./calistir"
import { FazYuz } from "./FazYuz"
import { devret } from "./yolUstu"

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

/** Açık planın yolundaki istasyonlar: planda olan açılır, olmayan durak olarak eklenir. */
const Yoldakiler = ({ l, kapat }: { l: Sonuc["yolda"]; kapat: () => void }) =>
  l && (
    <ul className="as-yolda">
      {l.map(s => (
        <li key={s.id}>
          <b>{s.baslik}</b>
          <span>{s.bilgi}</span>
          {s.fark && <em>{s.fark}</em>}
          <small>{s.ek}</small>
          <button
            type="button"
            aria-label={`${s.baslik}: ${s.planda ? `planda ${s.dugme}` : (s.is ?? "durak olarak ekle")}`}
            data-planda={s.planda || undefined}
            onClick={() => {
              kapat()
              s.sec()
            }}
          >
            {s.dugme}
          </button>
        </li>
      ))}
    </ul>
  )

/** Haritada açık olan seçenek görülür, öbürüne geçilir; pencere yeniden açılınca ikisi de durur. */
function Oneriler({ l, kapat }: { l: Sonuc["oneri"]; kapat: () => void }) {
  const acik = useHarita(() => M.sel)
  return (
    l && (
      <ul className="as-yolda" aria-label="Seçenekler">
        {l.map(o => (
          <li key={o.id}>
            <b>{o.baslik}</b>
            <span>{o.bilgi}</span>
            {o.fiyat && <em>{o.fiyat}</em>}
            <button
              type="button"
              aria-label={`${o.baslik}: ${o.id === acik ? "haritada açık, göster" : "öneriyi göster"}`}
              data-planda={o.id === acik || undefined}
              onClick={() => {
                kapat()
                if (o.id !== acik) selectStation(o.id)
              }}
            >
              {o.id === acik ? "Haritada açık" : "Öneriyi göster"}
            </button>
            {o.ek && <small>{o.ek}</small>}
          </li>
        ))}
      </ul>
    )
  )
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

const Haritada = ({ r, metin, kapat }: { r: Sonuc; metin: string; kapat: () => void }) => (
  <button
    type="button"
    onClick={() => {
      kapat()
      devret(r.devir)
      git("/harita/")
      asistanPencere(true, metin)
    }}
  >
    Haritada yap
  </button>
)

/** Sonuç çıkmadı: yoldaki tek öneri ve geri dönüş. */
const Bos = ({ soyle, kapat }: Omit<Oz, "r">) => (
  <>
    {M.oneri?.f && (
      <button
        type="button"
        onClick={() => {
          kapat()
          sheetDurum("half")
          void oneriUygula()
        }}
      >
        {M.oneri.dugme}
      </button>
    )}
    {["Geri al", ...(M.yol ? [] : ["Filtreleri temizle"])].map(a => (
      <button key={a} type="button" onClick={() => soyle(a)}>
        {a}
      </button>
    ))}
  </>
)

export function Yanit({ r, soyle, kapat }: Oz) {
  return (
    <div className="as-yanit" role="status">
      {r && (
        <>
          <div className="as-soz">
            <FazYuz hazir={r.l?.length !== 0} />
            <p>{r.yazi}</p>
          </div>
          <Satirlar l={r.l} kapat={kapat} />
          <Yoldakiler l={r.yolda} kapat={kapat} />
          <Oneriler l={r.oneri} kapat={kapat} />
          <div className="as-adim">
            {r.metin && <Haritada r={r} metin={r.metin} kapat={kapat} />}
            {r.rota && <Planla rota={r.rota} kapat={kapat} />}
            {r.profil && (
              <a href="/profil/" onClick={kapat}>
                Ağlarımı seç
              </a>
            )}
            {r.l?.length === 0 && <Bos soyle={soyle} kapat={kapat} />}
          </div>
        </>
      )}
    </div>
  )
}
