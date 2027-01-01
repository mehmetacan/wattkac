import type { Page } from "@playwright/test"

// Testin yönettiği GPS: Playwright'ın konumu zaman damgası, art arda ölçüm ve dinleyici sayısı vermez.
export type Olcum = { latitude: number; longitude: number; accuracy: number; heading?: number; speed?: number }

declare global {
  interface Window {
    __gps: { ver: (o: Olcum, yasMs?: number) => void; kes: () => void; dinleyen: () => number }
  }
}

/** Sayfa açılmadan çağrılır; bas ilk konumdur. */
export const gpsKur = (page: Page, bas: Olcum) =>
  page.addInitScript(ilk => {
    const izleyen = new Map<number, [PositionCallback, PositionErrorCallback?]>()
    let no = 0
    const konum = (o: typeof ilk, yasMs: number) =>
      ({
        coords: { heading: null, speed: null, altitude: null, altitudeAccuracy: null, ...o },
        timestamp: Date.now() - yasMs,
      }) as GeolocationPosition
    let son = konum(ilk, 0)
    const g = navigator.geolocation
    g.getCurrentPosition = ok => void setTimeout(() => ok(son), 5)
    g.watchPosition = (ok, hata) => {
      izleyen.set(++no, [ok, hata ?? undefined])
      setTimeout(() => ok(son), 5)
      return no
    }
    g.clearWatch = id => void izleyen.delete(id)
    window.__gps = {
      ver: (o, yasMs = 0) => {
        son = konum(o, yasMs)
        for (const [f] of izleyen.values()) f(son)
      },
      kes: () => {
        const e = { code: 2, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as const
        for (const [, hata] of izleyen.values()) hata?.(e)
      },
      dinleyen: () => izleyen.size,
    }
  }, bas)

/** Yeni ölçüm gelir; yasMs: ölçümün yaşı (eski zaman damgası). */
export const olc = (page: Page, o: Olcum, yasMs = 0) =>
  page.evaluate(([x, y]) => window.__gps.ver(x, y), [o, yasMs] as const)
/** Konum kesilir: dinleyenler "konum alınamıyor" hatası alır. */
export const gpsKes = (page: Page) => page.evaluate(() => window.__gps.kes())
export const dinleyen = (page: Page) => page.evaluate(() => window.__gps.dinleyen())
