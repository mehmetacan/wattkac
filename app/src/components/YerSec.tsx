import { useEffect, useMemo, useRef, useState } from "react"
import { Briefcase, House, LocateFixed, MapPin, School, Search, Star, X } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { AramaPenceresi, acan } from "@/components/yerli"
import { fold, type Yer } from "@/motor/veri"
import { cn } from "@/lib/utils"
import { cizgiyeUzaklik, photonAra, seyrelt } from "@/lib/yerAra"
import { useKayitli, type KTur } from "@/lib/kayitliYer"

export const KAY_IKON: Record<KTur, typeof House> = {
  ev: House,
  is: Briefcase,
  okul: School,
  diger: Star,
}

// Yer seçici: il/ilçe listesi anında (şehir merkezi); adres, işyeri, havalimanı vb. tarayıcıdan Photon'a (lib/yerAra).
// ref: kullanıcının konumu — "stadyum" gibi yer adı olmadan yazılan türde yakındakiler öne gelir.
// koridor (ara durak): bilinen noktalardan geçen çizgi — sonuçlar bu yolun çevresinden gelir ve yola yakınlığa göre sıralanır
export function YerSec({
  deger,
  yerler,
  yerTutucu,
  konumum,
  nokta,
  sec,
  temizle,
  ilkAcik,
  koridor,
  ref,
  kayitli = true,
  baslik: baslikV,
  ikon,
  konumSec,
}: {
  deger: Yer | null
  yerler: Yer[]
  yerTutucu: string
  konumum?: boolean
  nokta: "bas" | "son" | "ara"
  sec: (y: Yer | null) => void
  temizle?: () => void
  ilkAcik?: boolean
  koridor?: [number, number][] | null
  ref?: { lat: number; lon: number } | null
  kayitli?: boolean
  baslik?: string
  ikon?: React.ReactNode
  konumSec?: boolean // konumSec: listede "Konumum" seçeneği (boşken "Konumum" yazmaz). ikon: soldaki nokta yerine. kayitli: Ev / İşyeri / Okul listede (profilde yer seçerken gösterilmez)
}) {
  const kay = useKayitli().filter(() => kayitli)
  // ilkAcik: yeni eklenen ara durakta arama penceresi hemen açılır
  const [acik, setAcik] = useState(!!ilkAcik),
    [q, setQ] = useState(""),
    [uzak, setUzak] = useState<Yer[]>([]),
    zaman = useRef(0)
  const yerel = useMemo(() => {
    const w = fold(q.trim())
    if (w.length < 2) return []
    const l = yerler.filter(y => fold(y.ad).startsWith(w))
    if (koridor && koridor.length > 1) {
      const k = seyrelt(koridor)
      return l
        .map(y => [y, cizgiyeUzaklik(y, k)] as const)
        .toSorted((a, b) => a[1] - b[1])
        .slice(0, 6)
        .map(x => x[0])
    }
    return l.toSorted((a, b) => (a.tur === "İl" ? 0 : 1) - (b.tur === "İl" ? 0 : 1)).slice(0, 6)
  }, [q, yerler, koridor])
  const korAnah = koridor ? koridor.map(p => p.join(",")).join(";") : ""
  useEffect(() => {
    clearTimeout(zaman.current)
    setUzak([])
    if (q.trim().length < 3) return
    const ac = new AbortController()
    const sinyal = AbortSignal.any([ac.signal, AbortSignal.timeout(8000)]),
      soz = q.trim(),
      kor = koridor && koridor.length ? koridor : null
    const gecerli = (l: unknown) =>
      Array.isArray(l)
        ? (l as Yer[]).filter(y => y && typeof y.ad === "string" && Number.isFinite(y.lat) && Number.isFinite(y.lon))
        : null
    const bul = () => photonAra(soz, kor ? { koridor: kor } : { ref }, sinyal)
    zaman.current = window.setTimeout(
      () =>
        bul()
          .then(l => {
            const g = gecerli(l)
            if (g && !ac.signal.aborted) setUzak(g.slice(0, 6))
          })
          .catch(() => {}),
      300,
    )
    return () => {
      clearTimeout(zaman.current)
      ac.abort()
    }
  }, [q, korAnah]) // eslint-disable-line react-hooks/exhaustive-deps
  const ad = deger ? deger.ad : konumum ? "Konumum" : ""
  const fq = fold(q.trim()),
    kayEs = fq ? kay.filter(k => fold(k.ad).startsWith(fq)) : []
  const liste = [...yerel, ...uzak.filter(u => !yerel.some(y => y.ad === u.ad))]
  const kaySec = (k: (typeof kay)[number]) => {
    sec({ ad: k.ad, alt: k.alt, tur: "Kayıtlı yer", lat: k.lat, lon: k.lon })
    kapat()
  }
  const kayOge = (k: (typeof kay)[number]) => {
    const Ik = KAY_IKON[k.tur]
    return (
      <CommandItem key={k.id} value={"kay-" + k.id} onSelect={() => kaySec(k)}>
        <Ik className="text-gold" aria-hidden="true" />
        <span className="truncate">{k.ad}</span>
        {k.alt && <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground">{k.alt}</span>}
      </CommandItem>
    )
  }
  const kapat = () => {
    setAcik(false)
    setQ("")
  }
  const baslik = baslikV || (nokta === "bas" ? "Nereden?" : nokta === "son" ? "Nereye?" : "Ara durak")
  return (
    <div className="flex items-center gap-3">
      {ikon ?? (
        <span
          aria-hidden="true"
          className={cn(
            "size-3 shrink-0 rounded-full border-[3px]",
            nokta === "bas" && "border-gold bg-card",
            nokta === "son" && "rounded-[3px] border-foreground bg-foreground",
            nokta === "ara" && "border-muted-foreground bg-card",
          )}
        />
      )}
      <button
        type="button"
        aria-label={ad.startsWith(baslik + " ") ? ad : `${baslik} ${ad || "seçilmedi"}`}
        onClick={acan(() => setAcik(true))}
        className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-secondary px-3.5 text-left text-[15px]"
      >
        {deger || konumum ? (
          <span className="truncate font-medium">{ad}</span>
        ) : (
          <span className="text-muted-foreground">{yerTutucu}</span>
        )}
      </button>
      {temizle && (
        <button
          type="button"
          className="wk-ikon -ml-1"
          aria-label={
            deger
              ? `${deger.ad.startsWith(baslik + " ") ? deger.ad : `${baslik}: ${deger.ad}`} kaldır`
              : `Boş ${baslik.toLocaleLowerCase("tr")} kaldır`
          }
          onClick={temizle}
        >
          <X aria-hidden="true" />
        </button>
      )}
      <AramaPenceresi acik={acik} kapat={kapat} baslik={baslik}>
        <Command shouldFilter={false} className="bg-card">
          <CommandInput
            placeholder="Adres, yer, il, ilçe"
            value={q}
            onValueChange={setQ}
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <CommandList>
            {(konumum || konumSec) && !q && (
              <CommandGroup>
                <CommandItem
                  onSelect={() => {
                    sec(null)
                    kapat()
                  }}
                >
                  <LocateFixed className="text-gold" aria-hidden="true" />
                  Konumum
                  <span className="ml-auto text-xs text-muted-foreground">Şu an bulunduğun yer</span>
                </CommandItem>
              </CommandGroup>
            )}
            {!q && kay.length > 0 && <CommandGroup heading="Kayıtlı yerlerim">{kay.map(kayOge)}</CommandGroup>}
            {kayEs.length > 0 && <CommandGroup>{kayEs.map(kayOge)}</CommandGroup>}
            {q.trim().length >= 2 && !liste.length && !kayEs.length && <CommandEmpty>Yer bulunamadı</CommandEmpty>}
            {liste.length > 0 && (
              <CommandGroup>
                {liste.map((y, i) => (
                  <CommandItem
                    key={y.ad + i}
                    value={y.ad + i}
                    onSelect={() => {
                      sec(y)
                      kapat()
                    }}
                  >
                    <MapPin className="text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{y.ad}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      {[y.tur, y.alt].filter(Boolean).join(" · ")}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {!q && !konumum && !konumSec && !kay.length && (
              <p className="flex items-center gap-2 px-3 py-6 text-sm text-muted-foreground">
                <Search className="size-4" aria-hidden="true" />
                Bir yer yaz
              </p>
            )}
          </CommandList>
        </Command>
      </AramaPenceresi>
    </div>
  )
}
