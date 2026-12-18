// Navigasyon uygulamaları (Google, Apple, Yandex; Android'de telefondaki diğerleri): bir noktaya yol tarifi.
import type { ReactNode } from "react"

export type Hedef = { lat: number; lon: number; ad: string }

type Secenek = {
  ad: string
  renk: string
  simge: ReactNode
  url: string
  alt?: string
  k: string
}
const AppleSimge = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path
      d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"
      fill="#fff"
    />
  </svg>
)
/** Navigasyon uygulamaları; Android'de "geo:" bağlantısı telefondaki uygulamaları listeler. */
function secenekler(h: Hedef): Secenek[] {
  const ll = `${h.lat},${h.lon}`
  const ua = navigator.userAgent
  const l: Secenek[] = [
    {
      ad: "Google Haritalar",
      renk: "#1A73E8",
      simge: "G",
      url: `https://www.google.com/maps/dir/?api=1&destination=${ll}`,
      k: "google",
    },
  ]
  if (/iPhone|iPad|iPod|Macintosh/i.test(ua))
    l.push({
      ad: "Apple Haritalar",
      renk: "#111827",
      simge: AppleSimge,
      url: `https://maps.apple.com/?daddr=${ll}&dirflg=d`,
      k: "apple",
    })
  l.push({
    ad: "Yandex Navigasyon",
    renk: "#FC3F1D",
    simge: "Y",
    url: `https://yandex.com.tr/maps/?rtext=~${ll}&rtt=auto`,
    k: "yandex",
  })
  if (/Android/i.test(ua))
    l.push({
      ad: "Diğer navigasyon uygulamaları",
      renk: "#0E7490",
      simge: "…",
      url: `geo:${ll}?q=${ll}(${encodeURIComponent(h.ad)})`,
      alt: "Telefondaki uygulamalardan seç",
      k: "diger",
    })
  return l
}

/** Uygulama bağlantıları; seçilince `secildi` uygulamanın kısa adıyla çağrılır. */
export function NavUygulamalari({ hedef, secildi }: { hedef: Hedef; secildi: (k: string) => void }) {
  return secenekler(hedef).map(x => (
    <a
      key={x.k}
      className="dir"
      href={x.url}
      {...(x.url.startsWith("geo:") ? {} : { target: "_blank", rel: "noopener" })}
      onClick={() => secildi(x.k)}
    >
      <i style={{ background: x.renk }} aria-hidden="true">
        {x.simge}
      </i>
      <span>
        {x.ad}
        {x.alt && <small>{x.alt}</small>}
      </span>
    </a>
  ))
}
