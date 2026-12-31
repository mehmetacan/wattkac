// Yönetim paneli (PANEL_SIFRE ile giriş, HMAC imzalı çerez).
//   POST /api/panel/giris {sifre}  → imzalı çerez
//   POST /api/panel/cikis
//   GET  /api/panel/ozet?gun=30    → analiz özetleri
//   GET  /api/panel/geri-bildirim?durum=acik|tum
//   POST /api/panel/geri-bildirim {id, durum, yanit?} → "cozuldu"da yanıt kaydedilir, kişi bildirime açıksa push gider
//   GET, POST /api/panel/test-daveti → test-daveti.js
//   GET  /api/panel/kullanicilar → panel-kullanici.js
import { AYRINTI_SINIRI, YAZIM } from "./analiz.js"
import { gbCozuldu, gbTablo } from "./geri-bildirim.js"
import { b64u, enc, esit, govdeYaDa, gunTR, json } from "./ortak.js"
import { kullanicilar } from "./panel-kullanici.js"
import { testDaveti } from "./test-daveti.js"

const DURUMLAR = new Set(["yeni", "okundu", "cozuldu", "cop"])
const CEREZ = "wk_panel"
const CEREZ_GUN = 30
const DENEME_SINIRI = 10

/** HMAC-SHA256 imzası (base64url). */
async function hmac(anahtar, veri) {
  const k = await crypto.subtle.importKey("raw", enc.encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ])
  return b64u(await crypto.subtle.sign("HMAC", k, enc.encode(veri)))
}

const cerez = (deger, yas) => `${CEREZ}=${deger}; Path=/api/panel; Max-Age=${yas}; HttpOnly; Secure; SameSite=Strict`

/** İstekte süresi geçmemiş, PANEL_SIFRE ile imzalı panel çerezi var mı. */
async function oturumVar(request, env) {
  if (!env.PANEL_SIFRE) return false
  const c = (request.headers.get("cookie") || "").split(/;\s*/).find(x => x.startsWith(CEREZ + "="))
  if (!c) return false
  const [bitis, imza] = c.slice(CEREZ.length + 1).split(".")
  if (!bitis || !imza || Number(bitis) < Date.now()) return false
  return esit(imza, await hmac(env.PANEL_SIFRE, "panel:" + bitis))
}

/** Bu dakikadaki giriş denemesini sayar; sınır (tüm site için dakikada 10) aşıldıysa true. */
async function denemeSiniri(env) {
  const d = await env.DB.prepare(
    "INSERT INTO giris_deneme (dakika, sayi) VALUES (?, 1) ON CONFLICT (dakika) DO UPDATE SET sayi = sayi + 1 RETURNING sayi",
  )
    .bind(new Date().toISOString().slice(0, 16))
    .first()
  return d && d.sayi > DENEME_SINIRI
}

/** Bir günden eski deneme sayaçlarını ara sıra (girişlerin ~%10'unda) siler. */
async function eskiDenemeleriSil(env) {
  if (Math.random() >= 0.1) return
  await env.DB.prepare("DELETE FROM giris_deneme WHERE dakika < ?")
    .bind(new Date(Date.now() - 864e5).toISOString().slice(0, 16))
    .run()
}

async function giris(request, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  if (!env.PANEL_SIFRE) return json({ ok: false, hata: "Panel şifresi henüz tanımlanmadı (PANEL_SIFRE)." }, 503)
  if (await denemeSiniri(env)) return json({ ok: false, hata: "Çok fazla deneme, bir dakika sonra tekrar dene." }, 429)
  const b = await govdeYaDa(request, 1000)
  if (!b) return json({ ok: false }, 400)
  // Uzunluk sızmasın diye şifrenin kendisi değil HMAC'i karşılaştırılır
  if (!esit(await hmac("wk", String(b.sifre || "")), await hmac("wk", env.PANEL_SIFRE))) {
    await new Promise(r => setTimeout(r, 600))
    return json({ ok: false, hata: "Şifre yanlış." }, 401)
  }
  await eskiDenemeleriSil(env)
  const bitis = String(Date.now() + CEREZ_GUN * 864e5)
  const deger = bitis + "." + (await hmac(env.PANEL_SIFRE, "panel:" + bitis))
  return json({ ok: true }, 200, { "set-cookie": cerez(deger, CEREZ_GUN * 86400) })
}

