import { useEffect, useMemo, useRef, useState } from "react"
import { LocateFixed, MapPin, Search, X } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { AramaPenceresi, acan } from "@/components/yerli"
import { fold, type Yer } from "@/motor/veri"
import { cn } from "@/lib/utils"
import { cizgiyeUzaklik, koridoraGore, photonAra, seyrelt } from "@/lib/yerAra"

// Yer seçici: il/ilçe listesi anında; adres, işyeri, havalimanı vb. /api/yer'den (olmazsa tarayıcıdan Photon).
// koridor (ara durak): bilinen noktalardan geçen çizgi — sonuçlar bu yolun çevresinden gelir ve yola yakınlığa göre sıralanır
export function YerSec({ deger, yerler, yerTutucu, konumum, nokta, sec, temizle, ilkAcik, koridor }: {
  deger: Yer | null; yerler: Yer[]; yerTutucu: string; konumum?: boolean; nokta: "bas" | "son" | "ara"
  sec: (y: Yer | null) => void; temizle?: () => void; ilkAcik?: boolean; koridor?: [number, number][] | null
}) {
  // ilkAcik: yeni eklenen ara durakta arama penceresi hemen açılır
  const [acik, setAcik] = useState(!!ilkAcik), [q, setQ] = useState(""), [uzak, setUzak] = useState<Yer[]>([]), zaman = useRef(0)
  const yerel = useMemo(() => {
    const w = fold(q.trim()); if (w.length < 2) return []
    const l = yerler.filter(y => fold(y.ad).startsWith(w))
    if (koridor && koridor.length > 1) { const k = seyrelt(koridor); return l.map(y => [y, cizgiyeUzaklik(y, k)] as const).sort((a, b) => a[1] - b[1]).slice(0, 6).map(x => x[0]) }
    return l.sort((a, b) => (a.tur === "İl" ? 0 : 1) - (b.tur === "İl" ? 0 : 1)).slice(0, 6)
  }, [q, yerler, koridor])
  const korAnah = koridor ? koridor.map(p => p.join(",")).join(";") : ""
  useEffect(() => {
    clearTimeout(zaman.current); setUzak([])
    if (q.trim().length < 3) return
    const ac = new AbortController()
    const sinyal = AbortSignal.any([ac.signal, AbortSignal.timeout(8000)]), soz = q.trim(), kor = koridor && koridor.length ? koridor : null
    const gecerli = (l: unknown) => Array.isArray(l) ? (l as Yer[]).filter(y => y && typeof y.ad === "string" && Number.isFinite(y.lat) && Number.isFinite(y.lon)) : null
    // Yol boyu arama doğrudan Photon'a (kutu sınırlı); diğerleri önce kendi hizmetimiz
    const bul = () => kor ? photonAra(soz, { koridor: kor }, sinyal)
      : fetch(`/api/yer?q=${encodeURIComponent(soz)}`, { signal: sinyal }).then(r => r.ok ? r.json() : null).catch(() => null)
        .then(j => j && j.ok && Array.isArray(j.l) ? j.l : sinyal.aborted ? null : photonAra(soz, {}, sinyal))
    zaman.current = window.setTimeout(() => bul().then(l => { const g = gecerli(l); if (g && !ac.signal.aborted) setUzak((kor ? koridoraGore(g, kor, false) : g).slice(0, 6)) }).catch(() => {}), 300)
    return () => { clearTimeout(zaman.current); ac.abort() }
  }, [q, korAnah]) // eslint-disable-line react-hooks/exhaustive-deps
  const ad = deger ? deger.ad : konumum ? "Konumum" : ""
  const liste = [...yerel, ...uzak.filter(u => !yerel.some(y => y.ad === u.ad))]
  const kapat = () => { setAcik(false); setQ("") }
  const baslik = nokta === "bas" ? "Nereden?" : nokta === "son" ? "Nereye?" : "Ara durak"
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className={cn("size-3 shrink-0 rounded-full border-[3px]", nokta === "bas" && "border-gold bg-card", nokta === "son" && "rounded-[3px] border-foreground bg-foreground", nokta === "ara" && "border-muted-foreground bg-card")} />
      <button type="button" aria-label={`${baslik} ${ad || "seçilmedi"}`} onClick={acan(() => setAcik(true))}
        className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-secondary px-3.5 text-left text-[15px]">
        {deger || konumum ? <span className="truncate font-medium">{ad}</span> : <span className="text-muted-foreground">{yerTutucu}</span>}
      </button>
      {temizle && <button type="button" className="wk-ikon -ml-1" aria-label={deger ? `${baslik}: ${deger.ad} kaldır` : `Boş ${baslik.toLocaleLowerCase("tr")} kaldır`} onClick={temizle}><X aria-hidden="true" /></button>}
      <AramaPenceresi acik={acik} kapat={kapat} baslik={baslik}>
        <Command shouldFilter={false} className="bg-card">
          <CommandInput placeholder="Adres, yer, il, ilçe" value={q} onValueChange={setQ} enterKeyHint="search" autoCorrect="off" autoCapitalize="none" spellCheck={false} />
          <CommandList>
            {konumum && !q && <CommandGroup><CommandItem onSelect={() => { sec(null); kapat() }}><LocateFixed className="text-gold" aria-hidden="true" />Konumum<span className="ml-auto text-xs text-muted-foreground">Şu an bulunduğun yer</span></CommandItem></CommandGroup>}
            {q.trim().length >= 2 && !liste.length && <CommandEmpty>Yer bulunamadı</CommandEmpty>}
            {liste.length > 0 && (
              <CommandGroup>
                {liste.map((y, i) => (
                  <CommandItem key={y.ad + i} value={y.ad + i} onSelect={() => { sec(y); kapat() }}>
                    <MapPin className="text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{y.ad}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">{[y.tur, y.alt].filter(Boolean).join(" · ")}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!q && !konumum && <p className="flex items-center gap-2 px-3 py-6 text-sm text-muted-foreground"><Search className="size-4" aria-hidden="true" />Bir yer yaz</p>}
          </CommandList>
        </Command>
      </AramaPenceresi>
    </div>
  )
}
