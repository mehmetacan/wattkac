import { readFileSync } from "node:fs"
import { afterEach, expect, test, vi } from "vitest"
import { IG_CRON } from "../ig-tetik.js"
import { baglam, ortam, sahteAg, worker } from "./yardimci.mjs"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const calistir = async (cron, ek) => {
  const w = await worker()
  const b = baglam()
  await w.scheduled({ cron }, ortam(ek), b)
  await b.bitir()
}

test("Instagram zamanında yalnızca ig-izle iş akışı main dalında başlatılır", async () => {
  const cagri = sahteAg([["https://api.github.com/", () => new Response(null, { status: 204 })]])
  await calistir(IG_CRON, { GH_IG_TETIK_TOKEN: "deneme" })
  expect(cagri).toHaveLength(1)
  expect(cagri[0].url).toMatch(/\/mehmetacan\/wattkac\/actions\/workflows\/ig-izle\.yml\/dispatches$/)
  expect(cagri[0].init.method).toBe("POST")
  expect(cagri[0].init.headers.authorization).toBe("Bearer deneme")
  expect(JSON.parse(cagri[0].init.body)).toEqual({ ref: "main" })
})

test("anahtar yoksa ya da bildirim zamanıysa GitHub'a istek gitmez", async () => {
  const cagri = sahteAg([[/.*/, () => Response.json({})]])
  await calistir(IG_CRON, {})
  await calistir("*/15 6-18 * * *", { GH_IG_TETIK_TOKEN: "deneme" })
  expect(cagri.filter(c => c.url.includes("api.github.com"))).toHaveLength(0)
})

test("GitHub reddederse görev çökmez, günlüğe anahtar yazılmaz", async () => {
  const gunluk = vi.spyOn(console, "error").mockImplementation(() => {})
  sahteAg([["https://api.github.com/", () => new Response("{}", { status: 403 })]])
  await calistir(IG_CRON, { GH_IG_TETIK_TOKEN: "deneme" })
  expect(gunluk).toHaveBeenCalledWith("ig-izle başlatılamadı:", 403)
  expect(JSON.stringify(gunluk.mock.calls)).not.toContain("deneme")
})

test("zaman wrangler.jsonc'deki ile aynıdır", () => {
  expect(readFileSync(new URL("../../wrangler.jsonc", import.meta.url), "utf8")).toContain(`"${IG_CRON}"`)
})
