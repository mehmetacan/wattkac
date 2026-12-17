// Profilim sayfası (/profil/): ana sitedeki v-profil'in React karşılığı (renderProfile, psAc/psCiz, aracAc, hs*, push*, profil kodu).
// Sınıf adları ve görünüm birebir. Seçimler localStorage'daki "wattkac.profil.v1"e yazılır; diğer sayfalar aynı kaydı okur.
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { useCallback, useEffect, useReducer, useRef, useState } from "react"
import type { ReactNode } from "react"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import type { Motor } from "@/motor/kampanya"
import { an } from "@/lib/olay"
import { SEMBOLLER } from "@/harita/semboller"
import { IC, U } from "@/components/simge"
import { TipDugme, TipKutu, closeTip } from "@/components/ipucu"
import {
  ARAC_EN_COK,
  HS,
  ILLER,
  IS_IOS,
  IS_STANDALONE,
  PUSH_OK,
  agSecili,
  aracAd,
  aracMarka,
  bosProfil,
  hsBitir,
  hsGonder,
  hsIstek,
  hsUygun,
  lsSet,
  normalle,
  profilAta,
  profilCoz,
  profilDegisti,
  profilKodu,
  pushAcik,
  pushDegistir,
  uygListesi,
  vg,
} from "./ortak"
import { AracPenceresi, Pencere, SecimPenceresi } from "./Pencereler"
import { KayitliYerler } from "./KayitliYerler"
import type { Secim } from "./Pencereler"

type GIS = {
  accounts: {
    id: {
      initialize: (o: object) => void
      renderButton: (el: HTMLElement, o: object) => void
      disableAutoSelect: () => void
    }
  }
}
const google = () => (window as unknown as { google?: GIS }).google

// Ana ekrana ekleme: tarayıcının yükleme önerisi bu sayfada yakalanır
let kurEvt: (Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> }) | null = null

function GoogleDugme({ giris }: { giris: (kimlik: string) => void }) {
  const ref = useRef<HTMLDivElement>(null),
    [hata, setHata] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !HS.id) return
    const ciz = () => {
      const g = google()
      if (!g || el.childElementCount) return
      g.accounts.id.initialize({
        client_id: HS.id,
        callback: (r: { credential: string }) => giris(r.credential),
        auto_select: false,
        ux_mode: "popup",
      })
      g.accounts.id.renderButton(el, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        locale: "tr",
        width: Math.min(360, el.clientWidth || 300),
      })
    }
    if (google()) return ciz()
    let sc = document.querySelector<HTMLScriptElement>("script[data-gis]")
    if (!sc) {
      sc = document.createElement("script")
      sc.src = "https://accounts.google.com/gsi/client"
      sc.async = true
      sc.dataset.gis = "1"
      document.head.appendChild(sc)
    }
    const h = () => setHata(true)
    sc.addEventListener("load", ciz)
    sc.addEventListener("error", h)
    return () => {
      sc!.removeEventListener("load", ciz)
      sc!.removeEventListener("error", h)
    }
  }, [giris])
  return (
    <div className="hs-g" id="hs-g" ref={ref}>
      {hata ? "Google girişi yüklenemedi; bağlantını kontrol edip sayfayı yenile." : null}
    </div>
  )
}

const YARDIM: [ReactNode, string, string][] = [
  [
    <span className="ico">
      <U id="c-kart" />
    </span>,
    "Kartların ve uygulamaların",
    "Seçtiklerine göre kampanyalar ve harita sana göre süzülür.",
  ],
  [
    <span className="gline">
      <U id="c-kilit" />
    </span>,
    "Gizlilik",
    "Giriş yapmazsan seçimlerin yalnızca bu cihazda saklanır; Google ile giriş yaparsan e-posta adresin ve seçimlerin hesabında saklanır (Profilim → Aydınlatma Metni). Geri bildirim gönderirsen, çözüldüğünde sana haber verebilmemiz için bu cihazda rastgele bir takip kodu tutulur. Bazı istasyonlarda anlık durum için tarayıcınız ağın altyapı sağlayıcısına (electroop) doğrudan bağlanır; bu bağlantıda IP adresiniz o sağlayıcıya iletilir. \"Yol üstü\" listesinde yolun çizgisi sunucumuz aracılığıyla OSRM'den (OpenStreetMap) alınır; başlangıç ve varış noktası yaklaşık 100 m'ye yuvarlanır, IP adresiniz iletilmez. Kişisel bilgi gönderilmez.",
  ],
]

