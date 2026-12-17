// Geri bildirim sayfası (/geri/): ana sitedeki v-geri'nin React karşılığı (openFeedback, sendFeedback). Sınıf adları ve görünüm birebir.
// Haritadaki "Hata bildir" istasyonu adreste taşır: #fbs=<istasyon kimliği>&fbc=<marka · ad · adres>&fbl=<enlem,boylam>
import { useCallback, useRef, useState } from "react"
import type { FormEvent } from "react"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { an } from "@/lib/olay"
import { gbKaydet, gbKodUret } from "@/lib/gb"
import { SEMBOLLER } from "@/harita/semboller"
import { IC, U } from "@/components/simge"
import { TipDugme, TipKutu } from "@/components/ipucu"
import { Pencere } from "@/components/Pencere"
import { PUSH_OK, pushAbonelik, pushOn, pushSub } from "@/profil/ortak"

const TURLER: [string, string][] = [
  ["fiyat", "Yanlış fiyat"],
  ["istasyon", "İstasyon / konum"],
  ["kampanya", "Kampanya"],
  ["hata", "Site hatası"],
  ["oneri", "Öneri"],
]

function adrestenOku() {
  const p = new URLSearchParams(location.hash.slice(1)),
    fbs = p.get("fbs") || "",
    fbl = p.get("fbl") || ""
  return fbs
    ? {
        sid: fbs.slice(0, 120),
        ctx: (p.get("fbc") || "").slice(0, 200),
        ll: /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(fbl) ? fbl : "",
      }
    : { sid: "", ctx: "", ll: "" }
}
// "Çözülünce bildirim gönder": tarayıcı destekliyorsa ve bildirim zaten açık değilse sorulur
function izinSor() {
  const izin = PUSH_OK ? Notification.permission : "denied"
  return !(!PUSH_OK || izin === "denied" || (pushOn() && izin === "granted") || location.protocol !== "https:")
}

