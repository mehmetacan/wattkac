// Eşiklerin gevşetilmediğini doğrular: kalite/esikler.json taban sürümdekiyle karşılaştırılır.
// Her sayısal değer bir üst sınırdır; yeni değer eskisinden büyük olamaz, anahtar silinemez.
// Taban: KALITE_TABAN ortam değişkeni (CI'da itilen commit'in öncesi), yoksa origin/main, o da yoksa HEAD.
import { execFileSync } from "node:child_process"
import { KOK, esikler } from "./ortak.mjs"

const git = (...a) => execFileSync("git", a, { cwd: KOK, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })

function tabanOku() {
  const adaylar = [process.env.KALITE_TABAN, "origin/main", "HEAD"].filter(Boolean)
  for (const ref of adaylar) {
    try {
      return { ref, veri: JSON.parse(git("show", `${ref}:kalite/esikler.json`)) }
    } catch {
      /* sonraki aday */
    }
  }
  return null
}

function karsilastir(eski, yeni, yol, hatalar) {
  for (const [k, v] of Object.entries(eski)) {
    const ad = yol ? `${yol}.${k}` : k
    if (!(k in yeni)) hatalar.push(`${ad}: eşik silinmiş`)
    else if (typeof v === "number" && !(typeof yeni[k] === "number" && yeni[k] <= v))
      hatalar.push(`${ad}: ${v} → ${yeni[k]} (gevşetilemez)`)
    else if (v && typeof v === "object") karsilastir(v, yeni[k] ?? {}, ad, hatalar)
  }
}

export function gevsetmeDenetle() {
  const taban = tabanOku()
  if (!taban) return []
  const hatalar = []
  karsilastir(taban.veri, esikler(), "", hatalar)
  return hatalar.map(h => `kalite/esikler.json (${taban.ref} ile): ${h}`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = gevsetmeDenetle()
  h.forEach(x => console.error(x))
  process.exit(h.length ? 1 : 0)
}
