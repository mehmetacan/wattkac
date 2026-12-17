import { expect, test, type Page } from "@playwright/test"

// Harita sayfası (/harita/): konum İstanbul (Beşiktaş). Harita döşemeleri dış sunucudan alınmaz (boş yanıt).
test.use({ geolocation: { latitude: 41.043, longitude: 29.0 } })

async function ac(page: Page, yol = "/harita/", kurulum = true) {
  await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
  if (kurulum)
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
  await page.goto(yol)
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
}
// Telefonda liste kapalı başlar: tutamağa dokununca yarıya açılır
async function listeyiAc(page: Page) {
  const s = await page.locator("#v-harita").getAttribute("data-s")
  if (s === "peek" && (await page.locator("#handle").isVisible()) && (page.viewportSize()?.width || 0) < 900)
    await page.locator("#handle").click()
  await expect(page.locator(".stn").first()).toBeVisible()
}

test("harita açılır: istasyonlar haritada ve listede", async ({ page }) => {
  await ac(page)
  await expect(page.locator(".leaflet-marker-icon")).not.toHaveCount(0)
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

// Konum gelince harita kayar: önce liste durulsun
async function listeDurulsun(page: Page) {
  const imza = () =>
    page.evaluate(
      () =>
        document.querySelector("#sh-h")!.textContent +
        "|" +
        [...document.querySelectorAll(".stn")]
          .slice(0, 5)
          .map(x => (x as HTMLElement).dataset.sid)
          .join(","),
    )
  await expect(async () => {
    const a = await imza()
    await page.waitForTimeout(800)
    expect(await imza()).toBe(a)
  }).toPass({ timeout: 20_000 })
  return imza
}

test("listeden istasyon açılıp geri dönülünce harita eski görünüme döner, aynı liste gelir", async ({ page }) => {
  await ac(page)
  await listeyiAc(page)
  const imza = await listeDurulsun(page),
    once = await imza()
  await page.locator(".stn").nth(2).click()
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
  const kutu = (await satir.boundingBox())!,
    fy = (await satir.locator(".fy").boundingBox())!
  expect(kutu.x + kutu.width - (fy.x + fy.width)).toBeLessThan(24)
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

test("anlık durum renkli soket kutularıyla gösterilir", async ({ page }) => {
  await page.route("**/api/durum/**", r => {
    const c = (new URL(r.request().url()).searchParams.get("c") || "").split(",").filter(Boolean)
    return r.fulfill({
      json: {
        ok: true,
        cihazlar: Object.fromEntries(c.map(x => [decodeURIComponent(x), "bos"])),
      },
    })
  })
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
      if (await d.locator(".sk-k i.b").count()) {
        await expect(d).toHaveAttribute("aria-label", /^Şimdi: \d+ boş/)
        await expect(d.locator(".sk-t")).toContainText("boş")
        bulundu = true
      }
    }
    await page.getByRole("button", { name: "Listeye dön" }).click()
    await expect(page.locator(".dhead")).toHaveCount(0)
  }
  expect(bulundu).toBe(true)
})

test("telefonda detay yukarı çekilince arama ve süzgeçler gizlenir, detay tam ekran olur", async ({ page }) => {
  test.skip((page.viewportSize()?.width || 0) >= 900, "masaüstünde detay yan panelde")
  await ac(page)
  await listeyiAc(page)
  await page.locator(".stn").first().click()
  const b = (await page.locator(".dhead .dtx").boundingBox())!
  await page.mouse.move(b.x + 20, b.y + 10)
  await page.mouse.down()
  await page.mouse.move(b.x + 20, b.y - 60, { steps: 4 })
  await page.mouse.move(b.x + 20, 60, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator("#v-harita")).toHaveAttribute("data-s", "full")
  await expect(page.locator("#msearch")).toBeHidden()
  const v = (await page.locator("#v-harita").boundingBox())!,
    sh = (await page.locator("#sheet").boundingBox())!
  expect(Math.abs(sh.y - v.y)).toBeLessThan(2)
  await page.getByRole("button", { name: "Listeye dön" }).click()
  await expect(page.locator("#msearch")).toBeVisible()
})

test("filtre penceresi: seçim sayısı, istasyon sayısı ve Esc ile kapanma", async ({ page }) => {
  await ac(page)
  const fb = page.getByRole("button", { name: /^Filtreler/ })
  await fb.click()
  const d = page.getByRole("dialog", { name: "Harita filtreleri" })
  await expect(d).toBeVisible()
  const ok = d.locator("#mfs-ok"),
    once = await ok.innerText()
  await d.getByRole("button", { name: /^Kart indirimi/ }).click()
  await expect(d.getByRole("button", { name: /^Kart indirimi/ })).toHaveAttribute("aria-pressed", "true")
  await expect(ok).not.toHaveText(once)
  await page.keyboard.press("Escape")
  await expect(d).toBeHidden()
  await expect(page.locator("#mf-n")).toHaveText("1")
  await expect(
    page.getByRole("group", { name: "Hızlı filtreler" }).getByRole("button", { name: "Kart indirimi" }),
  ).toHaveAttribute("aria-pressed", "true")
  // Temizle her şeyi kaldırır
  await fb.click()
  await d.getByRole("button", { name: "Temizle" }).click()
  await d.locator("#mfs-ok").click()
  await expect(d).toBeHidden()
  await expect(page.locator("#mf-n")).toBeHidden()
})

test("akım türü düğmesi haritayı süzer", async ({ page }) => {
  await ac(page)
  const dc = page.getByRole("group", { name: "Akım türü" }).getByRole("button", { name: /^DC: hızlı/ })
  const once = await page.locator("#sh-h b").innerText()
  await dc.click()
  await expect(dc).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#sh-h b")).not.toHaveText(once)
})

test("yer arama: il/ilçe sonucuna dokununca yer kartı açılır", async ({ page }) => {
  await ac(page)
  const q = page.getByRole("searchbox", { name: /^Yer ara/ })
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
  await d.getByRole("searchbox", { name: "Araç ara" }).fill("t10x")
  await d.getByRole("button", { name: "Togg T10X" }).click()
  await d
    .getByRole("button", { name: /^V2 RWD Uzun Menzil/ })
    .first()
    .click()
  await expect(d).toContainText("Seçili: Togg T10X")
  await d.getByRole("button", { name: "Bitir" }).click()
  await expect(d).toBeHidden()
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem("wattkac.profil.v1") || "{}"))
  expect(p.banka).toEqual(["garanti"])
  expect(p.araclar[0].marka).toBe("Togg")
  expect(p.arac).toBe("Togg")
  await page.reload()
  await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  await expect(page.getByRole("dialog", { name: "Hızlı kurulum" })).toBeHidden()
})

