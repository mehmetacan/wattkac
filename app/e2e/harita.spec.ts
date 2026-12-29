import { expect, test } from "@playwright/test"
import { durumYanitla, haritaAc as ac, kutu, listeDurulsun, listeyiAc, mobil } from "./yardimci"
import { yalnizcaBurada } from "./kosul"

// Harita sayfası (/harita/): konum İstanbul (Beşiktaş). Harita döşemeleri dış sunucudan alınmaz (boş yanıt).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

test("harita açılır: istasyonlar haritada ve listede", async ({ page }) => {
  await ac(page)
  await expect(page.locator(".maplibregl-marker")).not.toHaveCount(0)
  await expect(
    page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }),
  ).toHaveAttribute("aria-current", "page")
  await listeyiAc(page)
})

test("istasyon detayı açılır, yol tarifi menüsü ve listeye dönüş çalışır", async ({ page }) => {
  await ac(page)
  await listeyiAc(page)
  // Konum gelince harita oraya kayar ve liste değişir: önce liste durulsun, sonra satır kimliğiyle seçilir
  const ilk = () => page.locator(".stn").first().getAttribute("data-sid")
  await expect(async () => {
    const a = await ilk()
    await page.waitForTimeout(800)
    expect(await ilk()).toBe(a)
  }).toPass({ timeout: 20_000 })
  const sid = await page.locator(".stn").first().getAttribute("data-sid"),
    satir = page.locator(`.stn[data-sid="${sid}"]`)
  const ad = (await satir.locator(".nm").innerText()).replace("En ucuz", "").trim()
  await satir.click()
  // Başlık alt pencerenin üst satırında; bilgiler etiketsiz kutularda ("Fiyat", "Tür / güç" yazmaz)
  await expect(page.locator(".dhead .dn")).toContainText(ad.split("\n")[0])
  await expect(page.locator(".dbil")).toBeVisible()
  await expect(page.locator(".sh-b")).not.toContainText("Tür / güç")
  await page.getByRole("button", { name: "Yol tarifi al" }).click()
  const d = page.getByRole("dialog", { name: "Hangi uygulamayla gidelim?" })
  await expect(d).toBeVisible()
  await expect(d.getByRole("link", { name: /Google Haritalar/ })).toHaveAttribute("href", /google\.com\/maps\/dir/)
  await d.getByRole("button", { name: "Vazgeç" }).click()
  await expect(d).toBeHidden()
  await page.getByRole("button", { name: "Listeye dön" }).click()
  await expect(page.locator(".dhead")).toHaveCount(0)
  await expect(page.locator(".stn").first()).toBeVisible()
})

test("listeden istasyon açılıp geri dönülünce harita eski görünüme döner, aynı liste gelir", async ({ page }) => {
  await ac(page)
  await listeyiAc(page)
  const imza = await listeDurulsun(page),
    once = await imza()
  await page.locator(".stn").first().click()
  await expect(page.locator(".dhead")).toBeVisible()
  await page.waitForTimeout(1200) // istasyona yaklaşma bitsin
  await page.getByRole("button", { name: "Listeye dön" }).click()
  await expect.poll(imza, { timeout: 10_000 }).toBe(once)
})

test("liste satırında fiyat sağda; kampanya rozetleri yazıyla", async ({ page }) => {
  await ac(page)
  await listeyiAc(page)
  await listeDurulsun(page)
  const satir = page
    .locator(".stn")
    .filter({ has: page.locator(".fy") })
    .first()
  const sk = await kutu(satir),
    fy = await kutu(satir.locator(".fy"))
  expect(sk.x + sk.width - (fy.x + fy.width)).toBeLessThan(24)
  for (const t of await page.locator(".stn .tag.bk").allInnerTexts()) expect(t.trim()).toMatch(/^\d+$/)
})

test("listedeki kart rozetindeki sayı detaydaki banka kartı kampanyası sayısıyla aynı", async ({ page }) => {
  await ac(page)
  await listeyiAc(page)
  await listeDurulsun(page)
  const satir = page
    .locator(".stn")
    .filter({ has: page.locator(".tag.bk") })
    .first()
  const n = Number((await satir.locator(".tag.bk").innerText()).trim())
  await satir.click()
  await expect(page.locator(".dhead")).toBeVisible()
  // "Banka kartıyla" başlığından sonraki satır grubu
  await expect(page.locator(".lbl.bk + .cmps > .cmp")).toHaveCount(n)
})

