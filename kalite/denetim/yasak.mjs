// Denetimi susturan yorum ve yapıları arar. Kural ihlali düzeltilir; susturulmaz.
import { readFileSync } from "node:fs"
import path from "node:path"
import { KOK, dosyalar, sec } from "./ortak.mjs"

const KOD_KOKLERI = [
  "app/src",
  "app/e2e",
  "app/vite.config.ts",
  "app/playwright.config.ts",
  "app/vitest.config.ts",
  "worker",
  "site",
  "tools",
  "scripts",
]

/** Her desen: [ad, düzenli ifade, geçerli olduğu uzantılar]. */
const DESENLER = [
  ["lint susturma", /(eslint|oxlint|biome|stylelint|html-validate)-(disable|ignore)/, null],
  ["TypeScript susturma", /@ts-(ignore|expect-error|nocheck)/, null],
  ["any türü", /\bas\s+any\b|:\s*any\b|<any>|any\[\]/, [".ts", ".tsx"]],
  ["çift tür dönüşümü", /\bas\s+unknown\s+as\b/, [".ts", ".tsx"]],
  ["kopya denetimi susturma", /jscpd:ignore/, null],
  ["biçim susturma", /prettier-ignore|fmt:\s*(off|skip)/, null],
  ["kapsam susturma", /(istanbul|c8|v8)\s+ignore|pragma:\s*no cover/, null],
  ["Python susturma", /#\s*noqa|type:\s*ignore|ruff:\s*noqa|pylint:\s*disable/, [".py"]],
  [
    "atlanan test",
    /\b(test|it|describe)\.(skip|only|fixme)\b|\btest\.describe\.(skip|only|fixme)\b/,
    [".ts", ".tsx", ".mjs", ".js"],
  ],
  ["koşulsuz test atlama", /yalnizcaBurada\(\s*(true|!0|1)\s*,/, [".ts"]],
]

/** Ortama bağlı atlamanın tek yeri: gerekçeleri sabit listeden alır (app/e2e/kosul.ts). */
const ATLAMA_YERI = "app/e2e/kosul.ts"

/** Kapı ayarlarını geçersiz kılabilecek, kalite/ dışındaki ayar dosyaları. */
const YASAK_AYAR =
  /(^|\/)(\.oxlintrc(\.json)?|oxlint\.json|\.eslintrc(\.\w+)?|eslint\.config\.\w+|\.jscpd\.json|knip\.jsonc?|\.knip\.jsonc?|ruff\.toml|\.ruff\.toml|\.prettierrc(\.\w+)?|prettier\.config\.\w+|\.stylelintrc(\.\w+)?|stylelint\.config\.\w+|\.htmlvalidate\.json|setup\.cfg|tox\.ini|\.flake8|pyproject\.toml)$/

const UZANTILAR = [".ts", ".tsx", ".js", ".mjs", ".css", ".html", ".py"]

export function yasakDenetle() {
  const hatalar = []
  const tum = dosyalar()
  for (const d of tum)
    if (YASAK_AYAR.test(d) && !d.startsWith("kalite/")) hatalar.push(`${d}: kalite/ dışında denetim ayar dosyası`)
  for (const d of sec(tum, UZANTILAR, KOD_KOKLERI)) {
    let metin
    try {
      metin = readFileSync(path.join(KOK, d), "utf8")
    } catch {
      continue
    }
    metin.split("\n").forEach((satir, i) => {
      for (const [ad, re, uz] of DESENLER) {
        if (ad === "atlanan test" && d === ATLAMA_YERI && /^\s*test\.skip\(atla, /.test(satir)) continue
        if ((!uz || uz.some(u => d.endsWith(u))) && re.test(satir)) hatalar.push(`${d}:${i + 1}: ${ad}`)
      }
    })
  }
  return hatalar
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const h = yasakDenetle()
  h.forEach(x => console.error(x))
  process.exit(h.length ? 1 : 0)
}
