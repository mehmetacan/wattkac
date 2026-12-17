// WattKaç: statik site (site/) önünde küçük worker.
// Ücretsiz plan için: worker yalnızca /api/* isteklerinde çalışır (wrangler.jsonc → run_worker_first). Diğer her şey
// doğrudan statik dosyadır ve worker isteği sayılmaz. www → wattkac.com yönlendirmesi Cloudflare yönlendirme kuralıyla yapılır.
//
//   POST /api/geri-bildirim      → geri_bildirim tablosu (+ gb_takip: çözülünce kişiye haber vermek için, aşağıda)
//   POST /api/geri-bildirim/durum {liste:[{id,kod}]} → kişinin kendi geri bildirimleri çözüldü mü (sitede teşekkür kartı)
//   POST /api/olay               → analiz tablosu (çerezsiz, kişisel veri yok; gün + olay + değer başına sayaç)
//   POST /api/panel/giris        → PANEL_SIFRE ile giriş, imzalı çerez
//   POST /api/panel/cikis
//   GET  /api/panel/ozet?gun=30  → analiz özetleri
//   GET  /api/panel/geri-bildirim?durum=yeni|tum
//   POST /api/panel/geri-bildirim {id, durum, yanit?} → "cozuldu"da yanıt metni kaydedilir, kişi bildirime açıksa push gider
//   /api/bildirim/*              → web push aboneliği (aşağıda "Bildirimler")
//   GET  /api/durum/bigstation?c=95,96 → BIG Station cihazlarının anlık boş / şarjda durumu (aşağıda "Anlık durum")
//   GET  /api/durum/acropol?c=59,60   → Acropol Şarj soketlerinin anlık boş / şarjda durumu (aynı bölüm)
//   GET  /api/durum/<ağ>?c=…          → neva, lumicle, ecojet (electroop OCPI) ve solinved için aynısı (aynı bölüm)
//   GET  /api/durum/epsis?c=183,97    → EPSIS lokasyonlarının boş / dolu / toplam soket sayısı (aynı bölüm)
//   GET  /api/durum/epdk?c=14574290   → EPDK Şarj@TR istasyonunun müsait / dolu durumu (aynı bölüm)
//   GET  /api/durum/ovolt?c=1,25      → Ovolt (eski Sharz.net) istasyonlarının müsait / toplam soket sayısı (aynı bölüm)
//   /api/hesap/*                 → Google ile giriş ve profilin cihazlar arası eşitlenmesi (aşağıda "Hesap")
const ANA = "wattkac.com"
const YONLENDIR = new Set(["www.wattkac.com", "wattkac.xyz", "www.wattkac.xyz"])
const TURLER = new Set(["hata", "istasyon", "fiyat", "kampanya", "oneri", "diger"])
const DURUMLAR = new Set(["yeni", "okundu", "cozuldu", "cop"])
// Analiz: izin verilen olay adları. Değer alanı kısa bir etiket (ör. ağ adı, sayfa adı); kişisel veri içermez.
const OLAYLAR = new Set([
  "ziyaret",
  "tekil",
  "kaynak",
  "cihaz",
  "uygulama",
  "gorunum",
  "istasyon",
  "kampanya",
  "yol_tarifi",
  "yol_uygulama",
  "filtre",
  "siralama",
  "konum",
  "geri_bildirim",
  "kurulum",
  "seo_sayfa",
  "panel_disi",
])
// Ücretsiz D1 yazma sınırını (günde 100.000 satır) korumak için: günlük ziyaret bu sayıyı aşınca yalnızca ziyaret sayılır
const AYRINTI_SINIRI = 3000
const CEREZ = "wk_panel"
const CEREZ_GUN = 30

const json = (o, status = 200, h = {}) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h },
  })
const temiz = (v, n) =>
  String(v ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, n)
const gunTR = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10)

async function govde(request, max) {
  const len = Number(request.headers.get("content-length") || 0)
  if (len > max) throw new Error("uzun")
  const t = await request.text()
  if (t.length > max) throw new Error("uzun")
  return JSON.parse(t || "{}")
}

/* ---------- Geri bildirim ---------- */
async function geriBildirim(request, env) {
  if (request.method !== "POST") return json({ ok: false, hata: "yöntem" }, 405)
  let b
  try {
    b = await govde(request, 8000)
  } catch {
    return json({ ok: false, hata: "geçersiz" }, 400)
  }
  // Bot tuzağı: görünmeyen alan doluysa ya da form 3 saniyeden kısa sürede gönderildiyse sessizce kabul et, kaydetme
  if (b.web || (Number(b.sure) > 0 && Number(b.sure) < 3000)) return json({ ok: true })
  const tur = TURLER.has(b.tur) ? b.tur : "diger"
  const mesaj = temiz(b.mesaj, 2000)
  if (mesaj.length < 5) return json({ ok: false, hata: "mesaj kısa" }, 400)
  const son = await env.DB.prepare("SELECT COUNT(*) AS n FROM geri_bildirim WHERE zaman > ?")
    .bind(new Date(Date.now() - 600e3).toISOString())
    .first()
  if (son && son.n > 60) return json({ ok: false, hata: "yoğun" }, 429)
  const r = await env.DB.prepare(
    "INSERT INTO geri_bildirim (zaman, tur, mesaj, iletisim, istasyon, sayfa) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(
      new Date().toISOString(),
      tur,
      mesaj,
      temiz(b.iletisim, 120) || null,
      temiz(b.istasyon, 300) || null,
      temiz(b.sayfa, 200) || null,
    )
    .run()
  const id = r.meta && r.meta.last_row_id
  // Takip: tarayıcı rastgele bir kod üretir; sunucu yalnızca özetini saklar. Kod yalnızca o tarayıcıda durur (hesap / kişisel veri yok).
  const kod = String(b.kod || "")
  if (id && KOD.test(kod)) {
    await gbTablo(env)
    const endpoint = endpointGecerli(String(b.endpoint || "")) ? String(b.endpoint) : null
    await env.DB.prepare("INSERT OR REPLACE INTO gb_takip (gb_id, kod, endpoint) VALUES (?, ?, ?)")
      .bind(id, await ozetle(kod), endpoint)
      .run()
    return json({ ok: true, id })
  }
  return json({ ok: true })
}

/* ---------- Geri bildirim yanıtı ----------
   Geri bildirim panelde "Çözüldü" yapılınca gönderen kişiye haber verilir; hesap ya da e-posta gerekmez:
   - Sitede: form gönderilirken tarayıcı rastgele bir kod üretip kendi depolamasında saklar (sunucuda yalnızca SHA-256 özeti durur).
     Site açılınca /api/geri-bildirim/durum'a {id, kod} sorulur; çözüldüyse yanıt metniyle teşekkür kartı gösterilir.
   - Bildirimle: kişinin tarayıcısında push aboneliği varsa (kampanya bildirimleri açık ya da formda "çözülünce haber ver" seçili)
     adresi gb_takip'e yazılır; "Çözüldü"de bir kez içeriksiz push gider, metni service worker /api/bildirim/icerik'ten alır.
   gb_takip.push: null (gönderilmedi) | "gonderildi" (metin bekliyor) | "okundu" (metin alındı) | "yok" (abonelik geçersiz) */
const KOD = /^[A-Za-z0-9_-]{20,64}$/
const GB_YANIT = "Geri bildirimin için teşekkürler! Kontrol ettik, sorun çözüldü."
let gbHazir = false
async function gbTablo(env) {
  if (gbHazir) return
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS gb_takip (gb_id INTEGER PRIMARY KEY, kod TEXT NOT NULL, endpoint TEXT, yanit TEXT, cozuldu TEXT, push TEXT)",
  ).run()
  gbHazir = true
}
const ozetle = async v => b64u(await crypto.subtle.digest("SHA-256", enc.encode(v)))
async function gbDurum(request, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  let b
  try {
    b = await govde(request, 3000)
  } catch {
    return json({ ok: false }, 400)
  }
  const istek = (Array.isArray(b.liste) ? b.liste : [])
    .slice(0, 10)
    .filter(x => x && Number.isInteger(x.id) && KOD.test(String(x.kod || "")))
  if (!istek.length) return json({ ok: true, sonuc: {} })
  await gbTablo(env)
  const satir = (
    await env.DB.prepare(
      `SELECT t.gb_id, t.kod, t.yanit, g.durum FROM gb_takip t LEFT JOIN geri_bildirim g ON g.id = t.gb_id WHERE t.gb_id IN (${istek.map(() => "?").join(",")})`,
    )
      .bind(...istek.map(x => x.id))
      .all()
  ).results
  const sonuc = {}
  for (const x of istek) {
    const r = satir.find(s => s.gb_id === x.id)
    if (!r || !esit(r.kod, await ozetle(String(x.kod)))) {
      sonuc[x.id] = { durum: "yok" }
      continue
    }
    sonuc[x.id] =
      r.durum === "cozuldu"
        ? { durum: "cozuldu", yanit: r.yanit || GB_YANIT }
        : { durum: !r.durum || r.durum === "cop" ? "yok" : "acik" }
  }
  return json({ ok: true, sonuc })
}
// Panelde "Çözüldü": yanıtı kaydeder, kişinin push aboneliği varsa bir kez bildirim gönderir. Dönen: "gonderildi" | "yok" | "hata" | "takip yok"
async function gbCozuldu(env, id, yanit, gonder = fetch) {
  await gbTablo(env)
  const t = await env.DB.prepare("SELECT endpoint, push FROM gb_takip WHERE gb_id = ?").bind(id).first()
  if (!t) return "takip yok"
  await env.DB.prepare("UPDATE gb_takip SET yanit = ?, cozuldu = ? WHERE gb_id = ?")
    .bind(temiz(yanit, 300) || GB_YANIT, gunTR(), id)
    .run()
  if (!t.endpoint) return "yok"
  if (t.push === "gonderildi" || t.push === "okundu") return t.push
  await bildirimTablo(env)
  let durum = 0
  try {
    durum = (
      await gonder(t.endpoint, {
        method: "POST",
        headers: {
          authorization: await vapidBaslik(await vapid(env), t.endpoint),
          ttl: String(7 * 86400),
          urgency: "normal",
          "content-length": "0",
        },
      })
    ).status
  } catch {}
  const sonuc = durum >= 200 && durum < 300 ? "gonderildi" : durum === 404 || durum === 410 ? "yok" : "hata"
  if (sonuc !== "hata") await env.DB.prepare("UPDATE gb_takip SET push = ? WHERE gb_id = ?").bind(sonuc, id).run()
  return sonuc
}