test.describe("Ana siteden yönlendirme", () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/tile\.openstreetmap\.org/, r => r.fulfill({ status: 204, body: "" }))
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.kurulum", "1")
      } catch {
        /* yok */
      }
    })
  })
  test("ana sayfa haritayı açar", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveURL(/\/harita\/$/)
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
  })
  test("eski kampanya bağlantısı kampanyayla birlikte geçer", async ({ page }) => {
    await page.goto("/#g=harita&kamp=yok-boyle-bir-kampanya")
    await expect(page).toHaveURL(/\/harita\/#kamp=yok-boyle-bir-kampanya$/)
    await expect(page.locator("#mapmsg")).toContainText("süresi dolmuş")
  })
  test("bölüm çubuğundan Kampanyalar sayfasına geçilir ve haritaya dönülür", async ({ page }) => {
    await page.goto("/harita/")
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Kampanyalar" }).click()
    await expect(page).toHaveURL(/\/kampanya\/$/)
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
    await expect(page).toHaveURL(/\/harita\/$/)
  })
  test("istasyon detayındaki Hata bildir geri bildirim formunu istasyonla açar", async ({ page }) => {
    await page.goto("/harita/")
    await expect(page.locator("#sh-h")).toContainText(/\d+ istasyon/)
    await listeyiAc(page)
    await listeDurulsun(page)
    // Liste yük altında yeniden sıralanırsa ilk tıklama boşa gidebilir: detay açılana dek dene
    await expect(async () => {
      await page.locator(".stn").first().click()
      await expect(page.getByRole("link", { name: "Hata bildir" })).toBeVisible({ timeout: 2000 })
    }).toPass()
    await page.getByRole("link", { name: "Hata bildir" }).click()
    await expect(page).toHaveURL(/\/geri\/#fbs=/)
    await expect(page.locator("#fb-ctx")).toContainText("İstasyon:")
    await expect(page.getByRole("button", { name: "İstasyon / konum" })).toHaveAttribute("aria-pressed", "true")
  })
})

