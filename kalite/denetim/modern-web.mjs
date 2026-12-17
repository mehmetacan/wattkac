// modern-web-guidance legacy-scan: eski web kalıbı bulgusu varsa hata. Araç bulguda da 0 ile çıktığı için JSON okunur.
import { spawnSync } from "node:child_process"
import path from "node:path"
import { KOK } from "./ortak.mjs"

export function modernWebDenetle(hedefler) {
  const bin = path.join(KOK, "app/node_modules/.bin/modern-web-guidance")
  const r = spawnSync(bin, ["legacy-scan", ...hedefler, "--json"], {
    cwd: KOK,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
  let sonuc
  try {
    sonuc = JSON.parse(r.stdout)
  } catch {
    return [`legacy-scan çıktısı okunamadı: ${r.stderr.slice(0, 200)}`]
  }
  const hatalar = []
  for (const g of sonuc.guides || [])
    for (const k of g.rules || [])
      for (const b of k.findings || []) hatalar.push(`${b.file}:${b.line}: ${k.ruleId} — ${g.retrieveCommand}`)
  if (sonuc.totalFindings && !hatalar.length)
    hatalar.push(`${sonuc.totalFindings} bulgu (ayrıntı için: modern-web-guidance legacy-scan ${hedefler.join(" ")})`)
  return hatalar
}
