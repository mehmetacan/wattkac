// POST /api/asistan {metin, s: 2 | 3, yol?, plan?, once?: önceki en çok 5 cümle} → {ok, komut, kaynak} ya da {ok, sayfa} · {metin} (önceki sürüm) → {ok, istek} · GET → {ok, acik}
// Sürücünün cümlesini ("Ankara'ya gidiyorum, şarjım %10, Trugo olmasın") komuta çevirir. Önce yerel motor (asistan/yerel.js,
// yapay zekâ harcamaz); emin değilse Cloudflare Workers AI (asistan/yz.js). İkisi de yalnızca cümleyi alanlara ayırır:
// istasyon, fiyat, kampanya, rota ve menzil hesabı sitededir. Her alan asistan/sema.js'te denetlenir.
// Yalnızca giriş yapmış üye kullanır (Authorization: Bearer <oturum anahtarı>); üyenin günlük kullanımı sayılır
// (asistan/kullanim.js). Konum, araç ve profil gönderilmez; cümle saklanmaz ve günlüğe yazılmaz.
// Bağlantı: wrangler.jsonc → ai (env.AI, anahtar gerekmez); yoksa asistan kapalıdır ve sitede düğmesi görünmez.
// Kapatma: vars.ASISTAN_YEREL = "0" yerel motoru, vars.ASISTAN_YZ = "0" yapay zekâyı devre dışı bırakır.
import { sayacYaz } from "./analiz.js"
import { devamEt, devamSozu, oncekiler, secenekSozu } from "./asistan/baglam.js"
import { butceDoldu, devreAcik, devreYaz, noronYaz, sakla, saklanan } from "./asistan/kota.js"
import { kullanimYaz } from "./asistan/kullanim.js"
import { hazirla } from "./asistan/metin.js"
import { bosKomut, eskiBicim, komutTemizle } from "./asistan/sema.js"
import { ILETI, bilmez, planSiniri, sozler } from "./asistan/sozler.js"
import { sayfaBul } from "./asistan/sayfa.js"
import { acikYola, listeye, olcut } from "./asistan/liste.js"
import { planSozu, planaUygula } from "./asistan/plan-soru.js"
import { tamamla } from "./asistan/tamamla.js"
import { yanitiBirlestir, yerelAnla } from "./asistan/yerel.js"
import { cloudflareYz } from "./asistan/yz.js"
import { oturumdakiUye } from "./hesap.js"
import { govdeYaDa, json, kisiSiniriAsildi, temiz } from "./ortak.js"

const METIN_EN_COK = 400
/** Cümle ve önceki beş cümle; Türkçe harfler iki bayt tutar. */
const GOVDE_EN_COK = 8000
const hata = (kod, durum) => ({ hata: kod, durum })

/** Yapay zekânın komutu: {komut, kaynak} ya da {hata, durum}. */
async function yzAnla(request, env, ctx, { metin, once, uye }) {
  if (env.ASISTAN_YZ === "0") return hata("kapali", 503)
  // Aynı söz başka bir konuşmada başka anlama gelebilir
  const s = [...once, metin].map(m => hazirla(m).s).join("|")
  const eski = await saklanan(s)
  if (eski) return { komut: eski, kaynak: "onbellek" }
  if (devreAcik()) return hata("hizmet", 502)
  if (await kisiSiniriAsildi(env.ASISTAN_KISI, request, "asistan")) return hata("sinir", 429)
  if (await butceDoldu(env)) return hata("gunluk", 429)
  const y = await cloudflareYz(env.AI).anla(metin, once)
  await Promise.all([noronYaz(env, y.noron), kullanimYaz(env, uye, { yz: 1, noron: y.noron })])
  if (y.doldu) return hata("gunluk", 429)
  devreYaz(Boolean(y.komut))
  if (!y.komut) return hata("hizmet", 502)
  // Kişinin kendi sözcüklerini taşıyan yanıt önbelleğe konmaz
  if (!y.komut.yapilamayan.length) await sakla(ctx, s, y.komut)
  return { komut: y.komut, kaynak: "yz" }
}

const OLUMSUZ = /^(?:degil|olmasin|haric|istemi|gosterme|yok|disinda|hic|sakin)/
/** Yapay zekâ yanıt veremediğinde: yerel motorun çoğunu anladığı komut, anlaşılmayan sözcükleri söylenerek. */
function yedek({ komut, guven, kalan }) {
  if (guven < 0.5 || kalan.some(w => OLUMSUZ.test(w))) return null
  return { komut: { ...komut, yapilamayan: [...komut.yapilamayan, ...kalan].slice(0, 4) }, kaynak: "yedek" }
}

const yerelMotor = (env, metin, acik) =>
  env.ASISTAN_YEREL === "0" ? { komut: bosKomut(), guven: 0, kalan: [] } : yerelAnla(metin, acik)

/** Cümlenin komutu: yerel motor eminse o, değilse yapay zekâ, o da yoksa yerel motorun güvenli bölümü. */
async function anla(request, env, ctx, { metin, acik, once, uye }) {
  const y = yerelMotor(env, metin, acik)
  if (y.guven === 1) return { komut: y.komut, kaynak: "yerel" }
  const z = await yzAnla(request, env, ctx, { metin, once, uye })
  if (!z.hata) return { ...z, komut: tamamla(z.komut, y.komut, metin) }
  return yedek(y) ?? z
}