/* ---------- Kullanım analizi ---------- */
async function olay(request, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  let b
  try {
    b = await govde(request, 4000)
  } catch {
    return json({ ok: false }, 400)
  }
  const gun = gunTR()
  const say = new Map()
  for (const x of Array.isArray(b.e) ? b.e.slice(0, 40) : []) {
    if (!Array.isArray(x)) continue
    const ad = String(x[0] || ""),
      deger = temiz(x[1], 60),
      n = Math.max(1, Math.min(50, Math.floor(Number(x[2]) || 1)))
    if (!OLAYLAR.has(ad)) continue
    const k = ad + "\u0001" + deger
    say.set(k, Math.min(50, (say.get(k) || 0) + n))
  }
  if (!say.size) return json({ ok: true })
  // Günlük ziyaret sınırı aşıldıysa ayrıntıları yazma, yalnızca ziyareti say
  const z = await env.DB.prepare("SELECT sayi FROM analiz WHERE gun = ? AND olay = 'ziyaret' AND deger = ''")
    .bind(gun)
    .first()
  const ayrinti = !z || z.sayi < AYRINTI_SINIRI
  const st = env.DB.prepare(
    "INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, ?, ?, ?) ON CONFLICT (gun, olay, deger) DO UPDATE SET sayi = sayi + excluded.sayi",
  )
  const islemler = []
  for (const [k, n] of say) {
    const [ad, deger] = k.split("\u0001")
    if (!ayrinti && ad !== "ziyaret") continue
    islemler.push(st.bind(gun, ad, deger, n))
  }
  if (islemler.length) await env.DB.batch(islemler)
  return json({ ok: true })
}

/* ---------- Panel girişi (HMAC imzalı çerez) ---------- */
const enc = new TextEncoder()
async function hmac(anahtar, veri) {
  const k = await crypto.subtle.importKey("raw", enc.encode(anahtar), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ])
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(veri)))
  return btoa(String.fromCharCode(...s))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}
function esit(a, b) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}
async function oturumVar(request, env) {
  if (!env.PANEL_SIFRE) return false
  const c = (request.headers.get("cookie") || "").split(/;\s*/).find(x => x.startsWith(CEREZ + "="))
  if (!c) return false
  const [bitis, imza] = c.slice(CEREZ.length + 1).split(".")
  if (!bitis || !imza || Number(bitis) < Date.now()) return false
  return esit(imza, await hmac(env.PANEL_SIFRE, "panel:" + bitis))
}
async function giris(request, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  if (!env.PANEL_SIFRE) return json({ ok: false, hata: "Panel şifresi henüz tanımlanmadı (PANEL_SIFRE)." }, 503)
  // Kaba kuvvet koruması: dakikada en fazla 10 deneme (tüm site için)
  const dk = new Date().toISOString().slice(0, 16)
  const d = await env.DB.prepare(
    "INSERT INTO giris_deneme (dakika, sayi) VALUES (?, 1) ON CONFLICT (dakika) DO UPDATE SET sayi = sayi + 1 RETURNING sayi",
  )
    .bind(dk)
    .first()
  if (d && d.sayi > 10) return json({ ok: false, hata: "Çok fazla deneme, bir dakika sonra tekrar dene." }, 429)
  let b
  try {
    b = await govde(request, 1000)
  } catch {
    return json({ ok: false }, 400)
  }
  const s = String(b.sifre || "")
  const ok = esit(await hmac("wk", s), await hmac("wk", env.PANEL_SIFRE))
  if (!ok) {
    await new Promise(r => setTimeout(r, 600))
    return json({ ok: false, hata: "Şifre yanlış." }, 401)
  }
  if (Math.random() < 0.1)
    await env.DB.prepare("DELETE FROM giris_deneme WHERE dakika < ?")
      .bind(new Date(Date.now() - 864e5).toISOString().slice(0, 16))
      .run()
  const bitis = String(Date.now() + CEREZ_GUN * 864e5)
  const deger = bitis + "." + (await hmac(env.PANEL_SIFRE, "panel:" + bitis))
  return json({ ok: true }, 200, {
    "set-cookie": `${CEREZ}=${deger}; Path=/api/panel; Max-Age=${CEREZ_GUN * 86400}; HttpOnly; Secure; SameSite=Strict`,
  })
}

