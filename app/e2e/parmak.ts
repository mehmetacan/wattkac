import type { Page } from "@playwright/test"

/** Gerçek parmak hareketi: (x, y0) noktasından y1'e adım adım. */
export async function cek(page: Page, x: number, y0: number, y1: number) {
  const cdp = await page.context().newCDPSession(page)
  const nokta = (y: number) => [{ x, y }]
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: nokta(y0) })
  const ADIM = 12
  for (let i = 1; i <= ADIM; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: nokta(y0 + ((y1 - y0) * i) / ADIM) })
    await page.waitForTimeout(20)
  }
  // Fırlatma sayılmasın: bırakmadan önce parmak durur
  await page.waitForTimeout(100)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: nokta(y1 + 1) })
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}
