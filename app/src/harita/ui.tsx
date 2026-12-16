// Ortak küçük parçalar: simge (<use>), bilgi kutusu (ⓘ) ve dış bağlantı sayımı
import { useLayoutEffect, useRef, useSyncExternalStore } from "react"
import type { ReactNode } from "react"
import { an } from "@/lib/olay"

export const U = ({ id }: { id: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><use href={"#" + id} /></svg>
export const IC = {
  banka: <U id="c-kart" />, ag: <U id="c-yuzde" />, uygulama: <U id="c-uyg" />, saat: <U id="c-saat" />, geri: <U id="c-geri" />,
  x: <U id="c-x" />, mesaj: <U id="c-mesaj" />, bilgi: <U id="c-bilgi" />,
} as const

/* Bilgi kutusu: düğmenin hemen altında (yer yoksa üstünde) açılır; aynı düğme, dışarı dokunmak, kaydırma ya da Esc kapatır */
export const TIP = { b: null as HTMLElement | null, metin: "", link: "", linkAd: "", kk: "" }
// Bilgi kutusunun kendi durumu: harita motoruna bağlı değil (kampanyalar sayfası da kullanır)
let tipSurum = 0
const tipDinleyen = new Set<() => void>()
const degisti = () => { tipSurum++; tipDinleyen.forEach(f => f()) }
const tipAbone = (f: () => void) => { tipDinleyen.add(f); return () => { tipDinleyen.delete(f) } }
export function closeTip(focus?: boolean) {
  const b = TIP.b; if (!b) return
  TIP.b = null; degisti()
  if (focus && b.isConnected) b.focus()
}
export function openTip(b: HTMLElement, metin: string, link = "", linkAd = "", kk = "") {
  if (TIP.b === b) return closeTip()
  Object.assign(TIP, { b, metin, link, linkAd, kk }); degisti()
}
export function TipDugme({ cls, tip, link, kk, label, linkAd, children }: { cls: string; tip: string; link?: string; kk?: string; label?: string; linkAd?: string; children: ReactNode }) {
  return (
    <button type="button" className={cls} aria-expanded={false} aria-controls="tip" aria-label={label}
      onClick={e => { e.stopPropagation(); openTip(e.currentTarget, tip, link ? (/^https?:\/\//i.test(link) ? link : "#") : "", linkAd, kk) }}>{children}</button>
  )
}
export function TipKutu() {
  useSyncExternalStore(tipAbone, () => tipSurum)
  const ref = useRef<HTMLDivElement>(null), b = TIP.b
  useLayoutEffect(() => {
    document.querySelectorAll("[aria-controls=tip]").forEach(x => x.setAttribute("aria-expanded", String(x === TIP.b)))
    const el = ref.current; if (!el || !b) return
    const r = b.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight
    const x = Math.min(innerWidth - w - 12, Math.max(12, r.left + r.width / 2 - w / 2))
    let y = r.bottom + 4; if (y + h > innerHeight - 12) y = Math.max(12, r.top - h - 4)
    el.style.left = x + "px"; el.style.top = y + "px"
  })
  if (!b) return null
  return (
    <div className="tip" id="tip" role="dialog" aria-label="Bilgi" ref={ref} onClick={e => e.stopPropagation()}>
      <p>{TIP.metin}</p>
      {TIP.link && <a href={TIP.link} target="_blank" rel="noopener nofollow" onClick={() => TIP.kk && an("kampanya", TIP.kk)}>{TIP.linkAd || "Resmi sayfa"} ↗</a>}
    </div>
  )
}
