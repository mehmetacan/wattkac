// Üretim paketinin JavaScript boyut bütçesi: her parça ve toplam, gzip ile sıkıştırılmış kB.
// Harita motoru (MapLibre) yalnızca harita ve rotada iner, ayrı sınırı vardır; sitenin kendi kodunun sınırına katılmaz.
import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { gzipSync } from "node:zlib"

const HARITA_MOTORU = /^(harita-motor|maplibre-gl-worker)-/

export function boyutDenetle(dist, butce) {
  const klasor = path.join(dist, "app-assets")
  const parcalar = readdirSync(klasor).filter(d => d.endsWith(".js"))
  const kb = d => gzipSync(readFileSync(path.join(klasor, d))).length / 1024
  const hatalar = []
  let toplam = 0
  let motor = 0
  for (const d of parcalar) {
    const b = kb(d)
    if (HARITA_MOTORU.test(d)) {
      motor += b
      continue
    }
    toplam += b
    if (b > butce.parcaGzip) hatalar.push(`${d}: ${b.toFixed(1)} kB > ${butce.parcaGzip} kB`)
  }
  if (toplam > butce.toplamGzip) hatalar.push(`toplam: ${toplam.toFixed(1)} kB > ${butce.toplamGzip} kB`)
  if (motor > butce.haritaMotoruGzip)
    hatalar.push(`harita motoru: ${motor.toFixed(1)} kB > ${butce.haritaMotoruGzip} kB`)
  console.log(`  ${parcalar.length} parça, toplam ${toplam.toFixed(1)} kB, harita motoru ${motor.toFixed(1)} kB (gzip)`)
  return hatalar
}
