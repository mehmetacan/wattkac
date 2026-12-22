// Uygulama penceresinde arama kutusu. Odaklanınca kutu pencerenin üstüne kaydırılır (klavye açıkken listeyi görmek için).
import type { RefObject } from "react"
import { U } from "@/components/simge"
import { M, degisti, useHarita } from "../cekirdek/depo"

const KAYDIR_BEKLE_MS = 50

export function UygulamaArama({ kutu }: { kutu: RefObject<HTMLDivElement | null> }) {
  const q = useHarita(() => M.mbq)
  return (
    <div className="mbqw" id="mfs-mw">
      <U id="s-ara" />
      <input
        className="mbq"
        id="mfs-mq"
        type="search"
        placeholder="Uygulama ara"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-label="Uygulama ara"
        value={q}
        onChange={e => {
          M.mbq = e.target.value
          degisti()
        }}
        onFocus={e => {
          M.mbAra = true
          degisti()
          const sarici = e.currentTarget.parentElement
          setTimeout(() => {
            if (kutu.current && sarici) kutu.current.scrollTop = sarici.offsetTop - 2
          }, KAYDIR_BEKLE_MS)
        }}
        onBlur={() =>
          setTimeout(() => {
            if (document.activeElement?.id === "mfs-mq") return
            M.mbAra = false
            degisti()
          }, 0)
        }
      />
    </div>
  )
}