export function Profil({ K, hata }: { K: Motor | null; hata: boolean }) {
  const [, yenile] = useReducer((x: number) => x + 1, 0)
  const [ps, setPs] = useState<Secim | null>(null),
    [ar, setAr] = useState<number | null>(null),
    [yardim, setYardim] = useState(false)
  const [msg, setMsg] = useState<{ t: string; bad?: boolean }>({ t: "" }),
    [kodIn, setKodIn] = useState(""),
    [bilMsg, setBilMsg] = useState(""),
    [bilMesgul, setBilMesgul] = useState(false)
  const [iosKur, setIosKur] = useState(false)
  const pmsg = (t: string, bad = false) => setMsg({ t, bad })
  const degisti = useCallback(() => {
    if (K) profilDegisti(K, yenile)
  }, [K])
  const kapatPs = useCallback(() => setPs(null), []),
    kapatAr = useCallback(() => setAr(null), []),
    kapatY = useCallback(() => setYardim(false), [])
  const kodRef = useRef<HTMLInputElement>(null)

  // Hesap: oturum varsa hesaptaki profil yeniyse alınır, eskiyse bu cihazdaki gönderilir
  useEffect(() => {
    if (!K) return
    fetch("/api/hesap/ayar")
      .then(r => r.json())
      .then(j => {
        HS.id = j.google || ""
      })
      .catch(() => {})
      .finally(() => {
        HS.hazir = true
        yenile()
      })
    if (HS.jeton)
      hsIstek("")
        .then(j => {
          const p = hsUygun(j)
          if (p) {
            profilAta(K, normalle(K, p))
            profilDegisti(K, yenile, true)
          } else if (HS.t > (j.guncel || 0)) hsGonder(K.profil, yenile)
          yenile()
        })
        .catch(() => yenile())
  }, [K])
  useEffect(() => {
    const bip = (e: Event) => {
      e.preventDefault()
      kurEvt = e as typeof kurEvt
      yenile()
    }
    const kuruldu = () => {
      an("kurulum", "ana ekrana eklendi")
      lsSet("wk.install", "kuruldu")
      kurEvt = null
      yenile()
    }
    addEventListener("beforeinstallprompt", bip)
    addEventListener("appinstalled", kuruldu)
    const tik = (e: MouseEvent) => {
      const t = e.target as Element
      if (!t.closest("#tip") && !t.closest("[aria-controls=tip]")) closeTip()
    }
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) closeTip(true)
    }
    const kay = () => closeTip()
    document.addEventListener("click", tik)
    document.addEventListener("keydown", tus)
    addEventListener("scroll", kay, { passive: true })
    return () => {
      removeEventListener("beforeinstallprompt", bip)
      removeEventListener("appinstalled", kuruldu)
      document.removeEventListener("click", tik)
      document.removeEventListener("keydown", tus)
      removeEventListener("scroll", kay)
    }
  }, [])

  const giris = useCallback(
    async (kimlik: string) => {
      if (!K) return
      HS.durum = "Giriş yapılıyor…"
      yenile()
      try {
        const j = await hsIstek("/giris", { kimlik })
        HS.jeton = j.jeton
        lsSet("wk.oturum", j.jeton)
        if (j.profil && j.guncel) {
          HS.t = 0
          const p = hsUygun(j)
          if (p) {
            profilAta(K, normalle(K, p))
            profilDegisti(K, yenile, true)
          }
          HS.durum = "Seçimlerin hesabından yüklendi."
          pmsg("Hesabındaki seçimler bu cihaza yüklendi.")
        } else {
          HS.eposta = j.eposta || ""
          HS.izin = !!j.izin
          if (!HS.t) {
            HS.t = Date.now()
            lsSet("wk.ptar", String(HS.t))
          }
          hsGonder(K.profil, yenile)
          pmsg("Giriş yapıldı; seçimlerin hesabına kaydediliyor.")
        }
      } catch {
        HS.durum = ""
        pmsg("Giriş yapılamadı. Biraz sonra yeniden dene.", true)
      }
      yenile()
    },
    [K],
  )

  const sayfa = (icerik: ReactNode) => (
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
      <BolumCubugu secili="profil" />
      <main className="view wrap profil-sayfa" aria-label="Profilim">
        {icerik}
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
            {YARDIM.map(([i, b, t]) => (
              <li key={b}>
                <span className="gi">{i}</span>
                <span>
                  <b>{b}</b>
                  {t}
                </span>
              </li>
            ))}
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

  if (!K)
    return sayfa(
      <>
        <div className="hero">
          <h1>Profilim</h1>
        </div>
        {hata ? (
          <div className="empty">
            Profil bilgileri yüklenemedi. Bağlantını kontrol edip sayfayı yenile.
            <br />
            <button type="button" className="btn" onClick={() => location.reload()}>
              Yenile
            </button>
          </div>
        ) : (
          <p className="note">Yükleniyor…</p>
        )}
      </>,
    )

  const P = K.profil,
    bos = K.profileEmpty()
  const pv = (l: string[]) => (
    <span className={"pv" + (l.length ? "" : " bos")}>{l.length ? l.join(", ") : "Seçilmedi"}</span>
  )
  const agl = agSecili(K)
  const uyanSay = bos ? 0 : K.kampanyalar.filter(c => K.kampUyar(c)).length
  const kod = bos ? "" : profilKodu(P)
  const bilAcik = pushAcik()
  const kurOk = !IS_STANDALONE() && (!!kurEvt || IS_IOS)
  const ib = (tip: string, label: string, ek: { link?: string; linkAd?: string; id?: string } = {}) => (
    <TipDugme cls="rp-ib" tip={tip} label={label} link={ek.link} linkAd={ek.linkAd}>
      {IC.bilgi}
    </TipDugme>
  )
  const aracIs = (tur: "vs" | "sil", i: number) => {
    if (tur === "vs") {
      const [a] = P.araclar.splice(i, 1)
      P.araclar.unshift(a)
      P.arac = aracMarka(a.marka)
      return degisti()
    }
    const a = P.araclar[i]
    if (!confirm(`${aracAd(a)} silinsin mi?`)) return
    P.araclar.splice(i, 1)
    if (i === 0 && P.araclar[0]) P.arac = aracMarka(P.araclar[0].marka)
    degisti()
  }
  const satir = (
    k: Secim,
    ikon: string,
    ad: string,
    deger: ReactNode,
    bilgi?: ReactNode,
    ek?: ReactNode,
    id?: string,
  ) => (
    <div className="pr" id={id}>
      <span className="pi">
        <U id={ikon} />
      </span>
      <div className="ptx">
        <div className="ptl">
          <button
            type="button"
            className="pt"
            aria-describedby={"pv-" + k}
            aria-haspopup="dialog"
            onClick={e => {
              e.currentTarget.focus({ preventScroll: true })
              closeTip()
              setPs(k)
            }}
          >
            {ad}
          </button>
          {bilgi}
        </div>
        <span id={"pv-" + k} className="contents">
          {deger}
        </span>
      </div>
      {ek}
      <svg className="pk" viewBox="0 0 24 24" aria-hidden="true">
        <use href="#c-ok" />
      </svg>
    </div>
  )
  const cok = P.araclar.length > 1

  return sayfa(
    <>
      <div className="hero">
        <h1>Profilim</h1>
      </div>
      {(HS.id || HS.jeton) && (
        <div className="sec hs" id="p-hesap">
          <div className="ph">
            <span className="pi">
              <U id="c-kisi" />
            </span>
            <h2>Hesabım</h2>
            {ib(
              "Google hesabınla giriş yaparsan kart, uygulama, ağ ve araç seçimlerin bilgisayarında ve telefonunda aynı olur. Hesapta yalnızca e-posta adresin ve bu seçimler saklanır; şifre tutulmaz.",
              "Hesabım hakkında",
            )}
          </div>
          {!HS.jeton ? (
            <div id="hs-dis">
              <GoogleDugme giris={giris} />
              <p className="hs-k">
                Giriş yaparak <a href="/gizlilik.html">Aydınlatma Metni</a>'ni okuduğunu kabul edersin.
              </p>
            </div>
          ) : (
            <div id="hs-ic">
              <p className="hs-e">
                <b id="hs-ep">{HS.eposta || "Google hesabın"}</b>
                <span id="hs-dur">{HS.durum || "Seçimlerin bu hesapla bütün cihazlarında aynı."}</span>
              </p>
              <label className="rp-chk">
                <input
                  type="checkbox"
                  id="hs-izin"
                  checked={HS.izin}
                  onChange={e => {
                    const v = e.target.checked
                    HS.izin = v
                    yenile()
                    hsIstek("/izin", { izin: v })
                      .then(j => {
                        HS.izin = j.izin
                        pmsg(
                          v
                            ? "Kampanya e-postalarına izin verdin; istediğin zaman kaldırabilirsin."
                            : "Kampanya e-postası iznin kaldırıldı.",
                        )
                      })
                      .catch(() => {
                        HS.izin = !v
                        yenile()
                        pmsg("Kaydedilemedi. Biraz sonra yeniden dene.", true)
                      })
                  }}
                />{" "}
                Kampanyaları e-posta ile almak istiyorum
              </label>
              <div className="hs-a">
                <button
                  type="button"
                  className="btn"
                  id="hs-cikis"
                  onClick={() => {
                    hsIstek("/cikis", {}).catch(() => {})
                    hsBitir()
                    try {
                      google()?.accounts.id.disableAutoSelect()
                    } catch {
                      /* yok */
                    }
                    pmsg("Çıkış yapıldı. Seçimlerin bu cihazda kalır.")
                    yenile()
                  }}
                >
                  Çıkış yap
                </button>
                <button
                  type="button"
                  className="linkbtn danger"
                  id="hs-sil"
                  onClick={() => {
                    if (
                      !confirm(
                        "Hesabın ve hesapta saklanan seçimlerin kalıcı olarak silinsin mi? Bu cihazdaki seçimler kalır.",
                      )
                    )
                      return
                    hsIstek("/sil", {})
                      .then(() => {
                        hsBitir()
                        pmsg("Hesabın ve hesaptaki bilgilerin silindi.")
                        yenile()
                      })
                      .catch(() => pmsg("Silinemedi. Biraz sonra yeniden dene.", true))
                  }}
                >
                  Hesabımı sil
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <div className="sec pl">
        {satir("banka", "c-kart", "Kartlarım", pv(K.bankalar.filter(b => P.banka.includes(b.id)).map(b => b.name)))}
        {satir(
          "uyg",
          "c-uyg",
          "Şarj uygulamalarım",
          pv(
            uygListesi(K)
              .filter(x => P[x.pk].includes(x.v))
              .map(x => x.ad),
          ),
          ib(
            "Telefonunda yüklü şarj uygulamaları: şarj ağlarının kendi uygulamaları (ZES, Trugo…) ve birçok ağda geçenler (Rotawatt…). Seçtiğin uygulamanın ağlarındaki kampanyaları gösteririz; o uygulamayla şarj başlatabildiğin ağlar da kendiliğinden hesaba katılır (ör. Trugo → Eşarj, Oncharge, Shell Recharge).",
            "Şarj uygulamalarım hakkında",
          ),
          agl.length ? (
            <span className="pn" id="pn-ag" title={`Bu uygulamalarla ${agl.length} şarj ağında şarj başlatabilirsin`}>
              {agl.length} ağ
            </span>
          ) : null,
          "p-uyg-h",
        )}
      </div>
      <div className="sec">
        <div className="ph">
          <span className="pi">
            <U id="c-araba" />
          </span>
          <h2>Araçlarım</h2>
          {ib(
            "Rota planlamada batarya ve tüketim için kullanılır. Varsayılan aracın markası kampanya eşleşmesinde de sayılır.",
            "Araçlarım hakkında",
          )}
        </div>
        <div id="p-araclar">
          {P.araclar.length > 0 && (
            <div className="arl">
              {P.araclar.map((a, i) => (
                <div key={a.id + i} className={"arc" + (i === 0 && cok ? " vs" : "")}>
                  <div className="ai">
                    <div className="an">
                      {aracAd(a)}
                      {i === 0 && cok && <span className="tag">VARSAYILAN</span>}
                    </div>
                    <div className="ad">
                      {a.ad ? `${a.marka} ${a.model} · ` : ""}
                      {a.surum ? a.surum + " · " : ""}
                      {vg(a.kwh)} kWh · {vg((a.wh || 0) / 10)} kWh/100 km
                      {a.dc ? ` · DC ${Math.round(a.dc)} kW` : ""}
                    </div>
                  </div>
                  <div className="ab">
                    {i > 0 && (
                      <button type="button" onClick={() => aracIs("vs", i)}>
                        Varsayılan
                      </button>
                    )}
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={e => {
                        e.currentTarget.focus({ preventScroll: true })
                        setAr(i)
                      }}
                    >
                      Düzenle
                    </button>
                    <button type="button" aria-label={`${aracAd(a)} aracını sil`} onClick={() => aracIs("sil", i)}>
                      Sil
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {P.araclar.length < ARAC_EN_COK && (
            <button
              type="button"
              className="chip setup"
              aria-haspopup="dialog"
              onClick={e => {
                e.currentTarget.focus({ preventScroll: true })
                setAr(-1)
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Araç ekle
            </button>
          )}
        </div>
        <div className="ph pil">
          <span className="pi">
            <U id="c-pin" />
          </span>
          <h2>
            <label htmlFor="p-il">Bölgem</label>
          </h2>
          {ib("Yalnızca belli illerde geçerli kampanyalar için.", "Bölgem hakkında")}
          <select
            id="p-il"
            value={P.il}
            onChange={e => {
              P.il = ILLER.includes(e.target.value) ? e.target.value : ""
              degisti()
            }}
          >
            <option value="">Seç</option>
            {ILLER.map(i => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </div>
        {!bos && (
          <div className="sumbox">
            <b id="p-n">{uyanSay}</b>
            <span id="p-sum">kampanya sana uyuyor</span>
            <a className="btn primary" id="p-go" href="/kampanya/#bana=1">
              Göster
            </a>
          </div>
        )}
      </div>
      <KayitliYerler mesaj={pmsg} />
      <div className={"sec rowsec" + (bilAcik ? " on" : "")} id="p-bil">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={{ flex: "none" }}>
          <use href="#c-zil" />
        </svg>
        <p id="p-bil-p">
          <span id="p-bil-t">{bilMsg || (bilAcik ? "Bildirimler açık" : "Kampanya bildirimleri")}</span>
          {ib(
            !PUSH_OK
              ? IS_IOS && !IS_STANDALONE()
                ? "Bildirim almak için önce WattKaç'ı ana ekrana ekle, sonra uygulamadan bu ekranı aç."
                : "Bu tarayıcı bildirimleri desteklemiyor."
              : bilAcik
                ? "Sana uyan yeni kampanyada haber veririz; günde en fazla bir bildirim."
                : "Sana uyan yeni kampanya çıkınca bildirim gelsin. Günde en fazla bir bildirim.",
            "Bildirimler hakkında",
          )}
        </p>
        {PUSH_OK && (
          <button
            type="button"
            className={bilAcik ? "btn" : "btn primary"}
            id="p-bil-b"
            disabled={bilMesgul}
            onClick={async () => {
              setBilMesgul(true)
              setBilMsg(await pushDegistir(K))
              setBilMesgul(false)
            }}
          >
            {bilAcik ? "Kapat" : "Aç"}
          </button>
        )}
      </div>
      <p className="privacy">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style={{ flex: "none" }}>
          <use href="#c-kilit" />
        </svg>
        <span>Gizlilik</span>
        {ib(
          "Giriş yapmazsan seçimlerin yalnızca bu cihazda saklanır. Google ile giriş yaparsan e-posta adresin ve seçimlerin hesabında saklanır; bildirimleri açarsan sana uygun kampanyayı seçebilmek için seçimlerin sunucuya da kaydedilir.",
          "Gizlilik hakkında",
          { link: "/gizlilik.html", linkAd: "Aydınlatma Metni" },
        )}
      </p>
      <details className="sec fold">
        <summary>Başka cihaza taşı</summary>
        <div className="row">
          <input className="field" id="p-code" readOnly aria-label="Profil kodu" value={kod} ref={kodRef} />
          <button
            type="button"
            className="btn"
            id="p-copy"
            disabled={bos}
            onClick={async () => {
              if (!kod) return
              try {
                await navigator.clipboard.writeText(kod)
                pmsg("Kod kopyalandı.")
              } catch {
                kodRef.current?.select()
                pmsg("Kodu seçtim; elle kopyalayabilirsin.")
              }
            }}
          >
            Kopyala
          </button>
        </div>
        <div className="row">
          <input
            className="field"
            id="p-in"
            placeholder="Diğer cihazdaki kodu yapıştır"
            aria-label="Profil kodunu yapıştır"
            autoComplete="off"
            value={kodIn}
            onChange={e => setKodIn(e.target.value)}
          />
          <button
            type="button"
            className="btn"
            id="p-apply"
            onClick={() => {
              const r = profilCoz(K, kodIn)
              if (!r) return pmsg("Bu kod geçerli görünmüyor.", true)
              profilAta(K, r)
              setKodIn("")
              degisti()
              pmsg("Seçimlerin yüklendi.")
            }}
          >
            Uygula
          </button>
        </div>
      </details>
      <div id="pmsg" role="status" aria-live="polite" className={msg.bad ? "bad" : ""}>
        {msg.t}
      </div>
      {!IS_STANDALONE() && (
        <div className="sec rowsec" id="p-app">
          <p id="p-app-p">
            <span>Uygulama gibi kullan</span>
            {ib(
              kurOk
                ? "WattKaç'ı ana ekranına ekle, uygulama gibi aç."
                : "Tarayıcının menüsünden «Ana ekrana ekle» ya da «Uygulamayı yükle» seçeneğiyle WattKaç'ı uygulama gibi kullanabilirsin.",
              "Ana ekrana ekleme hakkında",
            )}
          </p>
          {kurOk && (
            <button
              type="button"
              className="btn primary"
              id="p-install"
              onClick={async () => {
                if (kurEvt) {
                  kurEvt.prompt()
                  const r = await kurEvt.userChoice.catch(() => null)
                  kurEvt = null
                  if (r && r.outcome === "accepted") lsSet("wk.install", "kuruldu")
                  yenile()
                } else setIosKur(true)
              }}
            >
              Ana ekrana ekle
            </button>
          )}
        </div>
      )}
      {iosKur && (
        <p className="note" role="status">
          <b>Ana ekrana ekle</b> Safari'de alttaki Paylaş düğmesine, sonra «Ana Ekrana Ekle»ye dokun.
        </p>
      )}
      <div className="row plinks">
        <a className="linkbtn" href="/geri/">
          Geri bildirim gönder
        </a>
        <button
          type="button"
          className="linkbtn danger"
          id="p-reset"
          onClick={() => {
            if (confirm("Seçtiğin kartlar, uygulamalar ve araçlar silinsin mi?")) {
              profilAta(K, bosProfil())
              degisti()
              pmsg("Seçimlerin silindi.")
            }
          }}
        >
          Seçimlerimi sıfırla
        </button>
      </div>

      <SecimPenceresi k={ps} K={K} kapat={kapatPs} degisti={degisti} />
      <AracPenceresi i={ar} K={K} kapat={kapatAr} degisti={degisti} />
    </>,
  )
}
