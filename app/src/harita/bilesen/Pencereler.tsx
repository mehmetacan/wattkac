// Küçük alt pencereler: yol üstü menüsü ve yol tarifi uygulaması seçimi.
import type { ReactNode } from "react"
import { pretty } from "@/lib/metin"
import { an } from "@/lib/olay"
import { M, degisti, tutamagaOdakla, useHarita } from "../cekirdek/depo"
import { YOL_KOR } from "../cekirdek/yolHesap"
import { korAd, korSec, yolKaldir, yolYenile } from "../cekirdek/yol"
import { Pencere } from "@/components/Pencere"
import { NavUygulamalari } from "./Navigasyon"

/** Alt pencere kalıbı: arka plana dokununca kapanır (klavyede Esc pencerenin kendisinde). */
export function Kart({ kapat, children }: { kapat: () => void; children: ReactNode }) {
  return (
    <>
      <button type="button" className="yol-bg" tabIndex={-1} aria-label="Kapat" onClick={kapat} />
      <div className="yol-k">{children}</div>
    </>
  )
}

const yumKapat = () => {
  M.yumAcik = false
  degisti()
}
/** Yol üstü: sapma sınırı, yolu yenileme ve rotayı kapatma. */
export function YolMenusu() {
  const { acik, ad, kor } = useHarita(() => ({
    acik: M.yumAcik && !!M.yol,
    ad: M.yol?.ad,
    kor: M.yol?.kor,
  }))
  return (
    <Pencere acik={acik} kapat={yumKapat} className="yol yum wk-yol" labelledby="yum-t">
      <Kart kapat={yumKapat}>
        <div className="yol-b" id="yum-t">
          {ad ? ad + " yolu" : ""}
        </div>
        <p className="ysh2">Yoldan en fazla sapma</p>
        <div className="ysk" id="yum-k" role="group" aria-label="Yoldan en fazla sapma">
          {YOL_KOR.map(m => (
            <button
              type="button"
              key={m}
              className="chip"
              aria-pressed={kor === m}
              onClick={() => {
                korSec(m, false)
                yumKapat()
              }}
            >
              {korAd(m)}
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => yolYenile()}>
          ↻ Yolu buradan yenile
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            yumKapat()
            yolKaldir()
            tutamagaOdakla()
          }}
        >
          Rotayı kapat
        </button>
      </Kart>
    </Pencere>
  )
}

const tarifKapat = () => {
  M.yolTarifiAcik = false
  degisti()
}
export function YolTarifi() {
  const { acik, s } = useHarita(() => ({
    acik: M.yolTarifiAcik,
    s: M.sel ? M.byId.get(M.sel) : undefined,
  }))
  return (
    <Pencere acik={acik && !!s} kapat={tarifKapat} className="yol wk-yol" labelledby="yol-t" ilkOdak="#yol-l a">
      <Kart kapat={tarifKapat}>
        <div className="yol-b" id="yol-t">
          Hangi uygulamayla gidelim?
        </div>
        <div id="yol-l">
          {s && (
            <NavUygulamalari
              hedef={{ lat: s.lat, lon: s.lon, ad: s.name || s.brand || "Şarj istasyonu" }}
              secildi={k => {
                an("yol_tarifi", pretty(s.brand) || "markasız")
                an("yol_uygulama", k)
                setTimeout(tarifKapat, 0)
              }}
            />
          )}
        </div>
        <button type="button" className="btn yol-i" onClick={tarifKapat}>
          Vazgeç
        </button>
      </Kart>
    </Pencere>
  )
}
