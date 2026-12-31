// Formun üstünde son plan: kaldığı yerden açılır ya da silinir.
import { IC, U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { adet } from "@/lib/bicim"
import { varisAdi, type SonRota as Kayit } from "@/lib/sonRota"

/** hazir: istasyonlar yüklendi. */
type Oz = { hazir: boolean; kayit: Kayit | null; devam: () => void; sil: () => void }

export function SonRota({ hazir, kayit, devam, sil }: Oz) {
  if (!kayit) return null
  const { nok, km } = kayit.yol
  return (
    <section
      aria-label="Son rotan"
      className="mx-auto flex w-full max-w-lg items-center gap-1 px-4 pt-3 [@media(height<520px)]:pt-1"
    >
      <Button
        variant="outline"
        className="h-auto min-h-13 flex-1 justify-start gap-3 px-4 py-2 text-left"
        disabled={!hazir}
        onClick={devam}
      >
        <U id="c-rota" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">
            {nok[0].ad} – {varisAdi(kayit)}
          </span>
          <span className="block text-xs text-muted-foreground">Son rotan · {adet(km)} km</span>
        </span>
        <b className="text-[13px] text-gold">Devam et</b>
      </Button>
      <button type="button" className="wk-ikon size-11" aria-label="Son rotayı sil" onClick={sil}>
        {IC.x}
      </button>
    </section>
  )
}