async function ozet(url, env) {
  const gunSayisi = Math.max(1, Math.min(90, Number(url.searchParams.get("gun")) || 30))
  const bas = gunTR(Date.now() - (gunSayisi - 1) * 864e5)
  const [gunluk, toplam, gb] = await env.DB.batch([
    env.DB.prepare(
      "SELECT gun, olay, SUM(sayi) AS n FROM analiz WHERE gun >= ? AND olay IN ('ziyaret','tekil','istasyon','kampanya','yol_tarifi','geri_bildirim') GROUP BY gun, olay ORDER BY gun",
    ).bind(bas),
    env.DB.prepare(
      "SELECT olay, deger, SUM(sayi) AS n FROM analiz WHERE gun >= ? GROUP BY olay, deger ORDER BY n DESC",
    ).bind(bas),
    env.DB.prepare("SELECT durum, COUNT(*) AS n FROM geri_bildirim GROUP BY durum"),
  ])
  const bugun = await env.DB.prepare("SELECT COUNT(*) AS satir, COALESCE(SUM(sayi),0) AS n FROM analiz WHERE gun = ?")
    .bind(gunTR())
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

async function panelGeriBildirim(request, url, env) {
  if (request.method === "POST") {
    let b
    try {
      b = await govde(request, 2000)
    } catch {
      return json({ ok: false }, 400)
    }
    if (!DURUMLAR.has(b.durum) || !Number.isInteger(b.id)) return json({ ok: false }, 400)
    await env.DB.prepare("UPDATE geri_bildirim SET durum = ? WHERE id = ?").bind(b.durum, b.id).run()
    if (b.durum === "cozuldu") return json({ ok: true, push: await gbCozuldu(env, b.id, b.yanit) })
    return json({ ok: true })
  }
  await gbTablo(env)
  const durum = url.searchParams.get("durum") || "acik"
  // takip: 0 = kişiye haber verilemez, 1 = sitede kart, 2 = sitede kart + bildirim
  const sec =
    "SELECT g.*, CASE WHEN t.gb_id IS NULL THEN 0 WHEN t.endpoint IS NULL THEN 1 ELSE 2 END AS takip, t.yanit, t.push FROM geri_bildirim g LEFT JOIN gb_takip t ON t.gb_id = g.id"
  const q =
    durum === "tum"
      ? sec + " WHERE g.durum != 'cop' ORDER BY g.id DESC LIMIT 200"
      : sec + " WHERE g.durum IN ('yeni','okundu') ORDER BY g.id DESC LIMIT 200"
  const r = await env.DB.prepare(q).all()
  return json({ ok: true, liste: r.results })
}

async function panel(request, url, env) {
  const yol = url.pathname.slice("/api/panel/".length)
  if (yol === "giris") return giris(request, env)
  if (yol === "cikis")
    return json({ ok: true }, 200, {
      "set-cookie": `${CEREZ}=; Path=/api/panel; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
    })
  if (!(await oturumVar(request, env))) return json({ ok: false, hata: "giriş gerekli" }, 401)
  if (yol === "ozet") return ozet(url, env)
  if (yol === "geri-bildirim") return panelGeriBildirim(request, url, env)
  return json({ ok: false }, 404)
}

/* ---------- Bildirimler (web push) ----------
   POST /api/bildirim/abone   {abonelik:{endpoint}, profil:{banka,ag,uyg,arac,il}}  → kayıt / güncelleme (uyg: uygulama kampanyası sahipleri)
   POST /api/bildirim/cik     {endpoint}                                         → kaydı sil
   GET  /api/bildirim/anahtar                                                    → VAPID açık anahtarı
   POST /api/bildirim/icerik  {endpoint}                                         → son gönderilen bildirimin metni (service worker okur)
   Zamanlanmış görev (wrangler.jsonc → triggers.crons): profile uyan YENİ kampanyayı bildirir.
     - kampanya başına bir kez, abone başına günde en fazla bir bildirim (aynı gün iki kampanya eklenirse ikincisi ertesi gün gider)
     - yalnızca abonelikten SONRA eklenen kampanyalar (eski kampanyalar için bildirim yağmaz)
     - "kontrol": true (doğrulanmamış) kampanyalar bildirilmez
   Bildirim içeriksiz gönderilir (yalnızca VAPID imzası); böylece şifreleme gerekmez, metni cihaz /api/bildirim/icerik'ten alır.
   VAPID anahtar çifti ilk kullanımda üretilir ve D1'deki "ayar" tablosunda saklanır (elle kurulum gerekmez). */
const PUSH_HOST =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/
const ALL = "Tüm şarj istasyonları"
const TUR_BASI = 35 // ücretsiz planda çağrı başına 50 dış istek sınırı var; her çalışmada en çok bu kadar bildirim
const ABONE_SINIRI = 50000
const b64u = buf =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
let tabloHazir = false
async function bildirimTablo(env) {
  if (tabloHazir) return
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS abone (id INTEGER PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, profil TEXT NOT NULL, kayit TEXT NOT NULL, son_gun TEXT, bakildi TEXT, bekleyen TEXT)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS gonderim (abone_id INTEGER NOT NULL, kampanya TEXT NOT NULL, gun TEXT NOT NULL, PRIMARY KEY (abone_id, kampanya))",
    ),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ayar (ad TEXT PRIMARY KEY, deger TEXT NOT NULL)"),
  ])
  tabloHazir = true
}
async function vapid(env) {
  let r = await env.DB.prepare("SELECT deger FROM ayar WHERE ad = 'vapid'").first()
  if (!r) {
    const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])
    const deger = JSON.stringify({
      ozel: await crypto.subtle.exportKey("jwk", k.privateKey),
      acik: b64u(await crypto.subtle.exportKey("raw", k.publicKey)),
    })
    await env.DB.prepare("INSERT OR IGNORE INTO ayar (ad, deger) VALUES ('vapid', ?)").bind(deger).run()
    r = await env.DB.prepare("SELECT deger FROM ayar WHERE ad = 'vapid'").first()
  }
  return JSON.parse(r.deger)
}
const endpointGecerli = u => {
  try {
    const x = new URL(u)
    return x.protocol === "https:" && PUSH_HOST.test(x.hostname) && u.length < 1000
  } catch {
    return false
  }
}
const liste = (v, n) =>
  (Array.isArray(v) ? v : [])
    .filter(x => typeof x === "string")
    .map(x => temiz(x, 40))
    .filter(Boolean)
    .slice(0, n)
async function bildirim(request, url, env) {
  await bildirimTablo(env)
  const yol = url.pathname.slice("/api/bildirim/".length)
  if (yol === "anahtar") return json({ ok: true, anahtar: (await vapid(env)).acik })
  if (request.method !== "POST") return json({ ok: false }, 405)
  let b
  try {
    b = await govde(request, 6000)
  } catch {
    return json({ ok: false, hata: "geçersiz" }, 400)
  }
  const endpoint = String((b.abonelik && b.abonelik.endpoint) || b.endpoint || "")
  if (!endpointGecerli(endpoint)) return json({ ok: false, hata: "abonelik" }, 400)
  if (yol === "cik") {
    await env.DB.prepare("DELETE FROM gonderim WHERE abone_id IN (SELECT id FROM abone WHERE endpoint = ?)")
      .bind(endpoint)
      .run()
    await env.DB.prepare("DELETE FROM abone WHERE endpoint = ?").bind(endpoint).run()
    return json({ ok: true })
  }
  if (yol === "icerik") {
    // önce bekleyen geri bildirim yanıtı (bu abonelik formda kullanıldıysa), sonra kampanya bildirimi
    await gbTablo(env)
    const y = await env.DB.prepare(
      "SELECT gb_id, yanit FROM gb_takip WHERE endpoint = ? AND push = 'gonderildi' ORDER BY gb_id LIMIT 1",
    )
      .bind(endpoint)
      .first()
    if (y) {
      await env.DB.prepare("UPDATE gb_takip SET push = 'okundu' WHERE gb_id = ?").bind(y.gb_id).run()
      return json({
        ok: true,
        baslik: "WattKaç: geri bildirimin çözüldü ✅",
        metin: temiz(y.yanit || GB_YANIT, 140),
        url: "./harita/#gb=" + y.gb_id,
        tag: "wk-gb",
      })
    }
    const r = await env.DB.prepare("SELECT bekleyen FROM abone WHERE endpoint = ?").bind(endpoint).first()
    let d = null
    try {
      d = r && r.bekleyen ? JSON.parse(r.bekleyen) : null
    } catch {}
    return json(d ? { ok: true, ...d } : { ok: false })
  }
  if (yol === "abone") {
    const p = b.profil || {}
    const profil = JSON.stringify({
      banka: liste(p.banka, 30),
      ag: liste(p.ag, 40),
      uyg: liste(p.uyg, 20),
      arac: temiz(p.arac, 30),
      il: temiz(p.il, 30),
    })
    const say = await env.DB.prepare("SELECT COUNT(*) AS n FROM abone").first()
    if (say && say.n >= ABONE_SINIRI) return json({ ok: false, hata: "dolu" }, 503)
    await env.DB.prepare(
      "INSERT INTO abone (endpoint, profil, kayit) VALUES (?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET profil = excluded.profil",
    )
      .bind(endpoint, profil, gunTR())
      .run()
    return json({ ok: true })
  }
  return json({ ok: false }, 404)
}

// Kampanya verisini sitedeki kampanyalar.json'dan okur ve düz listeye çevirir (sitedeki flatten() ile aynı mantık)
async function kampanyalar(env) {
  const r = await env.ASSETS.fetch(new Request(`https://${ANA}/kampanyalar.json`))
  if (!r.ok) throw new Error("kampanyalar.json " + r.status)
  const d = await r.json(),
    bugun = gunTR(),
    out = []
  for (const b of d.bankalar || [])
    for (const o of b.offers || []) out.push({ ...o, kid: b.id, kurum: b.name, tip: "banka", st: o.st || [] })
  for (const s of d.istasyonlar || [])
    for (const o of s.own || []) out.push({ ...o, kid: s.id, kurum: s.name, tip: "ag", st: [s.name] })
  // uygulama kampanyası: birçok ağda (st), uygulama üzerinden; "kart" varsa yalnızca o bankanın kartlarıyla
  for (const u of d.uygulamalar || [])
    for (const o of u.offers || []) out.push({ ...o, kid: u.id, kurum: u.name, tip: "uygulama", st: o.st || [] })
  return out
    .filter(c => (!c.bit || c.bit >= bugun) && c.link && !c.kontrol)
    .map(c => ({ ...c, anahtar: temiz(`${c.kid}|${c.big}|${c.bas || ""}`, 120), tarih: c.eklendi || c.bas || "" }))
}
// Kampanya bu profile uyuyor mu? Yalnızca kişinin açıkça seçtiği kart / ağ / uygulama / araçla ilgili kampanyalar bildirilir.
function uyar(c, p) {
  const arac = Array.isArray(c.arac) && c.arac.length,
    iller = Array.isArray(c.iller) && c.iller.length
  if (arac && !c.arac.includes(p.arac)) return false
  if (iller && !c.iller.includes(p.il)) return false
  if (c.tip === "banka")
    return p.banka.includes(c.kid) && (!p.ag.length || c.st.includes(ALL) || c.st.some(s => p.ag.includes(s)))
  if (c.tip === "uygulama") {
    // uygulamayı ya da kampanyanın geçerli olduğu ağlardan birini seçen; kart koşulluysa ayrıca o bankanın kartı seçili olmalı
    // (kart seçili, uygulama/ağ seçilmemişse banka kampanyası gibi bildirilir)
    const sec = p.uyg.includes(c.kid) || c.st.some(s => p.ag.includes(s))
    if (c.kart) return p.banka.includes(c.kart) && (sec || (!p.ag.length && !p.uyg.length))
    return sec || !!arac
  }
  return p.ag.includes(c.kurum) || !!arac
}
async function vapidBaslik(v, endpoint) {
  const anahtar = await crypto.subtle.importKey("jwk", v.ozel, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"])
  const parca = o => b64u(enc.encode(JSON.stringify(o)))
  const govde =
    parca({ typ: "JWT", alg: "ES256" }) +
    "." +
    parca({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `https://${ANA}` })
  const imza = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, anahtar, enc.encode(govde))
  return `vapid t=${govde}.${b64u(imza)}, k=${v.acik}`
}
async function bildirimGonder(env, gonder = fetch) {
  await bildirimTablo(env)
  const gun = gunTR()
  const aboneler = (
    await env.DB.prepare(
      "SELECT id, endpoint, profil, kayit FROM abone WHERE (son_gun IS NULL OR son_gun < ?1) AND (bakildi IS NULL OR bakildi < ?1) ORDER BY id LIMIT ?2",
    )
      .bind(gun, TUR_BASI)
      .all()
  ).results
  if (!aboneler.length) return { bakilan: 0, giden: 0 }
  const C = await kampanyalar(env),
    v = await vapid(env)
  const gitmis = new Map()
  const g = await env.DB.prepare(
    `SELECT abone_id, kampanya FROM gonderim WHERE abone_id IN (${aboneler.map(() => "?").join(",")})`,
  )
    .bind(...aboneler.map(a => a.id))
    .all()
  for (const x of g.results)
    (gitmis.get(x.abone_id) || gitmis.set(x.abone_id, new Set()).get(x.abone_id)).add(x.kampanya)
  const islemler = []
  let giden = 0
  for (const a of aboneler) {
    let p
    try {
      p = JSON.parse(a.profil)
    } catch {
      p = null
    }
    p = { banka: [], ag: [], uyg: [], arac: "", il: "", ...(p || {}) }
    const eski = gitmis.get(a.id) || new Set()
    // abonelikten sonra eklenen, daha önce bildirilmemiş, profile uyan kampanyalardan en eskisi
    const c = C.filter(k => k.tarih && k.tarih >= a.kayit && !eski.has(k.anahtar) && uyar(k, p)).sort((x, y) =>
      x.tarih.localeCompare(y.tarih),
    )[0]
    if (!c) {
      islemler.push(env.DB.prepare("UPDATE abone SET bakildi = ? WHERE id = ?").bind(gun, a.id))
      continue
    }
    let durum = 0
    try {
      durum = (
        await gonder(a.endpoint, {
          method: "POST",
          headers: {
            authorization: await vapidBaslik(v, a.endpoint),
            ttl: "86400",
            urgency: "normal",
            "content-length": "0",
          },
        })
      ).status
    } catch {}
    if (durum === 404 || durum === 410) {
      // abonelik iptal edilmiş
      islemler.push(
        env.DB.prepare("DELETE FROM gonderim WHERE abone_id = ?").bind(a.id),
        env.DB.prepare("DELETE FROM abone WHERE id = ?").bind(a.id),
      )
    } else if (durum >= 200 && durum < 300) {
      giden++
      const icerik = JSON.stringify({
        baslik: temiz(`${c.kurum}: ${c.big}`, 80),
        metin: temiz(c.det, 140),
        url: "./kampanya/#bana=1",
      })
      islemler.push(
        env.DB.prepare("INSERT OR IGNORE INTO gonderim (abone_id, kampanya, gun) VALUES (?, ?, ?)").bind(
          a.id,
          c.anahtar,
          gun,
        ),
        env.DB.prepare("UPDATE abone SET son_gun = ?1, bakildi = ?1, bekleyen = ?2 WHERE id = ?3").bind(
          gun,
          icerik,
          a.id,
        ),
      )
    } // başka hata: dokunma, sonraki çalışmada yeniden denenir
  }
  if (islemler.length) await env.DB.batch(islemler)
  return { bakilan: aboneler.length, giden }
}

/* ---------- Anlık durum: BIG Station, Acropol Şarj, electroop OCPI ağları, Solinved ----------
   GET /api/durum/bigstation?c=95,96,97  → {ok, zaman, cihazlar: {"95": "bos" | "sarj" | "bilinmiyor", …}}
   GET /api/durum/acropol?c=59,60        → aynı biçim; kimlikler Acropol soket kimlikleri
   GET /api/durum/neva|lumicle|ecojet?c=L231,L230 → aynı biçim; kimlikler OCPI lokasyon kimlikleri (her lokasyon bir ünite)
   GET /api/durum/epsis?c=183,97         → {ok, zaman, guncel, cihazlar: {"183": {bos, dolu, toplam} | "bilinmiyor", …}}; kimlikler EPSIS
                                           lokasyon (istasyon) kimlikleri, sayılar soket sayısı
   GET /api/durum/solinved?c=28656       → aynı biçim; kimlikler Solinved soket (connector) kimlikleri
   Ağ yalnızca DURUM_AGLAR'daki izinli listeden seçilir; her ağın kimlik biçimi ve istek başına en çok kimlik sayısı ayrıdır.
   Ortak kurallar (her ağ için ayrı önbellek girdisi):
   - Bu uç noktaların tek kullanıcısı sitedir ve yalnızca biri haritada o ağın istasyon detayını açınca çağrılır.
     Zamanlanmış görev ya da arka planda yoklama yoktur.
   - Kaynak yanıtı GELİR GELMEZ kimlik başına tek duruma ("sarj" | "bos" | "bilinmiyor") indirgenir; diğer alanlar (ölçümler,
     şarj yüzdesi, oturum sahibi adı / plakası vb.) hiçbir yerde saklanmaz, loglanmaz, döndürülmez.
   - İndirgenmiş liste Cache API'de (her Cloudflare konumunda ayrı) DURUM_SN saniye tutulur: kullanıcı sayısından bağımsız olarak
     konum başına dakikada en çok bir yenileme. Önbellek süresi dolduğu anda aynı konumda eşzamanlı gelen birkaç istek ayrı ayrı
     yenileyebilir; Workers'ta istekler arası ortak Promise beklemek (başka isteğin G/Ç'si) güvenli olmadığından birleştirme
     yapılmaz, bu kısa pencere dışında yük değişmez. Yenileme başarısızsa DURUM_HATA_SN saniye yeniden denenmez (servis
     çöktüğünde üstüne istek yağmasın). Yenileme toplamda DURUM_SURE_MS içinde bitmezse kesilir.
   BIG Station: kaynak, BIG Station'ın kendi sistemini okuyan, giriş gerektirmeyen üçüncü taraf salt okunur servisin halka açık
     listesi (GET /api/stations, 100'erli sayfalar; yenileme başına ≈4 istek). O servisin başka hiçbir adresi çağrılmaz.
     liveStatus "offline" (ya da bilinmeyen) → "bilinmiyor"; bağlı (wifionline / gsmonline) ve status "active" → "sarj";
     bağlı ve "passive" → "bos". Ücretsiz plan: çağrı başına 50 dış istek sınırı; en çok 1 önbellek okuma + DURUM_SAYFA sayfa + 1 yazma.
   Acropol Şarj: kaynak, ağın kendi haritasının (acropolsarj.com/evsarjharitasi.aspx) kullandığı giriş gerektirmeyen tek liste
     (getAllAndFilteredStations, ≈150 KB, tüm istasyonlar tek istekte; yenileme başına 1 istek). Soket durumu (OCPP):
     Available → "bos"; Preparing / Charging / SuspendedEV / SuspendedEVSE / Finishing → "sarj" (soket dolu);
     Closed (çevrimdışı), Faulted, Unavailable, Reserved ve bilinmeyenler → "bilinmiyor".
   Neva Şarj, Lumicle, Ecojet: kaynak, ağların haritasının (electroop.io/chargestations/index?company=<ağ>) kullandığı giriş
     gerektirmeyen OCPI 2.2 "locations" listesi (<ağ>.mapcontentpartners.service.electroop.io/2.2/locations). Tek lokasyon ucu
     (/locations/{id}) yok (404) ve sayfalama parametreleri yok sayılıyor: yenileme başına tüm liste, 1 istek (50–650 KB; sıkıştırılmış
     5–60 KB). CPU sınırı için JSON.parse yapılmaz: metin yalnızca '{"id":"…","country_code"' (lokasyon başı) ve
     '"evse_id":"…","status":"…"' (EVSE durumu) kalıplarıyla taranır; başka alan okunmaz. Biçim değişirse sonuç boş çıkar → hata.
     OCPI 2.2 EVSE durumu: AVAILABLE → "bos"; CHARGING ve BLOCKED (soketin önü/park yeri dolu) → "sarj"; RESERVED, OUTOFORDER,
     INOPERATIVE, PLANNED, REMOVED, UNKNOWN ve bilinmeyenler → "bilinmiyor" (Acropol'deki Reserved gibi).
     Otopriz aynı platformda ama listesi 1,2 MB: metne çevirip taramak ≈10–15 ms CPU (ücretsiz plan sınırı 10 ms); eklenmedi.
     EPSIS de electroop'taydı; electroop Cloudflare'e 403 verdiği için EPSIS artık kendi haritasının ucundan (aşağıda) okunur.
   EPSIS: kaynak, ağın kendi haritasının (www.epsis.net/lokasyonlar) kullandığı https://www.epsis.net/api/public/locations?lang=tr
     (GeoJSON, ≈100 KB, tüm istasyonlar tek istekte; yenileme başına 1 istek). EPSIS telefonda izin verdi (14 Kasım 2026): 'siteden
     alabilirsiniz, kaynaklarımız açık'. robots.txt /api/ yasağı bu izinle aşılıyor; yalnızca /api/public/locations kullanılır (başka
     /api/ yolu çağrılmaz). Alanlar (EPSIS'in map.js / map-shared.js kodundan): properties.id lokasyon kimliği, aa/ad müsait AC/DC
     soket, ta/td toplam AC/DC soket, bb dolu (şarjda / bloke / rezerve) soket, st lokasyon durumu (m bakımda, p yakında). Yalnızca
     bunlar okunur: boş = aa+ad, dolu = bb, toplam = ta+td; kalan (arızalı, çevrimdışı, bilinmeyen) sitede "durumu bilinmiyor" olur.
     EPSIS sunucusu sayıları kendi kaynağından (electroop) yeniler; meta.updated_at son yenileme, meta.stale yenilemenin aksadığını
     bildirir. meta.stale true ise ya da meta.updated_at EPSIS_TAZE_DK dakikadan eskiyse (veya okunamıyorsa) tüm kimlikler
     "bilinmiyor" döner: bayat sayı gösterilmez. Bayatlık her istekte önbellekteki "guncel" ile yeniden hesaplanır.
   Solinved: kaynak, ağın haritası (solinvedcharge.com) olan Doldur CPMS kiracı sayfası (GetChargePointLocationsMap?tenantCode=SOL,
     ≈55 KB HTML; yenileme başına 1 istek). Sayfadaki chargePointsData dizisinden yalnızca soket kimliği ve lastStatus (OCPP) okunur;
     eşleme Acropol ile aynı. */
const DURUM_SN = 60,
  DURUM_HATA_SN = 30,
  DURUM_SURE_MS = 6000,
  DURUM_SAYFA = 10,
  DURUM_EN_COK = 20
const DURUM_UA = "WattKac/1.0 (+https://wattkac.com; anlik durum)"
const DURUM_BASLIK = { "user-agent": DURUM_UA, accept: "application/json" }
const BIG_URL = "https://bsx-reverse.ee-w.workers.dev/api/stations?offset={o}&limit=100"
const BAGLI = new Set(["wifionline", "gsmonline"])
const ACROPOL_URL = "https://ipi8yuvwgw.eu-central-1.awsapprunner.com/api/getAllAndFilteredStations"
const ACROPOL_DOLU = new Set(["preparing", "charging", "suspendedev", "suspendedevse", "finishing"])
const OCPI_URL = "https://{}.mapcontentpartners.service.electroop.io/2.2/locations"
const OCPI_DURUM = { AVAILABLE: "bos", CHARGING: "sarj", BLOCKED: "sarj" }
const OCPI_KALIP =
  /\{"id":"([A-Za-z0-9][A-Za-z0-9_-]{0,39})","country_code"|"evse_id":"[^"]{0,80}","status":"([A-Z_]{1,20})"/g
const SOL_URL = "https://cpms-api.doldurapp.com/ChargePoint/GetChargePointLocationsMap?tenantCode=SOL"
// EPSIS telefonda izin verdi (14 Kasım 2026): 'siteden alabilirsiniz, kaynaklarımız açık'. robots.txt /api/ yasağı bu izinle
// aşılıyor; yalnızca /api/public/locations kullanılır.
const OVOLT_URL = "https://mobil-api.ovolt.com.tr/api/App/stations/cards" // ovolt.com.tr/istasyon-haritasi'nın kullandığı liste
const EPSIS_URL = "https://www.epsis.net/api/public/locations?lang=tr"
const EPSIS_TAZE_DK = 15
// EPDK Şarj@TR anlık durumu api.wattkac.com'dan (sarjtr Worker IP'lerini engelliyor); anahtar Worker secret'ı EPDK_API_KEY
const EPDK_API = "https://api.wattkac.com"

// ASTOR Şarj: kendi sunucumuz api.wattkac.com/api/astor (Oracle; Astor'un eChargo haritasının listesini aktarır, X-API-Key =
// EPDK_API_KEY). Lokasyon kimliği → {bos, dolu, ariza, toplam}; soket durumu available | busy | broked, maintenance: bakımda.
const ASTOR_API = `${EPDK_API}/api/astor`
const uuidKimlik = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
function astorListe(j) {
  const l = Array.isArray(j) ? j : j && (j.stations || j.items || j.data || (j.result && j.result.items))
  return Array.isArray(l) ? l : null
}
async function astorCek(getir, signal, env) {
  if (!env || !env.EPDK_API_KEY) throw new Error("durum anahtar yok")
  const r = await getir(`${ASTOR_API}/stations`, {
    headers: { accept: "application/json", "X-API-Key": env.EPDK_API_KEY },
    signal,
  })
  if (!r.ok) throw new Error("durum " + r.status)
  let liste = astorListe(await r.json())
  if (!liste) throw new Error("durum biçim")
  const harita = {}
  for (const s of liste) {
    const id = String((s && (s.location_id || s.id)) || "")
    if (!uuidKimlik(id)) continue
    const h = harita[id] || (harita[id] = { bos: 0, dolu: 0, ariza: 0, toplam: 0 })
    for (const c of Array.isArray(s.connectors) ? s.connectors : []) {
      h.toplam++
      if (c && (c.maintenance || c.state === "broked")) h.ariza++
      else if (c && c.state === "available") h.bos++
      else if (c && c.state === "busy") h.dolu++
    }
  }
  liste = null
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return harita
}

// EPDK toplu: api.wattkac.com/api/stations (Şarj@TR istasyon listesi; her istasyonda "available"). Listede birçok istasyonun
// durumu tek istekle (ayrı ayrı /availability yerine). Yanıt ~2,5 MB: JSON ayrıştırılmaz, yalnızca istasyon kimliği ("id":…,"lat")
// ve ardından gelen "available" alanı sırayla okunur (soket kimlikleri "lat" ile gelmediği için karışmaz).
const EPDK_TOPLU_KALIP = /"id":(\d{6,10}),"lat"|"available":(true|false)/g
async function epdkTopluCek(getir, signal, env) {
  if (!env || !env.EPDK_API_KEY) throw new Error("durum anahtar yok")
  const r = await getir(`${EPDK_API}/api/stations`, {
    headers: { accept: "application/json", "X-API-Key": env.EPDK_API_KEY },
    signal,
  })
  if (!r.ok) throw new Error("durum " + r.status)
  let metin = await r.text()
  const harita = {}
  let id = null
  for (const m of metin.matchAll(EPDK_TOPLU_KALIP)) {
    if (m[1]) id = m[1]
    else if (id) {
      harita[id] = m[2] === "true" ? "bos" : "sarj"
      id = null
    }
  }
  metin = null
  if (Object.keys(harita).length < 1000) throw new Error("durum boş")
  return harita
}

// BIG Station: tek cihaz kaydı → durum (yalnızca status ve liveStatus okunur)
function cihazDurumu(x) {
  if (!BAGLI.has(x.liveStatus)) return "bilinmiyor"
  return x.status === "active" ? "sarj" : x.status === "passive" ? "bos" : "bilinmiyor"
}
// OCPP soket durumu → durum (Acropol status, Solinved lastStatus)
function ocppDurumu(v) {
  const st = typeof v === "string" ? v.toLowerCase() : ""
  return st === "available" ? "bos" : ACROPOL_DOLU.has(st) ? "sarj" : "bilinmiyor"
}
// Acropol: tek soket kaydı → durum (yalnızca status okunur)
const soketDurumu = x => ocppDurumu(x.status)
const kimlikGecerli = id => /^\d{1,9}$/.test(id)
const ocpiKimlik = id => /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(id)
// Kayıtları indirgenmiş haritaya ekler (BIG sayfalaması sabit sıralı değil: aynı kimlik iki kez gelirse ilki kalır)
function durumEkle(harita, liste, durumu = cihazDurumu) {
  for (const x of liste) {
    if (!x || typeof x !== "object") continue
    const id = String(x.id ?? "")
    if (kimlikGecerli(id) && !(id in harita)) harita[id] = durumu(x)
  }
}
async function bigCek(getir, signal) {
  const harita = {}
  for (let sayfa = 0; sayfa < DURUM_SAYFA; sayfa++) {
    const r = await getir(BIG_URL.replace("{o}", String(sayfa * 100)), { headers: DURUM_BASLIK, signal })
    if (!r.ok) throw new Error("durum " + r.status)
    let liste = (await r.json()).stations // ham yanıt yalnızca bu blokta yaşar
    if (!Array.isArray(liste)) throw new Error("durum biçim")
    const n = liste.length
    durumEkle(harita, liste)
    liste = null
    if (n < 100) return harita
  }
  throw new Error("durum sayfa")
}
async function acropolCek(getir, signal) {
  const r = await getir(ACROPOL_URL, { headers: DURUM_BASLIK, signal })
  if (!r.ok) throw new Error("durum " + r.status)
  let liste = (await r.json()).data // ham yanıt yalnızca bu blokta yaşar
  if (!Array.isArray(liste)) throw new Error("durum biçim")
  const harita = {}
  for (const ist of liste) {
    for (const u of ist && Array.isArray(ist.unites) ? ist.unites : []) {
      if (u && Array.isArray(u.sockets)) durumEkle(harita, u.sockets, soketDurumu)
    }
  }
  liste = null
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return harita
}
// electroop OCPI: metin taranır (yukarıda); lokasyon kimliği → ilk EVSE'nin durumu. Ham metin yalnızca bu blokta yaşar.
async function ocpiCek(sirket, getir, signal) {
  const r = await getir(OCPI_URL.replace("{}", sirket), { headers: DURUM_BASLIK, signal })
  if (!r.ok) throw new Error("durum " + r.status)
  let t = await r.text()
  const harita = Object.create(null),
    kalip = new RegExp(OCPI_KALIP)
  let id = null
  for (let m; (m = kalip.exec(t));) {
    if (m[1] !== undefined) id = m[1]
    else if (id !== null) {
      if (!(id in harita)) harita[id] = OCPI_DURUM[m[2]] || "bilinmiyor"
      id = null
    }
  }
  t = null
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return { ...harita }
}
// Solinved: sayfadaki chargePointsData → soket kimliği → durum (yalnızca connectors[].id ve lastStatus okunur)
async function solCek(getir, signal) {
  const r = await getir(SOL_URL, { headers: { ...DURUM_BASLIK, accept: "text/html" }, signal })
  if (!r.ok) throw new Error("durum " + r.status)
  let t = await r.text()
  const m = /const\s+chargePointsData\s*=\s*'(.*?)';/s.exec(t)
  t = null
  if (!m) throw new Error("durum biçim")
  let liste = JSON.parse(m[1]) // ham dizi yalnızca bu blokta yaşar
  if (!Array.isArray(liste)) throw new Error("durum biçim")
  const harita = {}
  for (const s of liste) {
    for (const u of s && Array.isArray(s.chargeUnits) ? s.chargeUnits : []) {
      for (const c of u && Array.isArray(u.connectors) ? u.connectors : []) {
        const id = String(c && c.id != null ? c.id : "")
        if (kimlikGecerli(id) && !(id in harita)) harita[id] = ocppDurumu(c.lastStatus)
      }
    }
  }
  liste = null
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return harita
}
// Ovolt (eski Sharz.net): ağın kendi haritasının (ovolt.com.tr/istasyon-haritasi) kullandığı, giriş gerektirmeyen tek liste
// (POST, gövde "[]"; ≈110 KB, tüm istasyonlar tek istekte; yenileme başına 1 istek). Yalnızca id ile ac.text / dc.text ("müsait/toplam")
// okunur → istasyon kimliği → {bos, dolu, toplam}. "dolu" = müsait olmayan soket: şarjda ya da hizmet dışı (kaynak ayırmıyor).
const oran = t => {
  const m = /^(\d{1,3})\/(\d{1,3})$/.exec(String(t || ""))
  return m && +m[1] <= +m[2] ? [+m[1], +m[2]] : null
}
async function ovoltCek(getir, signal) {
  const r = await getir(OVOLT_URL, {
    method: "POST",
    headers: { ...DURUM_BASLIK, "content-type": "application/json" },
    body: "[]",
    signal,
  })
  if (!r.ok) throw new Error("durum " + r.status)
  let j = await r.json()
  const liste = (j && j.result && j.result.stations) || (j && j.stations)
  j = null
  if (!Array.isArray(liste)) throw new Error("durum biçim")
  const harita = {}
  for (const s of liste) {
    const id = String(s && s.id != null ? s.id : "")
    if (!kimlikGecerli(id) || id in harita) continue
    const ac = oran(s.ac && s.ac.text),
      dc = oran(s.dc && s.dc.text)
    if (!ac || !dc || !(ac[1] + dc[1])) {
      harita[id] = "bilinmiyor"
      continue
    }
    const bos = ac[0] + dc[0],
      toplam = ac[1] + dc[1]
    harita[id] = { bos, dolu: toplam - bos, toplam }
  }
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return harita
}
// EPSIS: lokasyon kimliği → {bos, dolu, toplam} (yalnızca id, aa, ad, ta, td, bb, st okunur) + meta güncelliği.
// Ham yanıt yalnızca bu blokta yaşar.
const sayi = v => (Number.isInteger(v) && v >= 0 && v <= 999 ? v : null)
async function epsisCek(getir, signal) {
  const r = await getir(EPSIS_URL, { headers: DURUM_BASLIK, signal })
  if (!r.ok) throw new Error("durum " + r.status)
  let j = await r.json()
  const liste = j && j.data && j.data.features,
    meta = (j && j.meta) || {}
  if (!Array.isArray(liste)) throw new Error("durum biçim")
  const harita = {}
  for (const f of liste) {
    const p = f && f.properties
    if (!p || typeof p !== "object") continue
    const id = String(p.id ?? "")
    if (!kimlikGecerli(id) || id in harita) continue
    const aa = sayi(p.aa),
      ad = sayi(p.ad),
      ta = sayi(p.ta),
      td = sayi(p.td),
      bb = sayi(p.bb)
    if (
      p.st === "m" ||
      p.st === "p" ||
      [aa, ad, ta, td, bb].includes(null) ||
      aa > ta ||
      ad > td ||
      aa + ad + bb > ta + td ||
      !(ta + td)
    ) {
      harita[id] = "bilinmiyor"
      continue
    }
    harita[id] = { bos: aa + ad, dolu: bb, toplam: ta + td }
  }
  const guncel =
    meta.stale === false && typeof meta.updated_at === "string" && meta.updated_at.length <= 40 ? meta.updated_at : null
  j = null
  if (!Object.keys(harita).length) throw new Error("durum boş")
  return { c: harita, guncel }
}
// EPSIS verisi taze mi (meta.stale false ve updated_at son EPSIS_TAZE_DK dakika içinde; saat farkı için 2 dk ileriye izin)
function epsisTaze(guncel, simdi = Date.now()) {
  const t = typeof guncel === "string" ? Date.parse(guncel) : NaN
  return Number.isFinite(t) && simdi - t <= EPSIS_TAZE_DK * 60000 && t - simdi <= 120000
}
// Tek istasyon: /api/durum/epdk?c=14621635 → {ok, zaman, cihazlar: {"14621635": "bos" | "sarj"}}; 60 sn önbellek
async function epdkIstek(request, url, env, ctx) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const id = String(url.searchParams.get("c") || "")
  if (!/^\d{6,10}$/.test(id)) return json({ ok: false, hata: "c" }, 400)
  if (!env.EPDK_API_KEY) return json({ ok: false, neden: "anahtar yok" }, 503)
  const onb = typeof caches !== "undefined" && caches.default,
    anahtar = `https://wattkac.com/__durum/epdk/${id}`
  if (onb) {
    const h = await onb.match(anahtar).catch(() => null)
    if (h) return h
  }
  const ac = new AbortController(),
    zam = setTimeout(() => ac.abort(), DURUM_SURE_MS)
  let r
  try {
    r = await fetch(`${EPDK_API}/api/station/${id}/availability`, {
      headers: { "X-API-Key": env.EPDK_API_KEY },
      signal: ac.signal,
    })
  } catch {
    return json({ ok: false, neden: "erişilemedi" }, 503)
  } finally {
    clearTimeout(zam)
  }
  if (r.status === 404)
    return json({ ok: true, zaman: new Date().toISOString(), cihazlar: { [id]: "bilinmiyor" } }, 200, {
      "cache-control": "public, max-age=60",
    })
  if (!r.ok) return json({ ok: false, neden: "durum " + r.status }, 503)
  const j = await r.json().catch(() => null)
  if (!j || typeof j.available !== "boolean") return json({ ok: false, neden: "biçim" }, 503)
  const yanit = json(
    { ok: true, zaman: new Date().toISOString(), cihazlar: { [id]: j.available ? "bos" : "sarj" } },
    200,
    { "cache-control": "public, max-age=60" },
  )
  if (onb) ctx.waitUntil(onb.put(anahtar, yanit.clone()).catch(() => {}))
  return yanit
}
const ocpiAg = sirket => ({
  anahtar: `https://wattkac.com/__durum/${sirket}`,
  cek: (g, s) => ocpiCek(sirket, g, s),
  kimlik: ocpiKimlik,
  enCok: 40,
})
// İzinli ağlar. kimlik: kimlik biçimi (yoksa 1–9 haneli sayı), enCok: istek başına en çok kimlik (yoksa DURUM_EN_COK)
const DURUM_AGLAR = {
  bigstation: { anahtar: "https://wattkac.com/__durum/bigstation", cek: bigCek },
  acropol: { anahtar: "https://wattkac.com/__durum/acropol", cek: acropolCek },
  neva: ocpiAg("nevasarj"),
  // EPSIS: kendi haritasının ucu (electroop'taki eski "epsis" girdisinin yerine); guncellik: meta güncelliği denetlenir
  epsis: { anahtar: "https://wattkac.com/__durum/epsis", cek: epsisCek, guncellik: true },
  lumicle: ocpiAg("lumicle"),
  ecojet: ocpiAg("ecojet"),
  solinved: { anahtar: "https://wattkac.com/__durum/solinved", cek: solCek },
  ovolt: { anahtar: "https://wattkac.com/__durum/ovolt", cek: ovoltCek },
  astor: { anahtar: "https://wattkac.com/__durum/astor", cek: astorCek, kimlik: uuidKimlik, enCok: 40 },
  epdkt: {
    anahtar: "https://wattkac.com/__durum/epdkt",
    cek: epdkTopluCek,
    kimlik: id => /^\d{6,10}$/.test(id),
    enCok: 40,
  },
}
async function durumCek(ag, getir, env) {
  const ac = new AbortController(),
    zam = setTimeout(() => ac.abort(), DURUM_SURE_MS)
  try {
    const a = DURUM_AGLAR[ag],
      c = await a.cek(getir, ac.signal, env)
    return a.guncellik
      ? { zaman: new Date().toISOString(), c: c.c, guncel: c.guncel }
      : { zaman: new Date().toISOString(), c }
  } finally {
    clearTimeout(zam)
  }
}
const durumYanit = (o, sn) =>
  new Response(JSON.stringify(o), { headers: { "content-type": "application/json", "cache-control": `max-age=${sn}` } })
async function durumAnlik(ag, ctx, getir, env) {
  const onb = typeof caches !== "undefined" && caches.default,
    anahtar = DURUM_AGLAR[ag].anahtar
  if (onb) {
    try {
      const h = await onb.match(anahtar)
      if (h) {
        const d = await h.json(),
          yas = Date.now() - Date.parse(d.zaman)
        if (yas >= 0 && yas < (d.hata ? DURUM_HATA_SN : DURUM_SN) * 1000) return d
      }
    } catch {}
  }
  let d
  try {
    d = await durumCek(ag, getir, env)
  } catch (e) {
    // neden yalnızca bizim kısa iletimiz (ör. "durum 403", "durum boş", AbortError); kaynak yanıtından metin taşınmaz
    const m = String((e && e.message) || (e && e.name) || "")
    d = {
      zaman: new Date().toISOString(),
      hata: 1,
      neden: /^(durum [0-9a-zçğıöşü ]{1,12}|AbortError|TypeError)$/i.test(m) ? m : "diğer",
    }
  }
  if (onb) {
    const yaz = onb.put(anahtar, durumYanit(d, d.hata ? DURUM_HATA_SN : DURUM_SN)).catch(() => {})
    if (ctx && ctx.waitUntil) ctx.waitUntil(yaz)
    else await yaz
  }
  return d
}
async function durumIstek(ag, request, url, ctx, getir = fetch, env) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const a = DURUM_AGLAR[ag],
    gecerli = a.kimlik || kimlikGecerli,
    enCok = a.enCok || DURUM_EN_COK
  const ham = String(url.searchParams.get("c") || "")
  const ids = [...new Set(ham.split(","))]
  if (!ham || ham.length > (a.kimlik ? enCok * 41 : 220) || ids.length > enCok || !ids.every(gecerli))
    return json({ ok: false, hata: "c" }, 400)
  let d
  try {
    d = await durumAnlik(ag, ctx, getir, env)
  } catch {
    d = { hata: 1 }
  }
  if (d.hata || !d.c) return json({ ok: false, neden: d.neden || "diğer" }, 503)
  const cihazlar = {},
    bayat = a.guncellik && !epsisTaze(d.guncel) // bayat veri: tüm kimlikler "bilinmiyor"
  for (const id of ids) cihazlar[id] = !bayat && Object.prototype.hasOwnProperty.call(d.c, id) ? d.c[id] : "bilinmiyor"
  const o = a.guncellik
    ? { ok: true, zaman: d.zaman, guncel: d.guncel || null, cihazlar }
    : { ok: true, zaman: d.zaman, cihazlar }
  return json(o, 200, { "cache-control": "public, max-age=60" })
}

/* ---------- Yol üstü: iki nokta arasındaki karayolu ----------
   Site "Yol üstü" listesinde gidilen yolun yakınındaki istasyonları sıralamak için yolun çizgisini ister (yol tarifi / şarj planı değildir).
   Kaynak OSRM (OpenStreetMap verisiyle yol bulma, router.project-osrm.org). Ziyaretçinin IP'si dış hizmete gitmez (istek Worker'dan çıkar);
   uçlar ~100 m'ye yuvarlanır, sonuç 7 gün önbellekte kalır (aynı yol yeniden sorulmaz). Yanıt: {ok, km, dk, p: [[enlem, boylam], ...]};
   çizgi Douglas–Peucker ile ~40 m hassasiyete sadeleştirilir (istasyonun yola uzaklığı km düzeyinde ölçülür). */
const ROTA_URL = "https://router.project-osrm.org/route/v1/driving/"
const ROTA_SN = 7 * 86400,
  ROTA_SURE_MS = 9000,
  ROTA_TOL_M = 40
const NOKTA = /^(-?\d{1,2}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/
function rotaNokta(v) {
  const m = NOKTA.exec(v || "")
  if (!m) return null
  const a = +m[1],
    o = +m[2]
  if (a < 35.5 || a > 42.5 || o < 25.5 || o > 45) return null // Türkiye
  return [Math.round(a * 1000) / 1000, Math.round(o * 1000) / 1000]
}
// Douglas–Peucker (yinelemesiz); noktalar [enlem, boylam], uzaklık metre (yerel düzlem yaklaşımı)
function sadele(p, tolM) {
  const k = sadeleI(p, tolM)
  return k.map(i => p[i])
}
function sadeleI(p, tolM) {
  if (p.length < 3) return p.map((_, i) => i)
  const k = Math.cos((p[0][0] * Math.PI) / 180),
    M = 111320
  const xy = p.map(([a, o]) => [o * k * M, a * M])
  const tut = new Uint8Array(p.length)
  tut[0] = tut[p.length - 1] = 1
  const yigin = [[0, p.length - 1]]
  while (yigin.length) {
    const [i, j] = yigin.pop()
    const [x1, y1] = xy[i],
      [x2, y2] = xy[j],
      dx = x2 - x1,
      dy = y2 - y1,
      L = dx * dx + dy * dy
    let enU = -1,
      enI = -1
    for (let n = i + 1; n < j; n++) {
      const [x, y] = xy[n]
      let t = L ? ((x - x1) * dx + (y - y1) * dy) / L : 0
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const ex = x1 + t * dx - x,
        ey = y1 + t * dy - y,
        u = ex * ex + ey * ey
      if (u > enU) {
        enU = u
        enI = n
      }
    }
    if (enI > 0 && enU > tolM * tolM) {
      tut[enI] = 1
      yigin.push([i, enI], [enI, j])
    }
  }
  const out = []
  for (let n = 0; n < p.length; n++) if (tut[n]) out.push(n)
  return out
}
async function rotaIstek(request, url, ctx, getir = fetch) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const a = rotaNokta(url.searchParams.get("a")),
    b = rotaNokta(url.searchParams.get("b"))
  if (!a || !b) return json({ ok: false, hata: "nokta" }, 400)
  const onb = typeof caches !== "undefined" && caches.default,
    anahtar = `https://wattkac.com/__rota3/${a.join(",")}/${b.join(",")}`
  if (onb) {
    const v = await onb.match(anahtar)
    if (v) return v
  }
  const ac = new AbortController(),
    zam = setTimeout(() => ac.abort(), ROTA_SURE_MS)
  let j
  try {
    const r = await getir(
      `${ROTA_URL}${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson&steps=false&alternatives=3&annotations=duration`,
      {
        headers: {
          "user-agent": "WattKac/1.0 (+https://wattkac.com; yol ustu istasyonlar)",
          accept: "application/json",
        },
        signal: ac.signal,
      },
    )
    if (!r.ok) return json({ ok: false, hata: "yol hizmeti" }, 502)
    j = await r.json()
  } catch {
    return json({ ok: false, hata: "yol hizmeti" }, 502)
  } finally {
    clearTimeout(zam)
  }
  // Alternatif güzergâhlar (OSRM en çok 3): ilki en hızlısı. Yanıtın üst alanları ilk güzergâh; "alt" hepsi (site seçtirir).
  const yollar = (j && j.code === "Ok" && Array.isArray(j.routes) ? j.routes : [])
    .filter(rt => rt.geometry && Array.isArray(rt.geometry.coordinates) && rt.geometry.coordinates.length > 1)
    .slice(0, 3)
    .map(rt => {
      const tam = rt.geometry.coordinates.map(([o, e]) => [e, o]),
        k = sadeleI(tam, ROTA_TOL_M)
      const o = {
        km: Math.round(rt.distance / 100) / 10,
        dk: Math.round(rt.duration / 60),
        p: k.map(i => [Math.round(tam[i][0] * 1e5) / 1e5, Math.round(tam[i][1] * 1e5) / 1e5]),
      }
      // t: başlangıçtan o noktaya OSRM sürüş süresi (sn); rota planlamada yolun her parçasındaki ortalama hız (tüketim) için
      const sure = (rt.legs || []).flatMap(l =>
        l.annotation && Array.isArray(l.annotation.duration) ? l.annotation.duration : [],
      )
      if (sure.length === tam.length - 1) {
        const kum = [0]
        for (const d of sure) kum.push(kum[kum.length - 1] + d)
        o.t = k.map(i => Math.round(kum[i]))
      }
      return o
    })
  if (!yollar.length) return json({ ok: false, hata: "yol yok" }, 404)
  const yanit = json({ ok: true, ...yollar[0], alt: yollar }, 200, { "cache-control": `public, max-age=${ROTA_SN}` })
  if (onb && ctx) ctx.waitUntil(onb.put(anahtar, yanit.clone()).catch(() => {}))
  return yanit
}

/* Yol üstü sapması: istasyona uğrayıp aynı yola dönmek yolu ne kadar uzatır?
   Her istasyon için site, yolun üzerinde istasyondan ~5 km önceki (A) ve ~5 km sonraki (B) noktayı yolun yönüyle birlikte gönderir.
   Sapma = (A → istasyon) + (istasyon → B) − (A → B). A ve B yolun yönüne kilitlenir (bearings), böylece bölünmüş yolda karşı şeride
   oturtulmaz: karşı taraftaki istasyon için bir sonraki dönüşe gidip gelmek de hesaba girer. Tek OSRM "table" isteğiyle en çok
   SAPMA_EN_COK istasyon. Yanıt: {ok, l: [[metre, saniye] | null, ...]} (istek sırasıyla). Aynı istek 7 gün önbellekte. */
const SAPMA_URL = "https://router.project-osrm.org/table/v1/driving/",
  SAPMA_EN_COK = 40
function tr5(a, o) {
  return a >= 35.5 && a <= 42.5 && o >= 25.5 && o <= 45 ? [Math.round(a * 1e5) / 1e5, Math.round(o * 1e5) / 1e5] : null
}
async function sapmaIstek(request, ctx, getir = fetch) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  let g
  try {
    g = await govde(request, 8000)
  } catch {
    return json({ ok: false, hata: "istek" }, 400)
  }
  const l = Array.isArray(g && g.l) ? g.l : null
  if (!l || !l.length || l.length > SAPMA_EN_COK) return json({ ok: false, hata: "istek" }, 400)
  const S = [],
    A = [],
    B = []
  for (const x of l) {
    if (!Array.isArray(x) || x.length !== 8 || !x.every(v => typeof v === "number" && Number.isFinite(v)))
      return json({ ok: false, hata: "istek" }, 400)
    const s = tr5(x[0], x[1]),
      a = tr5(x[2], x[3]),
      b = tr5(x[5], x[6])
    if (!s || !a || !b) return json({ ok: false, hata: "nokta" }, 400)
    S.push(s)
    A.push([...a, Math.round(((x[4] % 360) + 360) % 360)])
    B.push([...b, Math.round(((x[7] % 360) + 360) % 360)])
  }
  const n = l.length,
    nok = [...A, ...S, ...B]
  const yol = nok.map(p => `${p[1]},${p[0]}`).join(";")
  const yon = nok.map(p => (p.length > 2 ? `${p[2]},45` : "")).join(";")
  const sira = (b, k) => Array.from({ length: k }, (_, i) => b + i).join(";")
  // Yol noktaları önce 100 m içinde ve yol yönünde aranır; biri oturmazsa (OSRM NoSegment) tüm grup düşmesin diye yarıçapsız yeniden denenir
  const url = yr =>
    `${SAPMA_URL}${yol}?sources=${sira(0, 2 * n)}&destinations=${sira(n, 2 * n)}&annotations=distance,duration&bearings=${yon}` +
    (yr ? "&radiuses=" + nok.map(p => (p.length > 2 ? "100" : "unlimited")).join(";") : "")
  const onb = typeof caches !== "undefined" && caches.default,
    anahtar = "https://wattkac.com/__sapma/" + (await ozetle(url(true)))
  if (onb) {
    const v = await onb.match(anahtar)
    if (v) return v
  }
  const cek = async u => {
    const ac = new AbortController(),
      zam = setTimeout(() => ac.abort(), ROTA_SURE_MS)
    try {
      const r = await getir(u, {
        headers: { "user-agent": "WattKac/1.0 (+https://wattkac.com; yol ustu sapma)", accept: "application/json" },
        signal: ac.signal,
      })
      const v = await r.json().catch(() => null)
      return v && v.code === "Ok" ? v : null
    } catch {
      return null
    } finally {
      clearTimeout(zam)
    }
  }
  const j = (await cek(url(true))) || (await cek(url(false)))
  if (!j || !Array.isArray(j.distances) || !Array.isArray(j.durations))
    return json({ ok: false, hata: "yol hizmeti" }, 502)
  // satırlar: A0..An-1, S0..Sn-1; sütunlar: S0..Sn-1, B0..Bn-1
  const D = j.distances,
    T = j.durations,
    sonuc = []
  for (let i = 0; i < n; i++) {
    const v = [D[i] && D[i][i], D[n + i] && D[n + i][n + i], D[i] && D[i][n + i]],
      t = [T[i] && T[i][i], T[n + i] && T[n + i][n + i], T[i] && T[i][n + i]]
    sonuc.push(
      v.concat(t).every(x => typeof x === "number")
        ? [Math.max(0, Math.round(v[0] + v[1] - v[2])), Math.max(0, Math.round(t[0] + t[1] - t[2]))]
        : null,
    )
  }
  const yanit = json({ ok: true, l: sonuc }, 200, { "cache-control": `public, max-age=${ROTA_SN}` })
  if (onb && ctx) ctx.waitUntil(onb.put(anahtar, yanit.clone()).catch(() => {}))
  return yanit
}