test("anlık durum soket satırında boş/toplam olarak gösterilir, boş soket varsa yeşil", async ({ page }) => {
  await durumYanitla(page, "bos")
  await page.route("**/*.electroop.io/**", r => r.fulfill({ json: { data: [] } }))
  await ac(page)
  await listeyiAc(page)
  await listeDurulsun(page)
  let bulundu = false
  for (let i = 0; i < 6 && !bulundu; i++) {
    await page.locator(".stn").nth(i).click()
    await expect(page.locator(".dhead")).toBeVisible()
    const d = page.locator("#durum")
    if (await d.count()) {
      await expect(d).not.toHaveAttribute("aria-busy", "true")
      if (await d.locator("b").count()) {
        await expect(d).toHaveClass(/\bbos\b/)
        await expect(d.locator("b")).toHaveText(/^\d+\/\d+$|^Boş$/)
        await expect(d).toContainText(/Şimdi: \d+ boş/)
        bulundu = true
      }
    }
    await page.getByRole("button", { name: "Listeye dön" }).click()
    await expect(page.locator(".dhead")).toHaveCount(0)
  }
  expect(bulundu).toBe(true)
})

test("telefonda detay yukarı çekilince arama ve süzgeçler gizlenir, detay tam ekran olur", async ({ page }) => {
  yalnizcaBurada((page.viewportSize()?.width || 0) >= 900, "masaustuYanPanel")
  await ac(page)
  await listeyiAc(page)
  await page.locator(".stn").first().click()
  await expect(page.locator(".mapview")).toHaveAttribute("data-s", "half")
  await page.waitForTimeout(400) // tam listeden yarım detaya geçiş bitsin
  const b = await kutu(page.locator(".dhead .dtx"))
  await page.mouse.move(b.x + 20, b.y + 10)
  await page.mouse.down()
  await page.mouse.move(b.x + 20, b.y - 60, { steps: 4 })
  await page.mouse.move(b.x + 20, 60, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await expect(page.locator("#msearch")).toBeHidden()
  // Alt pencere 0,22 sn'lik geçişle yerine oturur: konumu geçiş bitince ölçülür
  const v = await kutu(page.locator("#v-harita"))
  await expect.poll(async () => Math.abs((await kutu(page.locator("#sheet"))).y - v.y)).toBeLessThan(2)
  await page.getByRole("button", { name: "Listeye dön" }).click()
  await expect(page.locator("#msearch")).toBeVisible()
})

test("telefonda kapalı alt pencerede yalnızca başlık görünür; sekme çubuğuyla arasında çizgi yok", async ({ page }) => {
  yalnizcaBurada((page.viewportSize()?.width || 0) >= 900, "masaustuYanPanel")
  await ac(page)
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "peek")
  // Sıralama düğmeleri ve liste haritanın alt kenarının altında kalır (yarısı taşmaz)
  const v = await kutu(page.locator("#v-harita")),
    govde = await kutu(page.locator(".sh-b"))
  expect(Math.abs(govde.y - (v.y + v.height))).toBeLessThan(1)
  await expect(page.locator(".wk-nav")).toHaveCSS("border-top-width", "0px")
  await listeyiAc(page)
  await expect(page.getByRole("combobox", { name: "Sırala" })).toBeInViewport()
})

test("akım türü düğmesi haritayı süzer", async ({ page }) => {
  await ac(page)
  const dc = page.locator(".panel-ust").getByRole("button", { name: /^DC: hızlı/ })
  const once = await page.locator("#sh-h b").innerText()
  await dc.click()
  await expect(dc).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#sh-h b")).not.toHaveText(once)
})

test("yer arama: il/ilçe sonucuna dokununca yer kartı açılır", async ({ page }) => {
  await ac(page)
  const q = page.getByRole("combobox", { name: /^Yer ara/ })
  await q.fill("Kadıköy")
  const r = page.getByRole("region", { name: "Arama sonuçları" })
  await expect(r.getByRole("button", { name: /^Kadıköy/ }).first()).toBeVisible()
  await r
    .getByRole("button", { name: /^Kadıköy/ })
    .first()
    .click()
  await expect(r).toBeHidden()
  await expect(page.locator(".yerk")).toContainText("Kadıköy")
  await expect(page.locator("#sh-h")).toContainText("Kadıköy çevresinde")
  await page.getByRole("button", { name: "Yeri kapat" }).click()
  await expect(page.locator(".yerk")).toHaveCount(0)
})

