// Claude Code PreToolUse kancası (.claude/settings.json): ajanın kalite kapısını atlatmasını önler.
// Kapı dosyalarına yazmayı, denetimi susturan içerik eklemeyi ve git kancalarını ya da geçmişi atlatan komutları reddeder.
// Girdi: stdin'de araç çağrısı (JSON). Çıkış 2: çağrı engellenir, stderr ajana gösterilir.
import { readFileSync } from "node:fs"
import path from "node:path"
import { DESENLER } from "../denetim/yasak.mjs"
import { KOK } from "../denetim/ortak.mjs"

/** Kalite kapısını oluşturan ya da gevşetebilecek dosyalar (köke göre yol). */
const KORUNAN = [
  /^kalite\//,
  /^\.githooks\//,
  /^\.github\/(CODEOWNERS|workflows\/kalite\.yml)$/,
  /^app\/(tsconfig[\w.]*\.json|vitest\.config\.ts|playwright\.config\.ts|e2e\/kosul\.ts)$/,
  /(^|\/)\.claude\/(settings(\.local)?\.json|hooks\/)/,
]

/** Bash komutunda korunan dosyayı anan metinler. */
const KORUNAN_METIN =
  /kalite\/|\.githooks|CODEOWNERS|workflows\/kalite\.yml|tsconfig[\w.]*\.json|vitest\.config|playwright\.config|e2e\/kosul\.ts|\.claude\/(settings|hooks)/

/** Dosyaya yazan komut parçaları (yönlendirme, yerinde düzenleme, taşıma, betikle yazma). */
const YAZAN =
  /(^|[^=\-\d&<>])>{1,2}(?!&)|\btee\b|\bsed\s+(-\w*\s+)*-\w*i|\bperl\s+-\w*i|\b(mv|cp|rm|truncate|ln|install|patch|dd)\b|--write|\bnpm\s+run\s+bicim\b|\bgit\s+(checkout|restore|rm|mv|apply|stash|reset)\b|\bpython3?\b|\bnode\s+(-e|--eval|-p)\b/

/** Kancaları, imzayı ya da uzak geçmişi atlatan git kullanımları. */
const GIT_YASAK = [
  [/--no-verify\b/, "--no-verify git kancalarını atlar"],
  [/\bgit\s+commit\b[^|;&]*\s-[a-zA-Z]*n\b/, "commit -n git kancalarını atlar"],
  [
    /^(?![\s\S]*--get\b)[\s\S]*(core\.hookspath(\s+|=)\S|--unset[\w-]*\s+core\.hookspath)/i,
    "core.hooksPath değiştirilemez",
  ],
  [/\bgit\s+push\b[^|;&]*(\s--force(?!-with-lease)\b|\s-[a-zA-Z]*f\b|\s\+\S)/, "zorla push yapılmaz"],
  [/\bdisableAllHooks\b/, "kancalar kapatılamaz"],
]

const KOD_UZANTI = [".ts", ".tsx", ".js", ".mjs", ".css", ".html"]

const goreli = dosya => path.relative(KOK, path.resolve(KOK, dosya)).split(path.sep).join("/")
const korunan = dosya => {
  const g = goreli(dosya)
  return KORUNAN.some(re => re.test(g) || re.test(dosya))
}

/** Yazılacak metinde denetimi susturan satır varsa adını döner. */
function susturma(dosya, metin) {
  if (!KOD_UZANTI.some(u => dosya.endsWith(u))) return null
  for (const [ad, re, uz] of DESENLER)
    if ((!uz || uz.some(u => dosya.endsWith(u))) && metin.split("\n").some(s => re.test(s))) return ad
  return null
}

/** Dosya düzenleyen araçların yazacağı metin. */
function yazilan(girdi) {
  if (typeof girdi.content === "string") return girdi.content
  if (typeof girdi.new_string === "string") return girdi.new_string
  if (Array.isArray(girdi.edits)) return girdi.edits.map(e => e.new_string ?? "").join("\n")
  return typeof girdi.new_source === "string" ? girdi.new_source : ""
}

function dosyaDenetle(girdi) {
  const dosya = girdi.file_path ?? girdi.notebook_path
  if (typeof dosya !== "string") return null
  if (korunan(dosya))
    return `${goreli(dosya)} kalite kapısının parçasıdır; ajan değiştiremez. Değişiklik gerekiyorsa kullanıcıya gerekçesiyle bildir, kullanıcı kendisi yapar.`
  const ad = susturma(dosya, yazilan(girdi))
  return ad ? `${goreli(dosya)}: ${ad} yasak. Kural ihlali susturulmaz, kod düzeltilir.` : null
}

function komutDenetle(komut) {
  for (const [re, neden] of GIT_YASAK) if (re.test(komut)) return `Komut reddedildi: ${neden}.`
  const temiz = komut.replace(/\d?>&\d|\d?>\s*\/dev\/null/g, "")
  if (KORUNAN_METIN.test(temiz) && YAZAN.test(temiz))
    return "Komut kalite kapısı dosyalarına yazıyor olabilir; ajan bu dosyaları değiştiremez. Yalnızca okuma ya da `node kalite/kapi.mjs` çalıştırılabilir."
  return null
}

const cagri = JSON.parse(readFileSync(0, "utf8"))
const girdi = cagri.tool_input ?? {}
const red = typeof girdi.command === "string" ? komutDenetle(girdi.command) : dosyaDenetle(girdi)
if (red) {
  console.error(red)
  process.exit(2)
}
