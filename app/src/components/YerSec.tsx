// Yer seçici: il/ilçe listesi anında (şehir merkezi); adres, işyeri, havalimanı vb. tarayıcıdan Photon'a (lib/yerAra).
import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react"
import { Briefcase, House, LocateFixed, MapPin, School, Search, Star } from "lucide-react"
import { IC } from "@/components/simge"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { AramaPenceresi, acan } from "@/components/yerli"
import { fold, type Yer } from "@/motor/veri"
import { cn } from "@/lib/utils"
import { cizgiyeUzaklik, photonAra, seyrelt } from "@/lib/yerAra"
import { useKayitli, type KTur, type KYer } from "@/lib/kayitliYer"

export const KAY_IKON: Record<KTur, typeof House> = {
  ev: House,
  is: Briefcase,
  okul: School,
  diger: Star,
}

type Nokta = "bas" | "son" | "ara"
type Koridor = [number, number][] | null | undefined
const EN_COK = 6
const ARAMA_BEKLE_MS = 300
const ARAMA_SURE_MS = 8000

const ilSonra = (y: Yer) => (y.tur === "İl" ? 0 : 1)

/** İl / ilçe adının başıyla eşleşenler: koridorda yola yakın olan, yoksa il önce. */
function yerelEslesme(q: string, yerler: Yer[], koridor: Koridor) {
  const w = fold(q.trim())
  if (w.length < 2) return []
  const l = yerler.filter(y => fold(y.ad).startsWith(w))
  if (koridor && koridor.length > 1) {
    const k = seyrelt(koridor)
    return l
      .map(y => [y, cizgiyeUzaklik(y, k)] as const)
      .toSorted((a, b) => a[1] - b[1])
      .slice(0, EN_COK)
      .map(x => x[0])
  }
  return l.toSorted((a, b) => ilSonra(a) - ilSonra(b)).slice(0, EN_COK)
}

/**
 * Photon araması (en az 3 harf, yazma durunca): koridor varsa sonuçlar yolun çevresinden, yoksa ref yakınından.
 * Sonuç, arandığı metin ve koridorla saklanır; metin değişince eski sonuç gösterilmez.
 */
function useUzakArama(q: string, koridor: Koridor, ref: { lat: number; lon: number } | null | undefined) {
  const soz = q.trim()
  const anahtar = soz + "|" + (koridor ? koridor.map(p => p.join(",")).join(";") : "")
  const [sonuc, setSonuc] = useState<{ k: string; l: Yer[] }>({ k: "", l: [] })
  const ara = useEffectEvent((signal: AbortSignal) => photonAra(soz, koridor?.length ? { koridor } : { ref }, signal))
  useEffect(() => {
    if (soz.length < 3) return
    const ac = new AbortController()
    const sinyal = AbortSignal.any([ac.signal, AbortSignal.timeout(ARAMA_SURE_MS)])
    const t = setTimeout(() => {
      ara(sinyal)
        .then(l => {
          if (l && !ac.signal.aborted) setSonuc({ k: anahtar, l: l.slice(0, EN_COK) })
        })
        .catch(() => undefined)
    }, ARAMA_BEKLE_MS)
    return () => {
      clearTimeout(t)
      ac.abort()
    }
  }, [anahtar, soz])
  return sonuc.k === anahtar ? sonuc.l : []
}

const varsayilanBaslik = (nokta: Nokta) => {
  if (nokta === "bas") return "Nereden?"
  return nokta === "son" ? "Nereye?" : "Ara durak"
}

/** Soldaki nokta: başlangıç sarı halka, varış dolu kare, ara durak gri halka. */
const NoktaSimgesi = ({ nokta }: { nokta: Nokta }) => (
  <span
    aria-hidden="true"
    className={cn(
      "size-3 shrink-0 rounded-full border-[3px]",
      nokta === "bas" && "border-gold bg-card",
      nokta === "son" && "rounded-[3px] border-foreground bg-foreground",
      nokta === "ara" && "border-muted-foreground bg-card",
    )}
  />
)

/** Ad zaten başlıkla başlıyorsa ("Ara durak 2") başlık tekrarlanmaz. */
const basliklaAd = (baslik: string, ad: string, ayrac = " ") => (ad.startsWith(baslik + " ") ? ad : baslik + ayrac + ad)