/** GET /api/panel/ozet?gun=N (1–90): günlük ana olaylar, olay/değer toplamları, geri bildirim durumları, bugünkü yük. */
async function ozet(url, env) {
  const gunSayisi = Math.max(1, Math.min(90, Number(url.searchParams.get("gun")) || 30))
  const bas = gunTR(Date.now() - (gunSayisi - 1) * 864e5)
  const [gunluk, toplam, gb] = await env.DB.batch([
    env.DB.prepare(
      "SELECT gun, olay, SUM(sayi) AS n FROM analiz WHERE gun >= ? AND olay IN ('ziyaret','tekil','istasyon','kampanya','yol_tarifi','geri_bildirim') GROUP BY gun, olay ORDER BY gun",
    ).bind(bas),
    env.DB.prepare(
      "SELECT olay, deger, SUM(sayi) AS n FROM analiz WHERE gun >= ? AND olay <> ? GROUP BY olay, deger ORDER BY n DESC",
    ).bind(bas, YAZIM),
    env.DB.prepare("SELECT durum, COUNT(*) AS n FROM geri_bildirim GROUP BY durum"),
  ])
  const bugun = await env.DB.prepare(
    "SELECT COUNT(*) AS satir, COALESCE(SUM(sayi),0) AS n FROM analiz WHERE gun = ? AND olay NOT IN (?, 'asistan_noron')",
  )
    .bind(gunTR(), YAZIM)
    .first()
  return json({
    ok: true,
    bas,
    gun: gunSayisi,
    bugun: gunTR(),
    gunluk: gunluk.results,
    toplam: toplam.results,
    gb: gb.results,
    sinir: { bugun_olay: bugun.n, bugun_satir: bugun.satir, ayrinti_siniri: AYRINTI_SINIRI },
  })
}

/** Geri bildirimin durumunu değiştirir; "cozuldu"da kişiye haber verilir. */
async function durumYaz(request, env) {
  const b = await govdeYaDa(request, 2000)
  if (!b || !DURUMLAR.has(b.durum) || !Number.isInteger(b.id)) return json({ ok: false }, 400)
  await env.DB.prepare("UPDATE geri_bildirim SET durum = ? WHERE id = ?").bind(b.durum, b.id).run()
  if (b.durum === "cozuldu") return json({ ok: true, push: await gbCozuldu(env, b.id, b.yanit) })
  return json({ ok: true })
}

/** Son 200 geri bildirim; takip: 0 = kişiye haber verilemez, 1 = sitede kart, 2 = sitede kart + bildirim. */
async function gbListe(url, env) {
  await gbTablo(env)
  const kosul = url.searchParams.get("durum") === "tum" ? "g.durum != 'cop'" : "g.durum IN ('yeni','okundu')"
  const { results } = await env.DB.prepare(
    `SELECT g.*, CASE WHEN t.gb_id IS NULL THEN 0 WHEN t.endpoint IS NULL THEN 1 ELSE 2 END AS takip, t.yanit, t.push FROM geri_bildirim g LEFT JOIN gb_takip t ON t.gb_id = g.id WHERE ${kosul} ORDER BY g.id DESC LIMIT 200`,
  ).all()
  return json({ ok: true, liste: results })
}

/** /api/panel/* */
export async function panel(request, url, env) {
  const yol = url.pathname.slice("/api/panel/".length)
  if (yol === "giris") return giris(request, env)
  if (yol === "cikis") return json({ ok: true }, 200, { "set-cookie": cerez("", 0) })
  if (!(await oturumVar(request, env))) return json({ ok: false, hata: "giriş gerekli" }, 401)
  if (yol === "ozet") return ozet(url, env)
  if (yol === "test-daveti") return testDaveti(request, env)
  if (yol === "kullanicilar") return kullanicilar(url, env)
  if (yol !== "geri-bildirim") return json({ ok: false }, 404)
  return request.method === "POST" ? durumYaz(request, env) : gbListe(url, env)
}
