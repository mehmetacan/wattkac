// WattKaç Worker. Ücretsiz plan için yalnızca /api/* isteklerinde çalışır (wrangler.jsonc → run_worker_first); diğer her
// şey doğrudan statik dosyadır (site/) ve worker isteği sayılmaz.
//   /api/geri-bildirim, /api/geri-bildirim/durum → geri-bildirim.js
//   /api/olay → analiz.js · /api/panel/* → panel.js · /api/hesap* → hesap.js
//   /api/bildirim/* → bildirim.js; zamanlanmış görev (wrangler.jsonc → triggers.crons) → bildirim-gonder.js, ig-tetik.js
//   /api/durum/<ağ>, /api/durum/epdk → durum/ · /api/rota → rota.js · /api/sapma → sapma.js · /api/yer → yer.js
//   /api/asistan → asistan.js (cümleden rota isteği) · /api/medya/* → medya.js (gönderi dosyalarını R2'ye yükleme)
import { olay } from "./analiz.js"
import { asistanIstek } from "./asistan.js"
import { bildirimGonder } from "./bildirim-gonder.js"
import { bildirim } from "./bildirim.js"
import { DURUM_AGLAR, durumIstek, epdkIstek } from "./durum/index.js"
import { gbDurum, geriBildirim } from "./geri-bildirim.js"
import { hesap } from "./hesap.js"
import { IG_CRON, igTetikle } from "./ig-tetik.js"
import { medyaIstek } from "./medya.js"
import { ANA, json } from "./ortak.js"
import { panel } from "./panel.js"
import { rotaIstek } from "./rota.js"
import { sapmaIstek } from "./sapma.js"
import { yerIstek } from "./yer.js"

const YONLENDIR = new Set(["www.wattkac.com", "wattkac.xyz", "www.wattkac.xyz"])

/** Veritabanı gerektirmeyen uçlar; hata 503 döner. */
const DIS_UCLAR = {
  "/api/durum/epdk": epdkIstek,
  "/api/sapma": sapmaIstek,
  "/api/asistan": asistanIstek,
  "/api/yer": yerIstek,
  "/api/rota": rotaIstek,
}

/** Veritabanı gerektiren uçlar (tam yol ya da "/" ile biten önek); hata 500 döner. */
const DB_UCLARI = [
  ["/api/geri-bildirim", geriBildirim],
  ["/api/geri-bildirim/durum", gbDurum],
  ["/api/olay", olay],
  ["/api/hesap", hesap],
  ["/api/hesap/", hesap],
  ["/api/panel/", panel],
  ["/api/bildirim/", bildirim],
]

/** Veritabanı gerektirmeyen uç; yoksa undefined. */
function disUc(yol) {
  if (Object.hasOwn(DIS_UCLAR, yol)) return DIS_UCLAR[yol]
  if (yol.startsWith("/api/medya/")) return medyaIstek
  const ag = /^\/api\/durum\/([a-z]{1,20})$/.exec(yol)?.[1]
  return ag && Object.hasOwn(DURUM_AGLAR, ag) ? durumIstek : undefined
}

const dbUcu = yol => DB_UCLARI.find(([y]) => (y.endsWith("/") ? yol.startsWith(y) : yol === y))?.[1]

async function api(request, url, env, ctx) {
  const dis = disUc(url.pathname)
  if (dis) return dis(request, url, env, ctx).catch(() => json({ ok: false }, 503))
  if (!env.DB) return json({ ok: false, hata: "veritabanı yok" }, 503)
  const uc = dbUcu(url.pathname)
  if (!uc) return json({ ok: false }, 404)
  return uc(request, url, env, ctx).catch(() => json({ ok: false, hata: "sunucu" }, 500))
}

export default {
  async scheduled(olayi, env, ctx) {
    if (olayi.cron === IG_CRON) ctx.waitUntil(igTetikle(env).catch(() => {}))
    else if (env.DB) ctx.waitUntil(bildirimGonder(env).catch(() => {}))
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (YONLENDIR.has(url.hostname)) {
      Object.assign(url, { protocol: "https:", hostname: ANA, port: "" })
      return Response.redirect(url.toString(), 301)
    }
    if (url.pathname.startsWith("/api/")) return api(request, url, env, ctx)
    return env.ASSETS.fetch(request)
  },
}