const SURELER = [100, 1000, 3000, 8000]
const sureAraligi = ms => {
  const s = SURELER.find(x => ms < x)
  return s ? `<${s} ms` : `>${SURELER.at(-1)} ms`
}
/** Kimliksiz sayaçlar: komutu kimin çözdüğü, niyeti ve süre aralığı. Cümle, yer adı ve kişi bilgisi yazılmaz. */
function say(env, ctx, y, bas) {
  if (!env.DB) return
  const l = [
    ["asistan_kaynak", y.kaynak ?? y.hata],
    ["asistan_sure", sureAraligi(Date.now() - bas)],
  ]
  if (y.komut) l.push(["asistan_niyet", y.komut.niyet])
  ctx?.waitUntil(sayacYaz(env, l).catch(() => undefined))
}

const hataYaz = (kod, durum) => json({ ok: false, hata: kod, ileti: ILETI[kod] }, durum)

/** Yalnızca sayfa açılması istendiyse yanıtı. */
function sayfaYaniti(metin, env, ctx, bas) {
  const sayfa = sayfaBul(metin)
  if (!sayfa) return null
  say(env, ctx, { kaynak: "yerel", komut: { niyet: "OPEN_PAGE" } }, bas)
  // Sayfa açmayı bilmeyen önceki sürüm iletiyi gösterir
  return json({ ok: true, sayfa: sayfa.yol, ileti: `${sayfa.ad} sayfasını menüden açabilirsin.` })
}

/** Plan soruları ve planda arama (s: 3): önceki istemci bu niyetleri tanımaz. */
const PLAN_SURUM = 3
/** Yalnızca açık plana ya da son yanıttaki seçeneklere dair söz. */
const hazirSoz = (metin, b) =>
  secenekSozu(metin, oncekiler(b.once), b.plan === true) ??
  (b.plan === true && b.s >= PLAN_SURUM ? planSozu(metin) : null)

/** Yanıtı ekrandaki sayılardan, yollardan ya da seçeneklerden verilen söz. */
function bilgiYaniti(metin, env, ctx, { b, bas }) {
  const komut = hazirSoz(metin, b)
  if (!komut) return null
  say(env, ctx, { kaynak: "yerel", komut }, bas)
  return json({ ok: true, komut, kaynak: "yerel" })
}

async function komutYaniti(request, env, ctx, { metin: soz, b, bas, uye }) {
  // Ekranda açık olan: haritada yol üstü ya da rota planı; plan açıkken yol da vardır
  const plan = b.plan === true
  const acik = { yol: plan || b.yol === true, plan }
  const once = oncekiler(b.once)
  const { metin: yalin, devam } = devamSozu(soz, once)
  const { metin: cumle, sorma } = bilmez(yalin)
  const metin = yanitiBirlestir(cumle, acik)
  const y = await anla(request, env, ctx, { metin, acik, once, uye })
  say(env, ctx, y, bas)
  if (y.hata) return hataYaz(y.hata, y.durum)
  const yolda = acikYola(listeye(devamEt(komutTemizle(y.komut), metin, { once, devam, plan }), metin), acik, metin)
  const komut = plan && b.s >= PLAN_SURUM ? planaUygula(yolda, metin) : yolda
  if (!(b.s >= 2)) return json({ ok: true, istek: eskiBicim(komut) })
  if (komut.niyet === "UNKNOWN") return hataYaz("anlasilmadi", 200)
  return json({
    ok: true,
    komut: planSiniri(komut, acik),
    kaynak: y.kaynak,
    olcut: olcut(komut),
    ...sozler(komut, { ...acik, sorma }),
  })
}

/** Üyenin geçerli sözü: {metin, b, uye}; kabul edilmiyorsa {ret: yanıt}. */
async function sozAl(request, env) {
  if (!env.AI || !env.DB) return { ret: hataYaz("kapali", 503) }
  const b = await govdeYaDa(request, GOVDE_EN_COK)
  const metin = temiz(b?.metin, METIN_EN_COK)
  if (metin.length < 3) return { ret: json({ ok: false, hata: "metin" }, 400) }
  if (await kisiSiniriAsildi(env.OLAY_KISI, request, "asistan-yerel")) return { ret: hataYaz("sinir", 429) }
  const uye = await oturumdakiUye(request, env)
  return uye ? { metin, b, uye } : { ret: hataYaz("giris", 401) }
}

/** /api/asistan */
export async function asistanIstek(request, _url, env, ctx) {
  if (request.method === "GET") return json({ ok: true, acik: Boolean(env.AI && env.DB) })
  if (request.method !== "POST") return json({ ok: false, hata: "yontem" }, 405)
  const bas = Date.now()
  const { ret, metin, b, uye } = await sozAl(request, env)
  if (ret) return ret
  ctx?.waitUntil(kullanimYaz(env, uye, { soz: 1 }))
  const hazir = b.s >= 2 && (sayfaYaniti(metin, env, ctx, bas) ?? bilgiYaniti(metin, env, ctx, { b, bas }))
  return hazir || komutYaniti(request, env, ctx, { metin, b, bas, uye })
}