test("arama kutusu odakta içte siyah çerçeve çizmez; yer kartında Rota planla ve Yol üstü istasyonlar", async ({
  page,
}) => {
  await ac(page)
  const q = page.getByRole("searchbox", { name: /^Yer ara/ })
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
  await page.getByRole("searchbox", { name: /^Yer ara/ }).fill("Kadıköy")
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
  await expect(page.getByRole("group", { name: "Hızlı filtreler" }).getByRole("button")).toHaveCount(2)
  await listeyiAc(page)
  await expect(page.locator(".stn .tag.ag")).toHaveCount(0)
})

test("Shell sahasındaki Trugo istasyonunda Shell Recharge seçilince gece tarifesi gösterilmez (yalnızca listedeki Shell istasyonlarında)", async ({
  page,
}) => {
  // Shell Yeniköy (Antalya, Trugo): Shell Recharge uygulamasıyla açılabiliyor ama gece tarifesi Shell'in istasyon listesinde değil
  const ist = await (await page.request.get("/istasyonlar.json")).json()
  test.skip(!ist.istasyonlar.some((x: { i: string }) => x.i === "trugo5659"), "istasyon verisinde yok")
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

test.describe("Son konum ve bölüm çubuğu", () => {
  test("harita son bilinen konumdan açılır (İstanbul'dan değil); güncel konum gelince kaydedilir", async ({
    page,
    context,
  }) => {
    const z13: string[] = []
    page.on("request", r => {
      const m = r.url().match(/tile\.openstreetmap\.org\/(\d+)\/(\d+)\//)
      if (m) z13.push(m[1] + "/" + m[2])
    })
    await context.clearPermissions() // konum izni yok: harita yalnızca kayıtlı son konumdan açılabilir
    await page.addInitScript(() => {
      try {
        localStorage.setItem("wk.sonKonum", JSON.stringify({ lat: 36.8866, lon: 30.703, t: 1 }))
      } catch {
        /* yok */
      }
    })
    await ac(page)
    // Antalya döşemesi (z13, x≈4794) istenir; İstanbul (x≈4755) istenmez
    await expect(() => expect(z13.some(t => /^13\/479[2-7]$/.test(t))).toBe(true)).toPass()
    expect(z13.some(t => /^1[1-3]\/(475\d|118\d|237\d)$/.test(t))).toBe(false)
  })

  test("konum alınınca son konum olarak saklanır", async ({ page }) => {
    await ac(page)
    await expect(async () => {
      const k = await page.evaluate(() => JSON.parse(localStorage.getItem("wk.sonKonum") || "null"))
      expect(k?.lat).toBeCloseTo(41.043, 2)
    }).toPass()
  })

  test("haritadayken Harita düğmesine ya da logoya basmak sayfayı yenilemez", async ({ page }) => {
    await ac(page)
    await page.evaluate(() => {
      ;(window as any).__ayni = 1
    })
    await page.getByRole("navigation", { name: "Bölümler" }).getByRole("link", { name: "Harita" }).click()
    await page
      .getByRole("link", { name: /WattKaç/ })
      .first()
      .click()
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => (window as any).__ayni)).toBe(1)
  })
})