/* Yer arama (harita arama kutusu): Photon (photon.komoot.io, OpenStreetMap verisi) üzerinden adres, mahalle, sokak, işyeri, okul, hastane…
   Türkiye sınır kutusuyla; lat/lon verilirse yakındakiler öne alınır (0,1° yuvarlanır: önbellek paylaşılır, konum ayrıntısı gitmez).
   Yanıt: {ok, l: [{ad, alt, tur, lat, lon}]}; aynı sorgu 1 gün önbellekte. İleride kendi Photon sunucumuza (Oracle) taşınabilir: YER_URL. */
const YER_URL = "https://photon.komoot.io/api/",
  YER_SN = 86400,
  YER_SURE_MS = 3500
const YER_TUR = {
  hospital: "Hastane",
  clinic: "Klinik",
  doctors: "Sağlık",
  pharmacy: "Eczane",
  school: "Okul",
  kindergarten: "Anaokulu",
  university: "Üniversite",
  college: "Okul",
  fuel: "Akaryakıt",
  charging_station: "Şarj istasyonu",
  restaurant: "Restoran",
  cafe: "Kafe",
  fast_food: "Restoran",
  mall: "AVM",
  supermarket: "Market",
  hotel: "Otel",
  mosque: "Cami",
  place_of_worship: "İbadet yeri",
  park: "Park",
  stadium: "Stadyum",
  airport: "Havalimanı",
  aerodrome: "Havalimanı",
  bus_station: "Otogar",
  station: "İstasyon",
  townhall: "Belediye",
  bus_stop: "Durak",
  tram_stop: "Durak",
  police: "Polis",
  parking: "Otopark",
  museum: "Müze",
  attraction: "Gezi yeri",
  industrial: "Sanayi",
  city: "Şehir",
  town: "İlçe",
  village: "Köy",
  hamlet: "Köy",
  suburb: "Mahalle",
  quarter: "Mahalle",
  neighbourhood: "Mahalle",
  district: "İlçe",
  province: "İl",
  state: "İl",
  county: "İlçe",
}
function yerTur(p) {
  if (YER_TUR[p.osm_value]) return YER_TUR[p.osm_value]
  if (p.type === "street" || p.osm_key === "highway") return "Yol"
  if (p.type === "house") return p.name ? "Yer" : "Adres"
  return p.osm_key === "place" ? "Yerleşim" : "Yer"
}
// Genel yer sözcükleri ("otogar", "havalimanı", "hastane"…): Photon adında o sözcük geçeni bulur (Ankara'da "otogar" → Kırıkkale
// Otogarı; AŞTİ'nin adında "otogar" yok). Bu yüzden bu sözcüklerde ayrıca OSM türüyle (osm_tag) aranır: yakın çevrede (konum
// verildiyse, ~60 km) türün yaygın adlarıyla ve tüm Türkiye'de yazılanla. Türü tutan sonuçlar yakınlık sırasıyla öne alınır.
const YER_KAT = [
  [/havaliman|havaalan|airport/, "aeroway:aerodrome", ["havalimanı"]],
  [/otogar|terminal/, "amenity:bus_station", ["otogar", "terminal"]],
  [/hastane/, "amenity:hospital", ["hastane"]],
  [/universite/, "amenity:university", ["üniversite"]],
  [/\bavm\b|alisveris merkez/, "shop:mall", ["avm"]],
  [/\bgar\b|tren istasyon/, "railway:station", ["gar"]],
  [/iskele|feribot/, "amenity:ferry_terminal", ["iskele"]],
  [/\botel\b|hotel/, "tourism:hotel", ["otel"]],
  [/stadyum|stadi\b/, "leisure:stadium", ["stadyum"]],
]
const yerFold = x => x.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "")
function yerDon(f) {
  const p = f.properties || {},
    c = f.geometry && f.geometry.coordinates
  if (!Array.isArray(c) || (p.countrycode && p.countrycode !== "TR")) return null
  const nok = tr5(c[1], c[0])
  if (!nok) return null
  const sokak = p.street ? p.street + (p.housenumber ? " No:" + p.housenumber : "") : ""
  const ad = p.name || sokak || p.district || p.city
  if (!ad) return null
  const alt = []
  for (const x of [p.name ? sokak : "", p.locality, p.district, p.city, p.state])
    if (x && x !== ad && !alt.includes(x)) alt.push(x)
  return {
    ad: String(ad).slice(0, 90),
    alt: alt.slice(-3).join(", ").slice(0, 120),
    tur: yerTur(p),
    lat: nok[0],
    lon: nok[1],
  }
}
async function yerIstek(request, url, ctx, getir = fetch) {
  if (request.method !== "GET") return json({ ok: false }, 405)
  const q = String(url.searchParams.get("q") || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
  if (q.length < 2) return json({ ok: false, hata: "sorgu" }, 400)
  const la = +url.searchParams.get("lat"),
    lo = +url.searchParams.get("lon")
  const yak =
    Number.isFinite(la) && Number.isFinite(lo) && tr5(la, lo)
      ? [Math.round(la * 10) / 10, Math.round(lo * 10) / 10]
      : null
  const onb = typeof caches !== "undefined" && caches.default
  const anahtar = `https://wattkac.com/__yer2/${encodeURIComponent(q.toLocaleLowerCase("tr"))}/${yak ? yak.join(",") : "-"}`
  if (onb) {
    const v = await onb.match(anahtar)
    if (v) return v
  }
  const TR = "25.5,35.5,45,42.5",
    bias = yak ? `&lat=${yak[0]}&lon=${yak[1]}&location_bias_scale=0.3` : ""
  const yerel = yak
    ? `${(yak[1] - 0.8).toFixed(1)},${(yak[0] - 0.6).toFixed(1)},${(yak[1] + 0.8).toFixed(1)},${(yak[0] + 0.6).toFixed(1)}`
    : null
  // Photon'un açık sunucusu zaman zaman yanıt vermiyor: kısa süre sınırı, bir kez yeniden
  const cek = async (u, deneme = 2) => {
    for (let i = 0; i < deneme; i++) {
      const ac = new AbortController(),
        zam = setTimeout(() => ac.abort(), YER_SURE_MS)
      try {
        const r = await getir(u, {
          headers: { "user-agent": "WattKac/1.0 (+https://wattkac.com; yer arama)", accept: "application/json" },
          signal: ac.signal,
        })
        if (r.ok) {
          const j = await r.json()
          if (j && Array.isArray(j.features)) return j.features
        }
      } catch {
      } finally {
        clearTimeout(zam)
      }
    }
    return null
  }
  const sorgu = (metin, ek) => `${YER_URL}?q=${encodeURIComponent(metin)}&lang=default${ek}`
  const kat = YER_KAT.find(k => k[0].test(yerFold(q)))
  // yalnızca tür sözcüğü yazıldıysa ("otogar") en yakınlar; başka sözcük de varsa ("bursa otogar") Photon'un sırası
  const yalin =
    kat &&
    !yerFold(q)
      .split(/\s+/)
      .filter(w => w && !kat[0].test(w) && !/^(en|yakin|yakindaki|otobus|sehirlerarasi|uluslararasi|devlet)$/.test(w))
      .length
  const istek = [cek(sorgu(q, `&limit=12&bbox=${TR}${bias}`))]
  if (kat) {
    istek.push(cek(sorgu(q, `&limit=8&osm_tag=${kat[1]}&bbox=${TR}${bias}`), 1))
    if (yerel && yalin) for (const k of kat[2]) istek.push(cek(sorgu(k, `&limit=8&osm_tag=${kat[1]}&bbox=${yerel}`)))
  }
  const [genel, ...tur] = await Promise.all(istek)
  if (!genel && !tur.some(Boolean)) return json({ ok: false, hata: "yer hizmeti" }, 502)
  const uz = o => (yak ? Math.hypot(o.lat - yak[0], (o.lon - yak[1]) * 0.77) : 0)
  const turlu = tur.flatMap(l => (l || []).map(yerDon)).filter(Boolean)
  if (yalin) turlu.sort((a, b) => uz(a) - uz(b))
  const l = []
  for (const o of [...turlu, ...(genel || []).map(yerDon).filter(Boolean)]) {
    // aynı ad ~300 m içinde (bir binanın iki kaydı), aynı yolun parçaları ~2 km içinde bir kez
    const yakin = o.tur === "Yol" ? [0.02, 0.025] : [0.003, 0.004]
    if (l.some(z => z.ad === o.ad && Math.abs(z.lat - o.lat) < yakin[0] && Math.abs(z.lon - o.lon) < yakin[1])) continue
    l.push(o)
    if (l.length >= 8) break
  }
  // bir sorgu düştüyse eksik sonuç kısa süre saklanır
  const sn = genel && tur.every(Boolean) ? YER_SN : 300
  const yanit = json({ ok: true, l }, 200, { "cache-control": `public, max-age=${sn}` })
  if (onb && ctx) ctx.waitUntil(onb.put(anahtar, yanit.clone()).catch(() => {}))
  return yanit
}

/* ---------- Hesap: Google ile giriş + profil eşitleme ----------
   Şifre yok: tarayıcı Google'dan kimlik jetonu (ID token) alır, burada Google'ın açık anahtarıyla doğrulanır.
   GET  /api/hesap/ayar             → { google: istemci kimliği } (boşsa giriş kapalı; wrangler.jsonc → vars.GOOGLE_CLIENT_ID)
   POST /api/hesap/giris {kimlik}   → hesap yoksa açılır; oturum anahtarı + hesap bilgisi döner
   GET  /api/hesap                  → { eposta, profil, guncel, izin }       (Authorization: Bearer <oturum anahtarı>)
   POST /api/hesap/profil {profil, guncel} → profil yalnızca daha yeniyse yazılır (son yazan kazanır)
   POST /api/hesap/izin {izin}      → kampanya e-postası izni (tarihiyle; varsayılan kapalı)
   POST /api/hesap/cikis            → bu cihazın oturumu silinir
   POST /api/hesap/sil              → hesap ve bütün oturumları silinir
   Saklanan: Google kimliği (sub), e-posta, profil seçimleri (kart / uygulama / ağ / araç / il), tarih alanları.
   Oturum anahtarının yalnızca SHA-256 özeti saklanır; 180 gün kullanılmayan oturum düşer. */
const OTURUM_GUN = 180
const GOOGLE_ISS = new Set(["accounts.google.com", "https://accounts.google.com"])
let JWKS = null // { t, keys }: Google'ın imza anahtarları (bir saat önbellek)
async function googleAnahtar(kid, al = fetch) {
  if (!JWKS || Date.now() - JWKS.t > 3600e3 || !JWKS.keys.some(k => k.kid === kid)) {
    const r = await al("https://www.googleapis.com/oauth2/v3/certs")
    if (!r.ok) throw new Error("jwks")
    JWKS = { t: Date.now(), keys: (await r.json()).keys || [] }
  }
  return JWKS.keys.find(k => k.kid === kid) || null
}
const b64uCoz = s =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4)), c =>
    c.charCodeAt(0),
  )