export function Geri() {
  const [ist, setIst] = useState(adrestenOku)
  const [tur, setTur] = useState(() => (ist.sid ? "istasyon" : ""))
  const [m, setM] = useState(""),
    [c, setC] = useState(""),
    [w, setW] = useState(""),
    [bil, setBil] = useState(false)
  const [msg, setMsg] = useState<{ t: string; cls: string }>({
      t: "",
      cls: "",
    }),
    [mesgul, setMesgul] = useState(false)
  const [sor] = useState(izinSor),
    [yardim, setYardim] = useState(false)
  const t0 = useRef(Date.now()),
    mRef = useRef<HTMLTextAreaElement>(null)
  const kapatY = useCallback(() => setYardim(false), [])

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const mesaj = m.trim()
    if (mesaj.length < 5) {
      setMsg({ t: "Lütfen birkaç kelimeyle anlat.", cls: "err" })
      mRef.current?.focus()
      return
    }
    setMesgul(true)
    setMsg({ t: "Gönderiliyor…", cls: "" })
    const kod = gbKodUret()
    let endpoint = ""
    if (sor && bil) {
      const s = await pushAbonelik().catch(() => null)
      endpoint = s ? s.endpoint : ""
    } else if (PUSH_OK && Notification.permission === "granted" && location.protocol === "https:") {
      const s = await pushSub()
      endpoint = s ? s.endpoint : ""
    }
    try {
      const r = await fetch("/api/geri-bildirim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kod,
          endpoint,
          tur: tur || "diger",
          mesaj,
          iletisim: c.trim(),
          istasyon: ist.ctx ? ist.ctx + (ist.sid ? " [" + ist.sid + "]" : "") + (ist.ll ? " @" + ist.ll : "") : "",
          sayfa: location.pathname,
          web: w,
          sure: Date.now() - t0.current,
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.ok) throw new Error()
      if (j.id) gbKaydet({ id: j.id, kod, m: mesaj.slice(0, 80), t: Date.now() })
      setMsg({
        t: endpoint
          ? "Teşekkürler, aldık! Çözülünce bildirim göndereceğiz."
          : "Teşekkürler, aldık! Çözülünce burada haber vereceğiz.",
        cls: "ok",
      })
      an("geri_bildirim", tur || "diger")
      setM("")
      setBil(false)
      setTur("")
      setIst({ sid: "", ctx: "", ll: "" })
      if (location.hash) history.replaceState(null, "", location.pathname + location.search)
    } catch {
      setMsg({ t: "Gönderilemedi. Biraz sonra tekrar dene.", cls: "err" })
    }
    setMesgul(false)
  }

  return (
    <div className="min-h-full bg-background text-foreground">
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: SEMBOLLER }}
      />
      <UstCubuk
        sag={
          <button
            type="button"
            className="wk-ikon ml-auto"
            id="help"
            aria-label="Yardım: bu ekranda ne var?"
            title="Yardım"
            aria-haspopup="dialog"
            onClick={e => {
              e.currentTarget.focus({ preventScroll: true })
              setYardim(true)
            }}
          >
            <span aria-hidden="true" className="text-lg font-extrabold">
              ?
            </span>
          </button>
        }
      />
      <BolumCubugu secili="" />
      <main className="view wrap profil-sayfa" aria-label="Geri bildirim">
        <div className="hero">
          <h1>Geri bildirim</h1>
        </div>
        <form className="sec fb" id="fb" noValidate onSubmit={gonder}>
          <div className="chips" id="fb-tur" role="group" aria-label="Konu">
            {TURLER.map(([k, ad]) => (
              <button
                key={k}
                type="button"
                className="chip"
                aria-pressed={tur === k}
                onClick={() => setTur(tur === k ? "" : k)}
              >
                {ad}
              </button>
            ))}
          </div>
          {ist.ctx ? (
            <div className="ctx" id="fb-ctx">
              İstasyon: {ist.ctx}
            </div>
          ) : null}
          <div className="rp-tkh">
            <label htmlFor="fb-m">Mesajın</label>
            <TipDugme
              cls="rp-ib"
              tip="Ad, plaka, kart numarası gibi kişisel bilgi yazma. Bildirdiğin sorun çözülünce siteyi bu cihazda açtığında sana haber veririz."
              label="Mesaj hakkında"
            >
              {IC.bilgi}
            </TipDugme>
          </div>
          <textarea
            id="fb-m"
            ref={mRef}
            maxLength={2000}
            required
            placeholder="Ne gördün, ne olmalıydı?"
            value={m}
            onChange={e => setM(e.target.value)}
          />
          <label htmlFor="fb-c">
            E-posta <small style={{ color: "var(--mut)", fontWeight: 500 }}>(isteğe bağlı, yanıt istersen)</small>
          </label>
          <input
            type="email"
            id="fb-c"
            maxLength={120}
            autoComplete="email"
            inputMode="email"
            value={c}
            onChange={e => setC(e.target.value)}
          />
          {sor ? (
            <label className="chk" id="fb-pl">
              <input type="checkbox" id="fb-p" checked={bil} onChange={e => setBil(e.target.checked)} /> Çözülünce
              bildirim gönder
            </label>
          ) : null}
          <div className="hp" aria-hidden="true">
            <input
              type="text"
              id="fb-w"
              tabIndex={-1}
              autoComplete="off"
              value={w}
              onChange={e => setW(e.target.value)}
            />
          </div>
          <div className="row">
            <button className="btn primary" id="fb-go" type="submit" disabled={mesgul}>
              Gönder
            </button>
          </div>
          <div className={"fbmsg" + (msg.cls ? " " + msg.cls : "")} id="fb-msg" role="status" aria-live="polite">
            {msg.t}
          </div>
        </form>
      </main>
      <Pencere acik={yardim} kapat={kapatY} className="fsheet wk-yardim" label="Yardım" ilkOdak="#gs-ok">
        <div className="fs-h">
          <span>Bu ekranda ne var?</span>
          <button type="button" aria-label="Kapat" onClick={kapatY}>
            {IC.x}
          </button>
        </div>
        <div className="fs-b">
          <ul className="guide">
            <li>
              <span className="gi">
                <span className="gline">
                  <U id="c-mesaj" />
                </span>
              </span>
              <span>
                <b>Geri bildirim</b>Yanlış fiyat, eksik istasyon, kampanya hatası ya da önerini yaz. Çözülünce siteyi bu
                cihazda açtığında sana haber veririz.
              </span>
            </li>
            <li>
              <span className="gi">
                <span className="gline">
                  <U id="c-kilit" />
                </span>
              </span>
              <span>
                <b>Gizlilik</b>Ad, plaka, kart numarası gibi kişisel bilgi yazma. E-posta isteğe bağlıdır, yalnızca
                yanıt vermek için kullanılır; bu cihazda rastgele bir takip kodu tutulur.
              </span>
            </li>
          </ul>
          <h3>Alt çubuk</h3>
          <ul className="guide">
            <li>
              <span className="gi">
                <span className="gline">
                  <U id="c-harita" />
                </span>
              </span>
              <span>
                <b>Harita</b>Yakınındaki şarj istasyonları ve fiyatları.
              </span>
            </li>
            <li>
              <span className="gi">
                <span className="gline">
                  <U id="c-etiket" />
                </span>
              </span>
              <span>
                <b>Kampanyalar</b>Banka kartı, şarj ağı ve uygulama kampanyaları.
              </span>
            </li>
            <li>
              <span className="gi">
                <span className="gline">
                  <U id="c-kisi" />
                </span>
              </span>
              <span>
                <b>Profilim</b>Kartlarını ve şarj uygulamalarını seç.
              </span>
            </li>
          </ul>
        </div>
        <div className="fs-f">
          <button type="button" className="btn primary" id="gs-ok" onClick={kapatY}>
            Tamam
          </button>
        </div>
      </Pencere>
      <GeriBildirimKarti />
      <TipKutu />
    </div>
  )
}