test("yardım penceresi açılır ve kapanır", async ({ page }) => {
  await ac(page)
  await page.getByRole("button", { name: /^Yardım/ }).click()
  const d = page.getByRole("dialog", { name: "Yardım" })
  await expect(d).toBeVisible()
  await expect(d.getByText("Herkese uygulama indirimi", { exact: true })).toBeVisible()
  await expect(d.getByText("Saat bazlı indirim", { exact: true })).toBeVisible()
  // Ağın kendi indirimi yüzdeyle değil uygulama simgesiyle gösterilir
  await expect(d.getByText("İstasyon indirimi", { exact: true })).toHaveCount(0)
  await d.getByRole("button", { name: "Tamam" }).click()
  await expect(d).toBeHidden()
})

test("süresi dolmuş kampanya bağlantısı bildirilir", async ({ page }) => {
  await ac(page, "/harita/#kamp=yok-boyle-bir-kampanya")
  await expect(page.locator("#mapmsg")).toContainText("süresi dolmuş")
})

test("ilk ziyarette hızlı kurulum açılır; seçimler profile yazılır, bir daha açılmaz", async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.goto("/")
  await expect(page).toHaveURL(/\/harita\/$/)
  const d = page.getByRole("dialog", { name: "Hızlı kurulum" })
  await expect(d).toBeVisible()
  await expect(d).toContainText("Hangi kartların var?")
  await d.getByRole("button", { name: "Garanti BBVA" }).click()
  await expect(d.getByRole("button", { name: "Garanti BBVA" })).toHaveAttribute("aria-pressed", "true")
  await d.getByRole("button", { name: "İleri" }).click()
  await expect(d).toContainText("Hangi şarj uygulamalarını kullanıyorsun?")
  await d.getByRole("button", { name: "İleri" }).click()
  // Araç: marka → model → sürüm açılır listeleri. Yarım bırakılan seçim uyarılır, sessizce kaybolmaz
  const liste = (name: string) => d.getByRole("combobox", { name })
  await expect(liste("Model")).toBeDisabled()
  await liste("Marka").selectOption("Togg")
  await d.getByRole("button", { name: "Bitir" }).click()
  await expect(d.getByRole("alert")).toContainText("Modeli seç")
  await expect(liste("Model")).toBeFocused()
  await liste("Model").selectOption("T10X")
  const surum = await liste("Sürüm").locator("option", { hasText: "V2 RWD Uzun Menzil" }).first().getAttribute("value")
  await liste("Sürüm").selectOption(surum)
  await expect(d.getByRole("alert")).toBeEmpty()
  await d.getByRole("button", { name: "Bitir" }).click()
  await expect(d).toBeHidden()
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem("wattkac.profil.v1") || "{}"))
  expect(p.banka).toEqual(["garanti"])
  expect(p.araclar).toHaveLength(1)
  expect(p.araclar[0]).toMatchObject({ id: surum, marka: "Togg", model: "T10X" })
  expect(p.arac).toBe("Togg")
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await expect(page.getByRole("dialog", { name: "Hızlı kurulum" })).toBeHidden()
})

test("hızlı kurulum: tek sürümlü modelde sürüm sorulmaz; araç seçilmeden de bitirilir", async ({ page }) => {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.route("**/araclar.json", r =>
    r.fulfill({
      json: {
        araclar: [
          {
            id: "a1",
            marka: "Örnek",
            model: "Tek",
            surum: "Std",
            kwh: 50,
            wh: 150,
            menzil: 333,
            k: "resmi",
            yil: [2025, 2025],
          },
          {
            id: "b1",
            marka: "Diğeri",
            model: "Bir",
            surum: "Std",
            kwh: 60,
            wh: 150,
            menzil: 400,
            k: "resmi",
            yil: [2025, 2025],
          },
          {
            id: "b2",
            marka: "Diğeri",
            model: "İki",
            surum: "Std",
            kwh: 70,
            wh: 150,
            menzil: 460,
            k: "resmi",
            yil: [2025, 2025],
          },
        ],
      },
    }),
  )
  await page.goto("/harita/")
  const d = page.getByRole("dialog", { name: "Hızlı kurulum" })
  await d.getByRole("button", { name: "İleri" }).click()
  await d.getByRole("button", { name: "İleri" }).click()
  // Markanın tek modeli ve sürümü kendiliğinden seçilir; vazgeçilince ("Marka seç") araç yazılmadan bitirilir
  const marka = d.getByRole("combobox", { name: "Marka" })
  await marka.selectOption("Örnek")
  await expect(d.getByRole("combobox", { name: "Model" })).toHaveValue("Tek")
  await expect(d.getByRole("combobox", { name: "Sürüm" })).toHaveCount(0)
  await expect(d).toContainText("50 kWh")
  await marka.selectOption("")
  await d.getByRole("button", { name: "Bitir" }).click()
  await expect(d).toBeHidden()
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem("wattkac.profil.v1") || "{}"))
  expect(p.araclar ?? []).toEqual([])
})

