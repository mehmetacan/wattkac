import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import type { DIst } from "./durum"

const ist = (i: number, cihaz = 1, ag = "bigstation"): DIst => ({
  id: `${ag}-${i}`,
  brand: ag,
  pasif: false,
  cih: Array.from({ length: cihaz }, (_, k) => `${i}x${k}`),
  eid: null,
})
const sira = (n: number, cihaz = 1) => Array.from({ length: n }, (_, i) => ist(i, cihaz))

/** Sahte sunucu: sorulan her cihaz boş. İstek başına kimlikler döner. */
function sunucu(hatali = false) {
  const istekler: string[][] = []
  vi.stubGlobal("fetch", (u: string) => {
    const c = new URL(u, "https://wattkac.com").searchParams.get("c")?.split(",") ?? []
    istekler.push(c)
    return Promise.resolve(
      hatali
        ? new Response("{}", { status: 503 })
        : Response.json({ ok: true, cihazlar: Object.fromEntries(c.map(x => [x, "bos"])) }),
    )
  })
  return istekler
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const motor = () => import("./durum")
const bekle = () => vi.advanceTimersByTimeAsync(1)

describe("listenin anlık durumu", () => {
  test("20 cihazı aşan listede bütün istasyonlar sorulur, istek başına en çok 20 cihaz", async () => {
    const istekler = sunucu()
    const m = await motor()
    const l = sira(30)
    m.durumIste(l)
    await bekle()
    expect(istekler.map(x => x.length)).toEqual([20, 10])
    expect(l.map(m.durum)).toEqual(l.map(() => "bos"))
  })

  test("bir istasyonun cihazları iki isteğe bölünmez", async () => {
    const istekler = sunucu()
    const m = await motor()
    m.durumIste(sira(3, 8))
    await bekle()
    expect(istekler.map(x => x.length)).toEqual([16, 8])
  })

  test("sunucu hata verince kalan parçalar sorulmaz, durum bilinmez", async () => {
    const istekler = sunucu(true)
    const m = await motor()
    const l = sira(60)
    m.durumIste(l)
    await bekle()
    expect(istekler).toHaveLength(1)
    expect(l.map(m.durum)).toEqual(l.map(() => null))
  })
})

describe("açık duran listenin yenilenmesi", () => {
  test("süresi dolmadan yeniden istenir, taze olan istenmez", async () => {
    const istekler = sunucu()
    const m = await motor()
    const l = sira(3)
    m.durumIste(l)
    await vi.advanceTimersByTimeAsync(60_000)
    m.durumYenile(l)
    expect(istekler).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(15_000)
    m.durumYenile(l)
    expect(istekler).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(m.durum(l[0])).toBe("bos")
  })

  test("listesi tarayıcıya inen ağ yenilenmez; süresi dolunca ekrana haber verilir", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(Response.json({ data: [{ id: "0x0", evses: [{ status: "AVAILABLE" }] }] })),
    )
    const m = await motor()
    const l = [ist(0, 1, "otopriz")]
    m.durumIste(l)
    await bekle()
    expect(m.durum(l[0])).toBe("bos")
    const istek = vi.fn(() => Promise.reject(new Error("istenmemeli")))
    vi.stubGlobal("fetch", istek)
    await vi.advanceTimersByTimeAsync(95_000)
    const once = m.durumSurumu()
    m.durumYenile(l)
    expect(istek).not.toHaveBeenCalled()
    expect(m.durum(l[0])).toBeNull()
    expect(m.durumSurumu()).toBeGreaterThan(once)
  })

  test("EPDK toplu ucu hata verince sorulmayan istasyonlar için hemen yeniden istenmez", async () => {
    const istekler = sunucu(true)
    const m = await motor()
    const l = Array.from({ length: 10 }, (_, i): DIst => ({
      id: `e${i}`,
      brand: "X",
      pasif: false,
      cih: null,
      eid: `9${i}`,
    }))
    m.durumIste(l)
    await bekle()
    const n = istekler.length
    m.durumIste(l)
    await bekle()
    expect(istekler).toHaveLength(n)
  })
})
