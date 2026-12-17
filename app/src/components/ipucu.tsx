// Bilgi kutusu (ⓘ): düğmenin hemen altında (yer yoksa üstünde) açılır; aynı düğme, dışarı dokunmak, kaydırma ya da Esc kapatır.
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react"
import { safeUrl } from "@/lib/metin"
import { an } from "@/lib/olay"

type Ipucu = {
  b: HTMLElement | null
  metin: string
  link: string
  linkAd: string
  kk: string
}
export const TIP: Ipucu = { b: null, metin: "", link: "", linkAd: "", kk: "" }

let surum = 0
const dinleyen = new Set<() => void>()
const bildir = () => {
  surum++
  for (const f of dinleyen) f()
}
const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}

export function closeTip(odakla?: boolean) {
  const b = TIP.b
  if (!b) return
  TIP.b = null
  bildir()
  if (odakla && b.isConnected) b.focus()
}
function openTip(b: HTMLElement, metin: string, link = "", linkAd = "", kk = "") {
  if (TIP.b === b) return closeTip()
  Object.assign(TIP, { b, metin, link, linkAd, kk })
  bildir()
}

type DugmeOz = {
  cls: string
  tip: string
  link?: string
  kk?: string
  label?: string
  linkAd?: string
  children: ReactNode
}
export function TipDugme({ cls, tip, link, kk, label, linkAd, children }: DugmeOz) {
  return (
    <button
      type="button"
      className={cls}
      aria-expanded={false}
      aria-controls="tip"
      aria-label={label}
      onClick={e => {
        e.stopPropagation()
        openTip(e.currentTarget, tip, link ? safeUrl(link) : "", linkAd, kk)
      }}
    >
      {children}
    </button>
  )
}

const KENAR = 12
/** Kutuyu düğmenin altına (sığmazsa üstüne), ekran içinde kalacak biçimde yerleştirir. */
function yerlestir(el: HTMLElement, b: HTMLElement) {
  const r = b.getBoundingClientRect()
  const w = el.offsetWidth
  const h = el.offsetHeight
  const x = Math.min(innerWidth - w - KENAR, Math.max(KENAR, r.left + r.width / 2 - w / 2))
  let y = r.bottom + 4
  if (y + h > innerHeight - KENAR) y = Math.max(KENAR, r.top - h - 4)
  el.style.left = x + "px"
  el.style.top = y + "px"
}

export function TipKutu() {
  useSyncExternalStore(abone, () => surum)
  const ref = useRef<HTMLDivElement>(null)
  const b = TIP.b
  useLayoutEffect(() => {
    for (const x of document.querySelectorAll("[aria-controls=tip]")) x.setAttribute("aria-expanded", String(x === b))
    if (ref.current && b) yerlestir(ref.current, b)
  }, [b])
  if (!b) return null
  return (
    <div className="tip" id="tip" role="dialog" aria-label="Bilgi" ref={ref} onClick={e => e.stopPropagation()}>
      <p>{TIP.metin}</p>
      {TIP.link && (
        <a href={TIP.link} target="_blank" rel="noopener nofollow" onClick={() => TIP.kk && an("kampanya", TIP.kk)}>
          {TIP.linkAd || "Resmi sayfa"} ↗
        </a>
      )}
    </div>
  )
}