test("arama kutusu odakta içte siyah çerçeve çizmez; yer kartında Rota planla ve Yol üstü istasyonlar", async ({
  page,
}) => {
  await ac(page)
  const q = page.getByRole("combobox", { name: /^Yer ara/ })
  await q.focus()
  await page.keyboard.type("Kadıköy")
  expect(await q.evaluate(e => getComputedStyle(e).outlineStyle)).toBe("none")
  const r = page.getByRole("region", { name: "Arama sonuçları" })
  await r
    .getByRole("button", { name: /^Kadıköy/ })
    .first()
    .click()
  const k = page.locator(".yerk")
  const rota = k.getByRole("link", { name: "Rota planla" })
  await expect(rota).toHaveAttribute("href", /^\/rota\/#b=\d+\.\d+%2C\d+\.\d+&bad=Kad%C4%B1k%C3%B6y/)
  await k.getByRole("button", { name: "Yol üstü istasyonlar" }).click()
  await expect(k.getByRole("group", { name: "Yoldan en fazla ne kadar sapabilirsin?" })).toBeVisible()
  await expect(rota).toHaveCount(0)
})

test("yer kartından Rota planla: rota sayfası varış dolu açılır", async ({ page }) => {
  await ac(page)
  await page.getByRole("combobox", { name: /^Yer ara/ }).fill("Kadıköy")
  await page
    .getByRole("region", { name: "Arama sonuçları" })
    .getByRole("button", { name: /^Kadıköy/ })
    .first()
    .click()
  await page.locator(".yerk").getByRole("link", { name: "Rota planla" }).click()
  await expect(page).toHaveURL(/\/rota\/$/)
  await expect(page.getByRole("button", { name: /^Nereye\? Kadıköy/ })).toBeVisible()
})

test("ağın indirimi haritada ve listede % ile değil uygulama simgesiyle; ayrı İstasyon indirimi filtresi yok", async ({
  page,
}) => {
  await ac(page)
  await expect(page.locator(".pinb .pc").first()).toBeAttached()
  await expect(page.locator(".pinb .pc").filter({ hasText: "%" })).toHaveCount(0)
  await expect(page.locator(".qf").getByRole("button")).toHaveCount(3)
  await listeyiAc(page)
  await expect(page.locator(".stn .tag.ag")).toHaveCount(0)
})

test("Shell sahasındaki Trugo istasyonunda Shell Recharge seçilince gece tarifesi gösterilmez (yalnızca listedeki Shell istasyonlarında)", async ({
  page,
}) => {
  // Shell Yeniköy (Antalya, Trugo): Shell Recharge uygulamasıyla açılabiliyor ama gece tarifesi Shell'in istasyon listesinde değil
  const ist = await (await page.request.get("/istasyonlar.json")).json()
  yalnizcaBurada(!ist.istasyonlar.some((x: { i: string }) => x.i === "trugo5659"), "istasyonVerisindeYok")
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  await page.addInitScript(() => {
    try {
      localStorage.setItem("wk.kurulum", "1")
    } catch {
      /* yok */
    }
  })
  await page.goto("/harita/#ist=trugo5659")
  await expect(page.locator(".dhead .dn")).toContainText("Trugo")
  const shell = page.locator(".uygsec button").filter({ hasText: /^Shell Recharge/ })
  await shell.click()
  await expect(shell).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator(".sh-b")).not.toContainText("Gece tarifesi")
  await expect(page.locator(".sh-b .nsa")).toHaveCount(0)
  // Listedeki Shell istasyonunda (Shell Finike) gece tarifesi gösterilmeye devam eder (kampanya sürerken)
  const kamp = await (await page.request.get("/kampanyalar.json")).text()
  if (
    /Gece tarifesi/.test(kamp) &&
    ist.istasyonlar.some((x: { i: string; tz?: string[] }) => x.i === "e23157" && x.tz?.includes("shell"))
  ) {
    await page.goto("/harita/#ist=e23157")
    await expect(page.locator(".dhead .dn")).toContainText("Shell")
    await expect(page.locator(".sh-b")).toContainText("Gece tarifesi")
  }
})

