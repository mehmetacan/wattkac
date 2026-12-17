// "Geri bildirimin çözüldü" kartı: sayfa açılınca ve çözüldü bildirimine dokunulunca (#gb=…) bu cihazdan gönderilenler sorulur
import { useEffect, useState } from "react"
import { an } from "@/lib/olay"
import { gbKontrol } from "@/lib/gb"

export function GeriBildirimKarti() {
  const [k, setK] = useState<{ yanit: string; not: string } | null>(null)
  useEffect(() => {
    const bak = () =>
      gbKontrol().then(x => {
        if (x) {
          setK(x)
          an("geri_bildirim", "yanıt görüldü")
        }
      })
    bak()
    const hc = () => {
      if (/(^#|&)gb=/.test(location.hash)) bak()
    }
    addEventListener("hashchange", hc)
    return () => removeEventListener("hashchange", hc)
  }, [])
  if (!k) return null
  return (
    <div className="gbk" id="gbk" role="status" aria-live="polite">
      <span className="gi" aria-hidden="true">
        ✅
      </span>
      <p>
        <b>Geri bildirimin çözüldü</b>
        <span id="gbk-t">{k.yanit}</span>
        <small id="gbk-m">{k.not}</small>
      </p>
      <button type="button" className="x" id="gbk-x" aria-label="Kapat" onClick={() => setK(null)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <use href="#c-x" />
        </svg>
      </button>
    </div>
  )
}
