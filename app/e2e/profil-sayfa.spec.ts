import { expect, test, type Page } from "@playwright/test"
import { yalnizcaBurada } from "./kosul"
import { ornekKampanya } from "./yardimci"

// Profilim sayfası (/profil/): ana sitedeki Profilim ile aynı seçimler, aynı kayıt (localStorage "wattkac.profil.v1")

const profil = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("wattkac.profil.v1") || "{}"))
async function ac(page: Page, p?: Record<string, unknown>) {
  if (p)
    await page.addInitScript(
      x => {
        try {
          localStorage.setItem("wattkac.profil.v1", JSON.stringify(x))
        } catch {
          /* yok */
        }
      },
      { v: 1, ...p },
    )
  const hatalar: string[] = []
  page.on("pageerror", e => hatalar.push(e.message))
  await page.goto("/profil/")
  await expect(page.getByRole("button", { name: "Kartlarım", exact: true })).toBeVisible()
  return hatalar
}
const satirDeger = (page: Page, ad: string) =>
  page
    .locator(".pr")
    .filter({ has: page.getByRole("button", { name: ad, exact: true }) })
    .locator(".pv")

/** Android uygulamasının sayfaya eklediği bildirim arayüzünün (wattkac-android → res/raw/bildirim.js) sahtesi. */
const uygulamaBildirimi = (page: Page, sonuc = "granted") =>
  page.addInitScript(yanit => {
    const depo = localStorage
    const kayitli = () => depo.getItem("deneme.abone") === "1"
    const unsubscribe = async () => {
      depo.setItem("deneme.abone", "0")
      return true
    }
    const abonelik = () => {
      const endpoint = "https://fcm.googleapis.com/wattkac-android/" + (depo.getItem("deneme.adres") ?? "bir")
      return { endpoint, unsubscribe, toJSON: () => ({ endpoint }) }
    }
    const pushManager = {
      getSubscription: async () => (kayitli() ? abonelik() : null),
      subscribe: async () => {
        depo.setItem("deneme.abone", "1")
        return abonelik()
      },
    }
    const izin = {
      permission: kayitli() ? "granted" : "default",
      requestPermission: async () => (izin.permission = yanit),
    }
    const hizmet = Object.assign(new EventTarget(), {
      ready: Promise.resolve({ pushManager }),
      register: async () => new EventTarget(),
      controller: null,
    })
    Object.defineProperty(window, "Notification", { value: izin, configurable: true })
    Object.defineProperty(window, "PushManager", { value: pushManager, configurable: true })
    Object.defineProperty(navigator, "serviceWorker", { value: hizmet, configurable: true })
  }, sonuc)

