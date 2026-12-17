// Kalite kapısı: depodaki bütün deterministik denetimleri sırayla çalıştırır, birinde hata varsa 1 ile çıkar.
// Eşikler yalnızca kalite/esikler.json'dan okunur. Kullanım:
//   node kalite/kapi.mjs            bütün denetimler
//   node kalite/kapi.mjs --derle    ayrıca üretim derlemesi ve paket boyutu bütçesi
//   node kalite/kapi.mjs --sadece=oxlint   yalnızca adında bu metin geçen denetimler (geliştirirken; tam geçiş sayılmaz)
import { spawnSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { KOK, dosyalar, esikler, sec } from "./denetim/ortak.mjs"
import { yasakDenetle } from "./denetim/yasak.mjs"
import { gevsetmeDenetle } from "./denetim/esik-gevsetme.mjs"
import { boyutDenetle } from "./denetim/boyut.mjs"
import { modernWebDenetle } from "./denetim/modern-web.mjs"

const E = esikler()
const APP = path.join(KOK, "app")
const BIN = path.join(APP, "node_modules/.bin")
const GECICI = path.join(APP, "node_modules/.cache/kalite")
const KALITE = path.join(KOK, "kalite")

const TS_KOK = ["app/src", "app/e2e", "app/vite.config.ts", "app/playwright.config.ts", "app/vitest.config.ts"]
const JS_KOK = ["worker", "site/sw.js", "kalite", "tools", "app/e2e"]
const PY_KOK = ["tools", "scripts"]

/** Komutu çalıştırır; çıktısı doğrudan görünür. Başarılıysa true. */
function calistir(komut, argumanlar, cwd = KOK) {
  const r = spawnSync(komut, argumanlar, { cwd, stdio: "inherit", env: { ...process.env, FORCE_COLOR: "0" } })
  return r.status === 0
}

/**
 * Eşiklerden oxlint ayarını üretir: kurallar uyarı değil hatadır. tur: "uyg" (uygulama ve worker), "arac" (tools/, kalite/:
 * konsola yazabilir, sırayla istek atabilir) ya da "test" (e2e: araç kuralları ve aşağıdaki ek).
 */
function oxlintAyari(tur) {
  const arac = tur !== "uyg"
  const ayar = {
    plugins: ["typescript", "react", "unicorn", "oxc", "import", "jsx-a11y"],
    categories: { correctness: "error", suspicious: "error", perf: "error" },
    rules: {
      complexity: ["error", { max: E.karmasiklik }],
      "max-lines": ["error", { max: E.dosyaSatir, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: E.fonksiyonSatir, skipBlankLines: true, skipComments: true }],
      "max-depth": ["error", { max: E.derinlik }],
      "max-params": ["error", { max: E.parametre }],
      "max-nested-callbacks": ["error", { max: E.icIceGeriCagirma }],
      "react/jsx-max-depth": ["error", { max: E.jsxDerinlik }],
      "typescript/no-explicit-any": "error",
      "typescript/no-non-null-assertion": "error",
      "typescript/ban-ts-comment": "error",
      "react/exhaustive-deps": "error",
      "react/rules-of-hooks": "error",
      "react/no-unstable-nested-components": "error",
      "react/no-array-index-key": "error",
      "react/jsx-key": "error",
      "react/react-in-jsx-scope": "off",
      "import/no-unassigned-import": "off",
      "no-underscore-dangle": "off",
      "no-console": arac ? "off" : ["error", { allow: ["error", "warn"] }],
      "no-await-in-loop": arac ? "off" : "error",
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "smart"],
      "no-nested-ternary": "error",
      "unicorn/no-nested-ternary": "off",
      "import/no-cycle": "error",
      // role="group"/"status" genel kapsayıcıda geçerli ARIA'dır; önerilen <fieldset>/<output> anlamca aynı değildir
      "jsx-a11y/prefer-tag-over-role": "off",
    },
  }
  // E2E: describe/test gövdeleri işlev değil test kapsayıcısıdır; page.evaluate içindeki geri çağırmalar tarayıcıda çalışır.
  // Karmaşıklık, dosya uzunluğu ve diğer kurallar testlerde de geçerlidir.
  if (tur === "test") Object.assign(ayar.rules, { "max-lines-per-function": "off", "max-nested-callbacks": "off" })
  mkdirSync(GECICI, { recursive: true })
  const yol = path.join(GECICI, `oxlint-${tur}.json`)
  writeFileSync(yol, JSON.stringify(ayar))
  return yol
}

const TEST = d => d.startsWith("app/e2e/") || d.startsWith("worker/test/")
const ARAC = d => /^(tools|kalite)\//.test(d) || /^app\/[^/]+\.config\.ts$/.test(d)
const oxlint = dosya => {
  const bin = path.join(BIN, "oxlint")
  const grup = (l, ayar) => !l.length || calistir(bin, ["-c", ayar, "--deny-warnings", ...l])
  const test = dosya.filter(TEST),
    arac = dosya.filter(ARAC),
    uyg = dosya.filter(d => !TEST(d) && !ARAC(d))
  return [grup(uyg, oxlintAyari("uyg")), grup(arac, oxlintAyari("arac")), grup(test, oxlintAyari("test"))].every(
    Boolean,
  )
}

