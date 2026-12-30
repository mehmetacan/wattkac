// Arka plansız araç çizimi: tembel yüklenir, çizimi yoksa ya da indirilemezse sessizce gizlenir (metin düzeni bozulmaz).
import { useState } from "react"
import { aracGorselYolu } from "@/lib/aracGorsel"

type Oz = {
  arac: { marka: string; model: string }
  className?: string
}

export function AracResmi({ arac, className }: Oz) {
  const src = aracGorselYolu(arac)
  const [bozuk, setBozuk] = useState<string | null>(null)
  if (!src || bozuk === src) return null
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => setBozuk(src)}
    />
  )
}