async function googleDogrula(jeton, aud, al) {
  const p = String(jeton || "").split(".")
  if (p.length !== 3 || jeton.length > 4096) return null
  let bas, y
  try {
    bas = JSON.parse(new TextDecoder().decode(b64uCoz(p[0])))
    y = JSON.parse(new TextDecoder().decode(b64uCoz(p[1])))
  } catch {
    return null
  }
  if (bas.alg !== "RS256" || !bas.kid) return null
  const jwk = await googleAnahtar(bas.kid, al)
  if (!jwk) return null
  const k = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  )
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, b64uCoz(p[2]), enc.encode(p[0] + "." + p[1])))) return null
  const simdi = Date.now() / 1000
  if (
    y.aud !== aud ||
    !GOOGLE_ISS.has(y.iss) ||
    !(y.exp > simdi) ||
    !(y.iat < simdi + 300) ||
    !y.sub ||
    !y.email ||
    y.email_verified !== true
  )
    return null
  return y
}
let HESAP_HAZIR = false
async function hesapTablo(env) {
  if (HESAP_HAZIR) return
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS hesap (sub TEXT PRIMARY KEY, eposta TEXT NOT NULL, profil TEXT, guncel INTEGER, kayit TEXT NOT NULL, son_giris TEXT, izin INTEGER NOT NULL DEFAULT 0, izin_tarih TEXT)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS oturum (ozet TEXT PRIMARY KEY, sub TEXT NOT NULL, kayit TEXT NOT NULL, son TEXT NOT NULL)",
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS oturum_sub ON oturum (sub)"),
  ])
  HESAP_HAZIR = true
}
const hesapCikti = h => {
  let profil = null
  try {
    profil = h.profil ? JSON.parse(h.profil) : null
  } catch {}
  return { eposta: h.eposta, profil, guncel: h.guncel || 0, izin: !!h.izin }
}
async function oturumBul(request, env) {
  const m = /^Bearer ([A-Za-z0-9_-]{40,60})$/.exec(request.headers.get("authorization") || "")
  if (!m) return null
  const ozet = await ozetle(m[1])
  const o = await env.DB.prepare("SELECT sub, son FROM oturum WHERE ozet = ?").bind(ozet).first()
  if (!o) return null
  if (Date.parse(o.son) < Date.now() - OTURUM_GUN * 864e5) {
    await env.DB.prepare("DELETE FROM oturum WHERE ozet = ?").bind(ozet).run()
    return null
  }
  if (gunTR(Date.parse(o.son)) !== gunTR())
    await env.DB.prepare("UPDATE oturum SET son = ? WHERE ozet = ?").bind(new Date().toISOString(), ozet).run()
  return { sub: o.sub, ozet }
}
async function hesap(request, url, env, al = fetch) {
  const yol = url.pathname.slice("/api/hesap".length) || "/",
    post = request.method === "POST"
  if (yol === "/ayar")
    return json({ ok: true, google: env.GOOGLE_CLIENT_ID || "" }, 200, { "cache-control": "public, max-age=600" })
  if (!post && !(yol === "/" && request.method === "GET")) return json({ ok: false, hata: "yöntem" }, 405)
  await hesapTablo(env)
  if (yol === "/giris") {
    if (!env.GOOGLE_CLIENT_ID) return json({ ok: false, hata: "kapalı" }, 503)
    let b
    try {
      b = await govde(request, 6000)
    } catch {
      return json({ ok: false, hata: "geçersiz" }, 400)
    }
    const y = await googleDogrula(b.kimlik, env.GOOGLE_CLIENT_ID, al)
    if (!y) return json({ ok: false, hata: "kimlik" }, 401)
    const simdi = new Date().toISOString(),
      jeton = b64u(crypto.getRandomValues(new Uint8Array(32)))
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO hesap (sub, eposta, kayit, son_giris) VALUES (?, ?, ?, ?) ON CONFLICT(sub) DO UPDATE SET eposta = excluded.eposta, son_giris = excluded.son_giris",
      ).bind(y.sub, temiz(y.email, 200), simdi, simdi),
      env.DB.prepare("INSERT INTO oturum (ozet, sub, kayit, son) VALUES (?, ?, ?, ?)").bind(
        await ozetle(jeton),
        y.sub,
        simdi,
        simdi,
      ),
      env.DB.prepare("DELETE FROM oturum WHERE son < ?").bind(new Date(Date.now() - OTURUM_GUN * 864e5).toISOString()),
    ])
    const h = await env.DB.prepare("SELECT eposta, profil, guncel, izin FROM hesap WHERE sub = ?").bind(y.sub).first()
    return json({ ok: true, jeton, ...hesapCikti(h) })
  }
  const o = await oturumBul(request, env)
  if (!o) return json({ ok: false, hata: "oturum" }, 401)
  if (yol === "/") {
    const h = await env.DB.prepare("SELECT eposta, profil, guncel, izin FROM hesap WHERE sub = ?").bind(o.sub).first()
    return h ? json({ ok: true, ...hesapCikti(h) }) : json({ ok: false, hata: "oturum" }, 401)
  }
  if (yol === "/profil") {
    let b
    try {
      b = await govde(request, 40000)
    } catch {
      return json({ ok: false, hata: "geçersiz" }, 400)
    }
    const g = Math.min(Number(b.guncel) || 0, Date.now() + 60e3)
    if (!b.profil || typeof b.profil !== "object" || Array.isArray(b.profil) || !g)
      return json({ ok: false, hata: "geçersiz" }, 400)
    const r = await env.DB.prepare(
      "UPDATE hesap SET profil = ?, guncel = ? WHERE sub = ? AND (guncel IS NULL OR guncel < ?)",
    )
      .bind(JSON.stringify(b.profil), g, o.sub, g)
      .run()
    return json({ ok: true, yazildi: (r.meta && r.meta.changes) > 0 })
  }
  if (yol === "/izin") {
    let b
    try {
      b = await govde(request, 200)
    } catch {
      return json({ ok: false, hata: "geçersiz" }, 400)
    }
    await env.DB.prepare("UPDATE hesap SET izin = ?, izin_tarih = ? WHERE sub = ?")
      .bind(b.izin === true ? 1 : 0, new Date().toISOString(), o.sub)
      .run()
    return json({ ok: true, izin: b.izin === true })
  }
  if (yol === "/cikis") {
    await env.DB.prepare("DELETE FROM oturum WHERE ozet = ?").bind(o.ozet).run()
    return json({ ok: true })
  }
  if (yol === "/sil") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM oturum WHERE sub = ?").bind(o.sub),
      env.DB.prepare("DELETE FROM hesap WHERE sub = ?").bind(o.sub),
    ])
    return json({ ok: true })
  }
  return json({ ok: false }, 404)
}

