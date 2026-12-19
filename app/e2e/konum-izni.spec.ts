import { expect, test, type Page } from "@playwright/test"
import { haritaAc as ac } from "./yardimci"

// iPhone'da Safari'nin konum ayarı "Sor" iken izin yalnızca açık sayfa için geçerli: her konum isteği yeniden sorulabilir.
// Tarayıcının izin durumu "prompt" olarak taklit edilir; konum istekleri sayılır.
declare global {
  interface Window {
    __konumIstek: string[]
  }
}

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
test.use({ userAgent: IPHONE_UA, geolocation: { latitude: 41.043, longitude: 29.0 } })

async function izinSorulurTaklidi(page: Page, sonKonum: boolean) {
  await page.addInitScript(son => {
    const w = window
    w.__konumIstek = []
    const g = navigator.geolocation
    const cur = g.getCurrentPosition.bind(g)
    const izle = g.watchPosition.bind(g)
    const birak = g.clearWatch.bind(g)
    g.getCurrentPosition = (...a) => {
      w.__konumIstek.push("tek")
      cur(...a)
    }
    g.watchPosition = (...a) => {
      w.__konumIstek.push("izle")
      return izle(...a)
    }
    g.clearWatch = id => {
      w.__konumIstek.push("birak")
      birak(id)
    }
    const durum = { state: "prompt", addEventListener: () => undefined }
    Object.defineProperty(navigator, "permissions", {
      value: { query: () => Promise.resolve(durum) },
    })
    try {
      if (son && !sessionStorage.getItem("ilk"))
        localStorage.setItem("wk.sonKonum", JSON.stringify({ lat: 41.043, lon: 29.0, t: Date.now() - 60_000 }))
      sessionStorage.setItem("ilk", "1")
    } catch {
      /* yok */
    }
  }, sonKonum)
}
const istekler = (page: Page) => page.evaluate(() => window.__konumIstek)

test("konum birkaç dakika önce alındıysa açılışta yeniden istenmez (izin sorulmaz)", async ({ page }) => {
  await izinSorulurTaklidi(page, true)
  await ac(page)
  await page.waitForTimeout(1000)
  expect(await istekler(page)).toEqual([])
  // Son konum hemen kullanılır: uzaklıklar ve konum noktası
  await expect(page.locator(".mek")).toHaveCount(1)
  // Konum düğmesine basınca istenir
  await page.getByRole("button", { name: "Konumuma git" }).click()
  await expect.poll(() => istekler(page)).toContain("tek")
})

test("izin kalıcı değilken bölümler arası geçişte izleme durdurulup yeniden başlatılmaz; ipucu bir kez gösterilir", async ({
  page,
}) => {
  await izinSorulurTaklidi(page, false)
  await ac(page)
  await expect.poll(() => istekler(page)).toEqual(["tek", "izle"])
  await expect(page.locator("#mapmsg")).toContainText("Web Sitesi Ayarları")
  const bolumler = page.getByRole("navigation", { name: "Bölümler" })
  await bolumler.getByRole("link", { name: "Kampanyalar" }).click()
  await bolumler.getByRole("link", { name: "Harita" }).click()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await page.waitForTimeout(500)
  expect(await istekler(page)).toEqual(["tek", "izle"])
  // İpucu cihazda bir kez: yeniden açılışta çıkmaz
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await page.waitForTimeout(800)
  await expect(page.locator("#mapmsg")).not.toContainText("Web Sitesi Ayarları")
})