test("sayfalar arasında dönünce harita kaldığı görünümden açılır, konum gelince oraya atlamaz", async ({ page }) => {
  // Ankara'da bırakılmış görünüm (konum İstanbul): dönüşte harita Ankara'da kalır
  await page.addInitScript(() => {
    try {
      if (!sessionStorage.getItem("ilk"))
        sessionStorage.setItem(
          "wk.haritaGorunum",
          JSON.stringify({ lat: 39.92, lon: 32.85, z: 14, t: Date.now() - 60_000 }),
        )
      sessionStorage.setItem("ilk", "1")
    } catch {
      /* yok */
    }
  })
  const t0 = Date.now()
  await ac(page)
  const gorunum = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("wk.haritaGorunum") || "null"))
  // Konum gelse de harita Ankara'da kalır; başka sayfaya geçerken görünüm yeniden yazılır
  await page.waitForTimeout(1500)
  await page.goto("/kampanya/")
  const g = await gorunum()
  expect(g.t).toBeGreaterThan(t0)
  expect(g.z).toBe(14)
  expect(Math.abs(g.lat - 39.92)).toBeLessThan(0.01)
  // Son konum kaydedildi: dönüşte GPS beklenmeden konum noktası çizilir
  await expect.poll(async () => !!(await page.evaluate(() => localStorage.getItem("wk.sonKonum")))).toBe(true)
})

test("uygulama yeniden açılınca harita önceki görünümde kalmaz, konuma ortalanır", async ({ page, context }) => {
  // Önceki açılışta harita konumdan uzağa kaydırılıp başka sayfaya geçildi (görünüm kaydedildi)
  await ac(page)
  await expect(page.locator(".mek")).toBeInViewport()
  const k = await kutu(page.locator(".maplibregl-map"))
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(k.x + k.width - 20, k.y + 60)
    await page.mouse.down()
    await page.mouse.move(k.x + 20, k.y + 60, { steps: 8 })
    await page.mouse.up()
  }
  await expect(page.locator(".mek")).not.toBeInViewport()
  await page.goto("/kampanya/")
  await page.close()
  // Yeni açılış yeni oturumdur: harita konuma ortalanır, konum noktası ekranda görünür
  const yeni = await context.newPage()
  await ac(yeni)
  await expect(yeni.locator(".mek")).toBeInViewport()
})

test("veri kaynakları listenin sonunda değil haritanın köşesinde küçük atıfta", async ({ page }) => {
  await ac(page)
  const atif = page.locator("#v-harita .atif")
  await expect(atif).toContainText("OpenStreetMap")
  await expect(atif).toContainText("OpenMapTiles")
  await expect(atif).toContainText("Open Charge Map")
  await expect(atif).toContainText("EPDK")
  await expect(atif).toBeVisible()
  await expect(atif).not.toContainText("Leaflet")
  await expect(page.locator("#sheet")).not.toContainText("Veri: EPDK")
})

test("atıf pencereyle kaymaz: kapalı pencerenin üstünde görünür, pencere açılınca altında kalır", async ({ page }) => {
  yalnizcaBurada(!mobil(page), "yalnizcaTelefon")
  await ac(page)
  const atif = page.locator("#v-harita .atif")
  const ilk = await kutu(atif)
  const sheet = await kutu(page.locator("#sheet"))
  expect(ilk.y + ilk.height).toBeLessThanOrEqual(sheet.y + 1)
  await listeyiAc(page)
  await page.waitForTimeout(400)
  expect((await kutu(atif)).y).toBe(ilk.y)
  // Açık pencere atıfın üstünde (atıfın ortasındaki öğe pencereye ait)
  const ust = await page.evaluate(
    ([x, y]) => !!document.elementFromPoint(x, y)?.closest("#sheet"),
    [ilk.x + ilk.width / 2, ilk.y + ilk.height / 2],
  )
  expect(ust).toBe(true)
})
