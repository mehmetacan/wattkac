// Denetim betiklerinin ortak yardımcıları: depo kökü, eşikler, git dosya listesi.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
export const esikler = () => JSON.parse(readFileSync(path.join(KOK, "kalite/esikler.json"), "utf8"))

/** Depodaki izlenen ve henüz eklenmemiş (yok sayılmayan) dosyalar, köke göre yollarıyla. */
export function dosyalar() {
  const cikti = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
    cwd: KOK,
    encoding: "utf8",
  })
  return [...new Set(cikti.split("\0").filter(Boolean))]
}

/** Uzantısı ve kökü verilen listeye uyan dosyalar. */
export const sec = (liste, uzantilar, kokler) =>
  liste.filter(d => uzantilar.some(u => d.endsWith(u)) && kokler.some(k => d === k || d.startsWith(k + "/")))
