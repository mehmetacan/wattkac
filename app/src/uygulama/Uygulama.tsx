// Uygulama kabuğu: bölümler tek sayfada. Alt çubuktaki bölümler (harita, kampanyalar, profil) bir kez açıldıktan sonra
// bellekte kalır, gizlenip gösterilir; rota ve geri bildirim adresteki bilgiyle her girişte yeniden kurulur.
import { Activity, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { ComponentType } from "react"
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { BolumCubugu } from "@/components/Kabuk"
import { TipKutu } from "@/components/ipucu"
import { SEMBOLLER } from "@/harita/semboller"
import { KALICI, bolumDinle, bolumGosterildi, bolumIsaretle, kaydirmaGeriYukle, simdikiBolum, type Bolum } from "./yol"

const YUKLE: Record<Bolum, () => Promise<{ default: ComponentType }>> = {
  harita: () => import("@/harita/bolum"),
  kampanya: () => import("@/kampanyalar/bolum"),
  profil: () => import("@/profil/bolum"),
  rota: () => import("@/App"),
  geri: () => import("@/geri/bolum"),
}
const SAYFA: Record<Bolum, ComponentType> = {
  harita: lazy(YUKLE.harita),
  kampanya: lazy(YUKLE.kampanya),
  profil: lazy(YUKLE.profil),
  rota: lazy(YUKLE.rota),
  geri: lazy(YUKLE.geri),
}
const ekle = (acilan: Bolum[], b: Bolum) => (KALICI.includes(b) && !acilan.includes(b) ? [...acilan, b] : acilan)

const ONCEDEN_YUKLE_MS = 1500

/** Gösterilen bölüm, açılmış kalıcı bölümler ve giriş sayısı (kalıcı olmayan bölüm her girişte yeniden kurulur). */
function useBolum() {
  const [bolum, setBolum] = useState(simdikiBolum)
  const [acilan, setAcilan] = useState(() => ekle([], bolum))
  const [giris, setGiris] = useState(0)
  useEffect(() => {
    bolumDinle(b => {
      setBolum(b)
      setGiris(n => n + 1)
      setAcilan(a => ekle(a, b))
    })
    // Alt çubuktaki bölümler tarayıcı boştayken indirilir: ilk geçişte de beklenmez
    const t = setTimeout(() => {
      for (const b of KALICI) void YUKLE[b]()
      void import("@/lib/bildirim").then(m => m.pushTazele())
    }, ONCEDEN_YUKLE_MS)
    return () => clearTimeout(t)
  }, [])
  return { bolum, acilan, giris }
}

/** Bölüm gösterilince: başlık, kaydırma konumu; bölümler bağlantıdaki seçimi (#…) yeniden okur. */
function useGecis(bolum: Bolum) {
  const onceki = useRef(bolum)
  useLayoutEffect(() => {
    bolumGosterildi(bolum)
    bolumIsaretle(bolum)
    if (onceki.current !== bolum) kaydirmaGeriYukle(bolum)
  }, [bolum])
  useEffect(() => {
    if (onceki.current === bolum) return
    onceki.current = bolum
    dispatchEvent(new HashChangeEvent("hashchange"))
  }, [bolum])
}

export function Uygulama() {
  const { bolum, acilan, giris } = useBolum()
  useGecis(bolum)
  const Gecici = KALICI.includes(bolum) ? null : SAYFA[bolum]
  return (
    <>
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: SEMBOLLER }}
      />
      {acilan.map(b => {
        const Sayfa = SAYFA[b]
        return (
          <Activity key={b} mode={b === bolum ? "visible" : "hidden"}>
            <div className={"bolum b-" + b}>
              <Suspense fallback={null}>
                <Sayfa />
              </Suspense>
            </div>
          </Activity>
        )
      })}
      {Gecici && (
        <div key={giris} className={"bolum b-" + bolum}>
          <Suspense fallback={null}>
            <Gecici />
          </Suspense>
        </div>
      )}
      <BolumCubugu secili={bolum} />
      <GeriBildirimKarti />
      <TipKutu />
    </>
  )
}