function KayitliOge({ k, sec }: { k: KYer; sec: (k: KYer) => void }) {
  const Ik = KAY_IKON[k.tur]
  return (
    <CommandItem value={"kay-" + k.id} onSelect={() => sec(k)}>
      <Ik className="text-gold" aria-hidden="true" />
      <span className="truncate">{k.ad}</span>
      {k.alt && <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground">{k.alt}</span>}
    </CommandItem>
  )
}

function KonumumOgesi({ sec }: { sec: () => void }) {
  return (
    <CommandGroup>
      <CommandItem onSelect={sec}>
        <LocateFixed className="text-gold" aria-hidden="true" />
        Konumum
        <span className="ml-auto text-xs text-muted-foreground">Şu an bulunduğun yer</span>
      </CommandItem>
    </CommandGroup>
  )
}

function Sonuclar({ liste, sec }: { liste: Yer[]; sec: (y: Yer) => void }) {
  if (!liste.length) return null
  return (
    <CommandGroup>
      {liste.map(y => (
        <CommandItem key={`${y.ad}|${y.lat}|${y.lon}`} value={`${y.ad}|${y.lat}|${y.lon}`} onSelect={() => sec(y)}>
          <MapPin className="text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{y.ad}</span>
          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
            {[y.tur, y.alt].filter(Boolean).join(" · ")}
          </span>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}

type ListeOz = {
  q: string
  liste: Yer[]
  kay: KYer[]
  konumlu: boolean
  sec: (y: Yer | null) => void
}

/** Boşken bütün kayıtlı yerler, yazınca adının başı eşleşenler. */
function KayitliYerler({ q, kay, sec }: { q: string; kay: KYer[]; sec: (y: Yer) => void }) {
  const fq = fold(q.trim())
  const l = q ? kay.filter(k => fq && fold(k.ad).startsWith(fq)) : kay
  if (!l.length) return null
  const kaySec = (k: KYer) => sec({ ad: k.ad, alt: k.alt, tur: "Kayıtlı yer", lat: k.lat, lon: k.lon })
  return (
    <CommandGroup heading={q ? undefined : "Kayıtlı yerlerim"}>
      {l.map(k => (
        <KayitliOge key={k.id} k={k} sec={kaySec} />
      ))}
    </CommandGroup>
  )
}

const BirYerYaz = () => (
  <p className="flex items-center gap-2 px-3 py-6 text-sm text-muted-foreground">
    <Search className="size-4" aria-hidden="true" />
    Bir yer yaz
  </p>
)

/** Arama penceresinin içeriği: boşken Konumum ve kayıtlı yerler, yazınca eşleşen kayıtlı yerler ve sonuçlar. */
function AramaListesi({ q, liste, kay, konumlu, sec }: ListeOz) {
  const fq = fold(q.trim())
  const bulunamadi = fq.length >= 2 && !liste.length && !kay.some(k => fold(k.ad).startsWith(fq))
  return (
    <CommandList>
      {konumlu && !q && <KonumumOgesi sec={() => sec(null)} />}
      <KayitliYerler q={q} kay={kay} sec={sec} />
      {bulunamadi && <CommandEmpty>Yer bulunamadı</CommandEmpty>}
      <Sonuclar liste={liste} sec={sec} />
      {!q && !konumlu && !kay.length && <BirYerYaz />}
    </CommandList>
  )
}

type Oz = {
  deger: Yer | null
  yerler: Yer[]
  yerTutucu: string
  /** Seçilmemişken "Konumum" yazılır ve listede Konumum seçeneği olur. */
  konumum?: boolean
  nokta: Nokta
  sec: (y: Yer | null) => void
  temizle?: () => void
  /** Yeni eklenen ara durakta arama penceresi hemen açılır. */
  ilkAcik?: boolean
  /** Ara durak: bilinen noktalardan geçen çizgi; sonuçlar bu yolun çevresinden gelir, yola yakınlığa göre sıralanır. */
  koridor?: [number, number][] | null
  /** Kullanıcının konumu: yer adı olmadan yazılan türde ("stadyum") yakındakiler öne gelir. */
  ref?: { lat: number; lon: number } | null
  /** Ev / İşyeri / Okul listede (profilde yer seçerken gösterilmez). */
  kayitli?: boolean
  baslik?: string
  /** Soldaki nokta yerine. */
  ikon?: ReactNode
  /** Listede "Konumum" seçeneği (boşken "Konumum" yazmaz). */
  konumSec?: boolean
}

type AlanOz = { baslik: string; ad: string; yerTutucu: string; deger: Yer | null; temizle?: () => void; ac: () => void }

/** Seçili yeri gösteren düğme ve (varsa) kaldırma düğmesi. */
function YerAlani({ baslik, ad, yerTutucu, deger, temizle, ac }: AlanOz) {
  return (
    <>
      <button
        type="button"
        aria-label={basliklaAd(baslik, ad || "seçilmedi")}
        onClick={acan(ac)}
        className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-secondary px-3.5 text-left text-[15px]"
      >
        {ad ? (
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
            deger ? `${basliklaAd(baslik, deger.ad, ": ")} kaldır` : `Boş ${baslik.toLocaleLowerCase("tr")} kaldır`
          }
          onClick={temizle}
        >
          {IC.x}
        </button>
      )}
    </>
  )
}

/** Yer seçme alanı: düğmeye dokununca arama penceresi açılır. */
export function YerSec({ deger, yerler, yerTutucu, konumum, nokta, sec, temizle, ilkAcik, ...o }: Oz) {
  const kayitlar = useKayitli()
  const kay = o.kayitli === false ? [] : kayitlar
  const [acik, setAcik] = useState(!!ilkAcik)
  const [q, setQ] = useState("")
  const yerel = useMemo(() => yerelEslesme(q, yerler, o.koridor), [q, yerler, o.koridor])
  const uzak = useUzakArama(q, o.koridor, o.ref)
  const liste = [...yerel, ...uzak.filter(u => !yerel.some(y => y.ad === u.ad))]
  const kapat = () => {
    setAcik(false)
    setQ("")
  }
  const baslik = o.baslik || varsayilanBaslik(nokta)
  const ad = deger?.ad || (konumum ? "Konumum" : "")
  return (
    <div className="flex items-center gap-3">
      {o.ikon ?? <NoktaSimgesi nokta={nokta} />}
      <YerAlani
        baslik={baslik}
        ad={ad}
        yerTutucu={yerTutucu}
        deger={deger}
        temizle={temizle}
        ac={() => setAcik(true)}
      />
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
          <AramaListesi
            q={q}
            liste={liste}
            kay={kay}
            konumlu={!!(konumum || o.konumSec)}
            sec={y => {
              sec(y)
              kapat()
            }}
          />
        </Command>
      </AramaPenceresi>
    </div>
  )
}