export default {
  async scheduled(olayi, env, ctx) {
    if (env.DB) ctx.waitUntil(bildirimGonder(env).catch(() => {}))
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (YONLENDIR.has(url.hostname)) {
      url.protocol = "https:"
      url.hostname = ANA
      url.port = ""
      return Response.redirect(url.toString(), 301)
    }
    if (url.pathname === "/api/durum/epdk") {
      try {
        return await epdkIstek(request, url, env, ctx)
      } catch {
        return json({ ok: false }, 503)
      }
    }
    if (url.pathname === "/api/sapma") {
      // veritabanı gerektirmez
      try {
        return await sapmaIstek(request, ctx)
      } catch {
        return json({ ok: false }, 503)
      }
    }
    if (url.pathname === "/api/yer") {
      // veritabanı gerektirmez
      try {
        return await yerIstek(request, url, ctx)
      } catch {
        return json({ ok: false }, 503)
      }
    }
    if (url.pathname === "/api/rota") {
      // veritabanı gerektirmez
      try {
        return await rotaIstek(request, url, ctx)
      } catch {
        return json({ ok: false }, 503)
      }
    }
    const durumAg = /^\/api\/durum\/([a-z]{1,20})$/.exec(url.pathname)
    if (durumAg && Object.prototype.hasOwnProperty.call(DURUM_AGLAR, durumAg[1])) {
      // veritabanı gerektirmez
      try {
        return await durumIstek(durumAg[1], request, url, ctx, fetch, env)
      } catch {
        return json({ ok: false }, 503)
      }
    }
    if (url.pathname.startsWith("/api/")) {
      if (!env.DB) return json({ ok: false, hata: "veritabanı yok" }, 503)
      try {
        if (url.pathname === "/api/geri-bildirim") return await geriBildirim(request, env)
        if (url.pathname === "/api/geri-bildirim/durum") return await gbDurum(request, env)
        if (url.pathname === "/api/olay") return await olay(request, env)
        if (url.pathname.startsWith("/api/panel/")) return await panel(request, url, env)
        if (url.pathname.startsWith("/api/bildirim/")) return await bildirim(request, url, env)
        if (url.pathname === "/api/hesap" || url.pathname.startsWith("/api/hesap/"))
          return await hesap(request, url, env)
      } catch {
        return json({ ok: false, hata: "sunucu" }, 500)
      }
      return json({ ok: false }, 404)
    }
    return env.ASSETS.fetch(request)
  },
}