function jscpdAyari() {
  const ayar = {
    threshold: E.kopyaYuzde,
    minTokens: E.kopyaEnAzToken,
    reporters: ["console"],
    format: ["typescript", "tsx", "javascript", "python", "css"],
    ignore: ["**/node_modules/**", "**/components/ui/**"],
    absolute: false,
    gitignore: true,
  }
  const yol = path.join(GECICI, "jscpd.json")
  writeFileSync(yol, JSON.stringify(ayar))
  return yol
}

/** Eşiklerden ruff ayarını üretir (depodaki ayar dosyaları yasak denetimiyle engellenir). */
function ruffAyari() {
  const p = E.python
  const toml = `line-length = ${p.satirUzunlugu}
target-version = "py312"
[lint]
select = ["E", "F", "W", "I", "B", "UP", "SIM", "C90", "N", "PL", "RUF"]
ignore = ["RUF001", "RUF002", "RUF003", "PLR2004", "PLC0415"]
[lint.mccabe]
max-complexity = ${p.karmasiklik}
[lint.pylint]
max-branches = ${p.dal}
max-returns = ${p.donus}
max-args = ${p.parametre}
max-positional-args = ${p.parametre}
max-statements = ${p.ifade}
`
  mkdirSync(GECICI, { recursive: true })
  const yol = path.join(GECICI, "ruff.toml")
  writeFileSync(yol, toml)
  return ["--config", yol]
}

const listeYaz = hatalar => {
  hatalar.forEach(h => console.error("  " + h))
  return hatalar.length === 0
}

const arac = (ad, argumanlar, cwd) => calistir(path.join(BIN, ad), argumanlar, cwd)
const ayarDosyasi = ad => path.join(KALITE, ad)

const TSC_SIKI = [
  "--noEmit",
  "--strict",
  "--noImplicitOverride",
  "--noImplicitReturns",
  "--noFallthroughCasesInSwitch",
  "--noUnusedLocals",
  "--noUnusedParameters",
]
const TSCONFIG = ["tsconfig.app.json", "tsconfig.node.json", "tsconfig.test.json", "tsconfig.e2e.json"]
const tsc = () => TSCONFIG.every(p => arac("tsc", ["-p", p, ...TSC_SIKI], APP))

const bicim = l => arac("prettier", ["--config", ayarDosyasi("prettier.json"), "--check", ...l])
const stil = css => arac("stylelint", ["--config", ayarDosyasi("stylelint.json"), "--max-warnings", "0", ...css])
const html = l => arac("html-validate", ["--config", ayarDosyasi("htmlvalidate.json"), ...l])
const kopya = l => arac("jscpd", ["--config", jscpdAyari(), ...l.filter(d => !d.includes("components/ui/"))])
const kullanilmayan = () => arac("knip", ["--config", ayarDosyasi("knip.json"), "--no-progress"], APP)
const python = py =>
  calistir("ruff", ["check", "--no-cache", ...ruffAyari(), ...py]) &&
  calistir("ruff", ["format", "--check", "--no-cache", ...ruffAyari(), ...py])

const HTML_KOK = ["site", "app/harita", "app/rota", "app/kampanya", "app/profil", "app/geri"]

function denetimler() {
  const tum = dosyalar()
  const ts = sec(tum, [".ts", ".tsx"], TS_KOK)
  const js = sec(tum, [".js", ".mjs"], JS_KOK)
  const css = sec(tum, [".css"], ["app/src"])
  const py = sec(tum, [".py"], PY_KOK)
  return [
    ["Susturma yasağı", () => listeYaz(yasakDenetle())],
    ["Eşik gevşetme", () => listeYaz(gevsetmeDenetle())],
    ["Biçim (prettier)", () => bicim([...ts, ...js, ...css])],
    ["Tür denetimi (tsc strict)", tsc],
    ["Lint ve karmaşıklık (oxlint)", () => oxlint([...ts, ...js])],
    ["CSS (stylelint)", () => stil(css)],
    ["HTML (html-validate)", () => html(sec(tum, [".html"], HTML_KOK))],
    ["Kopya kod (jscpd)", () => kopya([...ts, ...js, ...css, ...py])],
    ["Kullanılmayan kod (knip)", kullanilmayan],
    ["Python (ruff)", () => python(py)],
    ["Modern web (legacy-scan)", () => listeYaz(modernWebDenetle(["app/src", "worker", "site"]))],
    ["Birim testler (vitest)", () => arac("vitest", ["run"], APP)],
  ]
}

const derleme = () => [
  ["Üretim derlemesi", () => calistir("npm", ["run", "build"], APP)],
  ["Paket boyutu bütçesi", () => listeYaz(boyutDenetle(path.join(APP, "dist"), E.paketBoyutuKB))],
]

const sadece = process.argv
  .find(a => a.startsWith("--sadece="))
  ?.slice(9)
  .toLowerCase()
const tumu = [...denetimler(), ...(process.argv.includes("--derle") ? derleme() : [])]
const liste = sadece ? tumu.filter(([ad]) => ad.toLowerCase().includes(sadece)) : tumu
const kalan = []
for (const [ad, f] of liste) {
  console.log(`\n▶ ${ad}`)
  if (!f()) kalan.push(ad)
}
const tamam = sadece ? `\n✓ Seçilen denetimler geçti (--sadece=${sadece}; tam kapı değil)` : "\n✓ Kalite kapısı geçti"
console.log(kalan.length ? `\n✗ Kalite kapısı geçmedi: ${kalan.join(", ")}` : tamam)
process.exit(kalan.length ? 1 : 0)
