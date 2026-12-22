// Arama penceresinin kutusu ve seçenek listesi (araç ve yer seçimi): odak hep kutuda kalır, ok tuşları seçeneklerde gezer,
// Enter etkin (yoksa ilk) seçeneği seçer. Her harfte liste başa döner.
import { createContext, use, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { U } from "@/components/simge"

/** Ok tuşlarıyla gelinen seçeneğin kimliği. */
const Etkin = createContext("")

const YON: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 }

type Oz = { q: string; setQ: (q: string) => void; yerTutucu: string; children: ReactNode }

export function AramaListesi({ q, setQ, yerTutucu, children }: Oz) {
  const liste = useRef<HTMLDivElement>(null)
  const [etkin, setEtkin] = useState("")
  const id = useId()
  const tus = (e: KeyboardEvent) => {
    const l = [...(liste.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])]
    const yon = YON[e.key]
    if (!l.length || e.nativeEvent.isComposing || (!yon && e.key !== "Enter")) return
    e.preventDefault()
    const i = l.findIndex(o => o.id === etkin)
    if (!yon) return l[Math.max(0, i)].click()
    const o = l[((i < 0 && yon < 0 ? 0 : i) + yon + l.length) % l.length]
    setEtkin(o.id)
    o.scrollIntoView({ block: "nearest" })
  }
  return (
    <div className="flex h-full flex-col">
      <label className="wk-arakutu">
        <U id="s-ara" />
        <input
          role="combobox"
          aria-label={yerTutucu}
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={id}
          aria-activedescendant={etkin || undefined}
          placeholder={yerTutucu}
          value={q}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          onKeyDown={tus}
          onChange={e => {
            setQ(e.target.value)
            setEtkin("")
            liste.current?.scrollTo(0, 0)
          }}
        />
      </label>
      <div
        ref={liste}
        id={id}
        role="listbox"
        aria-label="Seçenekler"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(12px,env(safe-area-inset-bottom))]"
      >
        <Etkin value={etkin}>{children}</Etkin>
      </div>
    </div>
  )
}

export function Grup({ baslik, children }: { baslik?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={baslik}>
      {baslik && <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{baslik}</div>}
      {children}
    </div>
  )
}

export function Oge({ sec, children }: { sec: () => void; children: ReactNode }) {
  const id = useId()
  return (
    <button
      type="button"
      role="option"
      id={id}
      tabIndex={-1}
      aria-selected={use(Etkin) === id}
      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted aria-selected:bg-muted [&_svg]:size-4 [&_svg]:shrink-0"
      onClick={sec}
    >
      {children}
    </button>
  )
}

export const Bulunamadi = ({ children }: { children: ReactNode }) => (
  <p className="py-6 text-center text-sm">{children}</p>
)