test.describe("Profilim", () => {
  test("boş profil: seçilmedi, uyan kampanya sayısı yok, hesap kapalı", async ({ page }) => {
    const hatalar = await ac(page)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Profilim")
    // Alt çubukta Profilim yoktur; sağ üstteki profil resminden girilir
    await expect(page.getByRole("navigation", { name: "Bölümler" }).getByRole("link")).toHaveCount(2)
    for (const ad of ["Kartlarım", "Şarj uygulamalarım"]) await expect(satirDeger(page, ad)).toHaveText("Seçilmedi")
    // Şarj ağları ayrıca seçtirilmez (uygulamalarla birleşik)
    await expect(page.getByRole("button", { name: "Şarj ağlarım", exact: true })).toHaveCount(0)
    await expect(page.locator(".sumbox")).toHaveCount(0)
    await expect(page.locator("#p-hesap")).toHaveCount(0)
    expect(hatalar).toEqual([])
  })

  test("kart seçilir, aranır; seçim kaydedilir ve uyan kampanyalar gösterilir", async ({ page }) => {
    await ac(page)
    await page.getByRole("button", { name: "Kartlarım", exact: true }).click()
    const d = page.getByRole("dialog", { name: "Kartlarım" })
    await expect(d).toBeVisible()
    await d.getByRole("searchbox", { name: "Ara" }).fill("garan")
    await expect(d.getByRole("checkbox")).toHaveCount(1)
    await d.getByRole("checkbox", { name: "Garanti BBVA" }).click()
    await expect(d.getByRole("checkbox", { name: "Garanti BBVA" })).toHaveAttribute("aria-checked", "true")
    await d.getByRole("button", { name: "Tamam" }).click()
    await expect(d).toBeHidden()
    await expect(page.getByRole("button", { name: "Kartlarım", exact: true })).toBeFocused()
    await expect(satirDeger(page, "Kartlarım")).toHaveText("Garanti BBVA")
    expect((await profil(page)).banka).toEqual(["garanti"])
    await expect(page.locator("#p-sum")).toHaveText("kampanya sana uyuyor")
    expect(Number(await page.locator("#p-n").textContent())).toBeGreaterThan(0)
    await page.getByRole("link", { name: "Göster" }).click()
    await expect(page).toHaveURL(/\/kampanya\/#bana=1$/)
    await expect(page.getByRole("button", { name: "Bana uyanlar" })).toHaveAttribute("aria-pressed", "true")
  })

  test("kampanyası olmayan banka seçilebilir; sonradan kampanyası çıkınca Bana uyanlar'da görünür", async ({
    page,
  }) => {
    await ac(page)
    await page.getByRole("button", { name: "Kartlarım", exact: true }).click()
    const d = page.getByRole("dialog", { name: "Kartlarım" })
    await d.getByRole("checkbox", { name: "Şekerbank" }).click()
    await d.getByRole("button", { name: "Tamam" }).click()
    await page.reload()
    await expect(satirDeger(page, "Kartlarım")).toHaveText("Şekerbank")
    await ornekKampanya(page, { id: "sekerbank", name: "Şekerbank" })
    await page.goto("/kampanya/#tip=banka&bana=1")
    await expect(page.locator("#list .ksatir")).toHaveCount(1)
    await expect(page.locator("#list .card")).toContainText("%50 indirim")
    await expect(page.locator("#list .bdg.me")).toHaveText("Kartın")
  })

  test("tek uygulama listesi: önce en çok kullanılanlar, küçük ağlar Tümünü göster ile; seçilen uygulamanın ağları sayılır", async ({
    page,
  }) => {
    await ac(page)
    await page.getByRole("button", { name: "Şarj uygulamalarım", exact: true }).click()
    const d = page.getByRole("dialog", { name: "Şarj uygulamalarım" })
    await expect(d.getByText("En çok kullanılanlar")).toBeVisible()
    const ilk = d.getByRole("checkbox")
    await expect(ilk.first()).toContainText("ZES")
    const once = await ilk.count()
    await expect(d.getByRole("checkbox", { name: /^Rotawatt/ })).toBeVisible()
    // Küçük bir ağ ilk listede yok, Tümünü göster ile gelir
    await expect(d.getByRole("checkbox", { name: /^Aksa Şarj/ })).toHaveCount(0)
    await d.getByRole("button", { name: /^Tümünü göster/ }).click()
    expect(await ilk.count()).toBeGreaterThan(once)
    await d.getByRole("checkbox", { name: /^Aksa Şarj/ }).click()
    await d
      .getByRole("checkbox", { name: /^Trugo/ })
      .first()
      .click()
    await d.getByRole("button", { name: "Tamam" }).click()
    await expect(d).toBeHidden()
    await expect(satirDeger(page, "Şarj uygulamalarım")).toContainText("Trugo")
    await expect(satirDeger(page, "Şarj uygulamalarım")).toContainText("Aksa Şarj")
    await expect(page.locator("#pn-ag")).toHaveText(/^\d+ ağ$/)
    const p = await profil(page)
    expect(p.ag).toEqual(expect.arrayContaining(["Trugo", "Aksa Şarj"]))
    // Yeniden açınca seçili küçük ağ ilk listede görünür
    await page.getByRole("button", { name: "Şarj uygulamalarım", exact: true }).click()
    await expect(d.getByRole("checkbox", { name: /^Aksa Şarj/ })).toHaveAttribute("aria-checked", "true")
  })

  test("araç eklenir, varsayılan yapılır, düzenlenir ve silinir", async ({ page }) => {
    await ac(page)
    const ekle = async (marka: string, model: string) => {
      await page.getByRole("button", { name: "Araç ekle" }).click()
      const d = page.getByRole("dialog", { name: "Araç ekle" })
      await d.getByRole("combobox", { name: "Marka" }).selectOption(marka)
      await d.getByRole("combobox", { name: "Model" }).selectOption(model)
      const s = d.getByRole("combobox", { name: "Sürüm" })
      if ((await s.locator("option").count()) > 1) await s.selectOption({ index: 1 })
      await expect(d.locator("#as-bil")).toContainText("Batarya")
      await d.getByRole("button", { name: "Ekle" }).click()
      await expect(d).toBeHidden()
    }
    await ekle("Togg", "T10X")
    await expect(page.locator(".arc")).toHaveCount(1)
    expect((await profil(page)).arac).toBe("Togg")
    await ekle("Tesla", "Model Y")
    await expect(page.locator(".arc")).toHaveCount(2)
    await expect(page.locator(".arc").first()).toContainText("VARSAYILAN")
    await page.locator(".arc").nth(1).getByRole("button", { name: "Varsayılan" }).click()
    await expect(page.locator(".arc").first()).toContainText("Tesla")
    expect((await profil(page)).arac).toBe("Tesla")
    await page.locator(".arc").first().getByRole("button", { name: "Düzenle" }).click()
    const d = page.getByRole("dialog", { name: "Aracı düzenle" })
    await expect(d.getByRole("combobox", { name: "Marka" })).toHaveValue("Tesla")
    await d.getByRole("textbox", { name: /Takma ad/ }).fill("Beyaz")
    await d.getByRole("button", { name: "Kaydet" }).click()
    await expect(page.locator(".arc").first().locator(".an")).toContainText("Beyaz")
    page.once("dialog", x => x.accept())
    await page.getByRole("button", { name: "Beyaz aracını sil" }).click()
    await expect(page.locator(".arc")).toHaveCount(1)
    expect((await profil(page)).arac).toBe("Togg")
  })

  test("bölge seçilir; seçimler sıfırlanır", async ({ page }) => {
    await ac(page, { banka: ["garanti"] })
    await page.getByRole("combobox", { name: "Bölgem" }).selectOption("İzmir")
    expect((await profil(page)).il).toBe("İzmir")
    page.once("dialog", x => x.accept())
    await page.getByRole("button", { name: "Seçimlerimi sıfırla" }).click()
    await expect(satirDeger(page, "Kartlarım")).toHaveText("Seçilmedi")
    expect((await profil(page)).banka).toEqual([])
  })

  test("bildirim: profil boşken önce seçim istenir", async ({ page }) => {
    await ac(page)
    const b = page.locator("#p-bil-b")
    yalnizcaBurada(!(await b.count()), "webPushYok")
    await b.click()
    await expect(page.locator("#p-bil-t")).toContainText("Önce yukarıdan kartını")
  })

  test("bildirim: Android uygulamasının verdiği arayüzle açılır, adres değişince kayıt yenilenir, kapanır", async ({
    page,
  }) => {
    const istekler: { yol: string; govde: string }[] = []
    await page.route("**/api/bildirim/**", r => {
      const yol = new URL(r.request().url()).pathname.split("/").pop() ?? ""
      if (yol !== "anahtar") istekler.push({ yol, govde: r.request().postData() ?? "" })
      return r.fulfill({ json: { ok: true, anahtar: "AAAA" } })
    })
    await uygulamaBildirimi(page)
    await ac(page, { banka: ["garanti"] })
    await page.locator("#p-bil").getByRole("button", { name: "Aç", exact: true }).click()
    await expect(page.locator("#p-bil-t")).toHaveText("Bildirimler açık")
    expect(istekler.map(x => x.yol)).toEqual(["abone"])
    expect(JSON.parse(istekler[0].govde)).toMatchObject({
      abonelik: { endpoint: "https://fcm.googleapis.com/wattkac-android/bir" },
      profil: { banka: ["garanti"] },
    })
    // Telefon bildirim adresini yeniledi: sonraki açılışta aynı profil yeni adresle gider
    await page.evaluate(() => localStorage.setItem("deneme.adres", "iki"))
    await page.reload()
    await expect.poll(() => istekler.length).toBe(2)
    expect(JSON.parse(istekler[1].govde)).toMatchObject({
      abonelik: { endpoint: "https://fcm.googleapis.com/wattkac-android/iki" },
      profil: { banka: ["garanti"] },
    })
    await page.locator("#p-bil").getByRole("button", { name: "Kapat", exact: true }).click()
    await expect(page.locator("#p-bil-t")).toHaveText("Kampanya bildirimleri")
    expect(istekler[2].yol).toBe("cik")
  })

  test("bildirim: izin sonradan kapatıldıysa Aç yeniden izin ister, sessiz kalmaz", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("wk.bildirim", "1"))
    await uygulamaBildirimi(page, "denied")
    await ac(page, { banka: ["garanti"] })
    await page.locator("#p-bil").getByRole("button", { name: "Aç", exact: true }).click()
    await expect(page.locator("#p-bil-t")).toContainText("Bildirim izni verilmedi")
  })

  test("Google hesabıyla girişli: e-posta görünür, çıkış yapılır", async ({ page }) => {
    await page.route("**/accounts.google.com/**", r => r.abort())
    await page.route("**/api/hesap/ayar", r => r.fulfill({ json: { google: "test-istemci" } }))
    await page.route("**/api/hesap", r =>
      r.fulfill({
        json: { ok: true, eposta: "ornek@example.com", izin: false, guncel: 0 },
      }),
    )
    await page.route("**/api/hesap/cikis", r => r.fulfill({ json: { ok: true } }))
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.oturum", "test-jeton")
      } catch {
        /* yok */
      }
    })
    await ac(page)
    await expect(page.locator("#hs-ep")).toHaveText("ornek@example.com")
    await page.getByRole("button", { name: "Çıkış yap" }).click()
    await expect(page.locator("#p-hesap [role=status]")).toHaveText("Çıkış yapıldı. Seçimlerin bu cihazda kalır.")
    await expect(page.locator("#hs-g")).toContainText("Google girişi yüklenemedi")
    expect(await page.evaluate(() => localStorage.getItem("wk.oturum"))).toBe("")
  })
})

test.describe("Ana siteden Profilim'e", () => {
  test("eski #g=profil bağlantısı yeni sayfaya gider", async ({ page }) => {
    await page.goto("/#g=profil")
    await expect(page).toHaveURL(/\/profil\/$/)
  })
  test("Kampanyalar'daki Kartlarını seç Profilim'i açar", async ({ page }) => {
    await page.goto("/kampanya/")
    await page.getByRole("link", { name: "+ Kartlarını seç" }).click()
    await expect(page).toHaveURL(/\/profil\/$/)
  })
})
