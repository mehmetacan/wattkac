// Kampanyalar sayfası (/kampanya/): ana sitedeki v-kamp'ın React karşılığı (site/index.html → readHash/writeHash, buildFilters,
// renderQuick, match, card, render, markSeen). Sınıf adları ve görünüm birebir; durum adres çubuğunda (#banka=…&ag=…&tip=…&q=…&sirala=…&bana=…).
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { useEffect, useMemo, useRef, useState } from "react"
import type { ReactNode } from "react"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { ALL, fold, gunOk, gunTxt, kampIdleri, saatli, todayIst } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"
import { an } from "@/lib/olay"
import { SEMBOLLER } from "@/harita/semboller"
import { IC, U } from "@/components/simge"
import { TipDugme, TipKutu, closeTip } from "@/components/ipucu"

const tr = (a: string, b: string) => a.localeCompare(b, "tr")
const fmtNum = (v: number) =>
  v.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
const safeUrl = (u?: string) => (/^https?:\/\//i.test(u || "") ? u! : "#")
const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* yok */
  }
}
const AY = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
]
const daysLeft = (bit: string) =>
  Math.round((+new Date(bit + "T00:00:00Z") - +new Date(todayIst() + "T00:00:00Z")) / 864e5)
function daysText(c: Kamp) {
  const dl = c.bit ? daysLeft(c.bit) : null
  return {
    dl,
    txt: dl === null ? c.son || "" : dl === 0 ? "Son gün bugün" : `${dl} gün kaldı`,
    son: c.son || "",
  }
}
// Son 7 günde eklenen (ya da başlayan) kampanya "Yeni" etiketi alır
const isNew = (c: Kamp) => {
  const t = c.eklendi || c.bas
  if (!t) return false
  const d = -daysLeft(t)
  return d >= 0 && d <= 7
}
// Kart koşullu uygulama kampanyası (ör. Shell Recharge + Garanti BBVA) banka filtresinde ve "Banka kartı" türünde de görünür
const kartKid = (c: Kamp) => (c.tip === "banka" ? c.kid : c.kart || "")
// Alt çubuktaki sayı için: kampanyalar ekranı açılınca o anki bütün kampanyalar "görüldü" sayılır
const campKey = (c: Kamp) => `${c.kid}|${c.big}|${c.bas || ""}`

type Durum = {
  banka: Set<string>
  ag: Set<string>
  tip: Set<string>
  q: string
  sort: string
  bana: boolean | null
}
function hashOku(): Durum {
  const p = new URLSearchParams(location.hash.slice(1)),
    k = (x: string) => new Set((p.get(x) || "").split(",").filter(Boolean))
  return {
    banka: k("banka"),
    ag: k("ag"),
    tip: new Set([...k("tip")].map(t => (t === "ag" ? "uygulama" : t))), // eski tip=ag → Şarj uygulaması
    q: p.get("q") || "",
    sort: ["son", "yeni", "kurum"].includes(p.get("sirala") || "") ? p.get("sirala")! : "son",
    bana: p.get("bana") === "1" ? true : p.get("bana") === "0" ? false : null,
  }
}
function hashYaz(S: Durum) {
  const p = new URLSearchParams()
  for (const k of ["banka", "ag", "tip"] as const) if (S[k].size) p.set(k, [...S[k]].join(","))
  if (S.q) p.set("q", S.q)
  if (S.sort !== "son") p.set("sirala", S.sort)
  if (S.bana !== null) p.set("bana", S.bana ? "1" : "0")
  const h = p.toString()
  history.replaceState(null, "", h ? "#" + h : location.pathname + location.search)
}

// Ağ kampanyasında yazan fiyat ağın liste fiyatından düşükse liste fiyatı üstü çizili yanında gösterilir
function listeCizgi(K: Motor, c: Kamp, h?: string): ReactNode {
  if (c.tip !== "ag" || !h) return h || ""
  const x = K.tarOf(c.kurum) as Record<string, any> | null
  if (!x) return h
  const out: ReactNode[] = []
  let son = 0
  for (const m of h.matchAll(/\b(AC|DC) (\d+,\d+) TL\/kWh/g)) {
    const l = x[m[1].toLowerCase()]
    if (l && l.max > parseFloat(m[2].replace(",", "."))) {
      out.push(
        h.slice(son, m.index),
        <span key={m.index}>
          {m[1]} <s>{fmtNum(l.max)}</s> {m[2]} TL/kWh
        </span>,
      )
      son = m.index! + m[0].length
    }
  }
  return out.length ? (
    <>
      {out}
      {h.slice(son)}
    </>
  ) : (
    h
  )
}

/* Yerli <dialog>: Esc ve Android geri hareketi tarayıcıdan, odak kapanınca açan düğmeye döner */
function Pencere({
  acik,
  kapat,
  className,
  label,
  ilkOdak,
  children,
}: {
  acik: boolean
  kapat: () => void
  className: string
  label: string
  ilkOdak?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (acik && !d.open) {
      d.showModal()
      if (ilkOdak) d.querySelector<HTMLElement>(ilkOdak)?.focus()
    } else if (!acik && d.open) d.close()
  }, [acik, ilkOdak])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const f = () => {
      closeTip()
      kapat()
    }
    d.addEventListener("close", f)
    return () => d.removeEventListener("close", f)
  }, [kapat])
  return (
    <dialog ref={ref} className={className} aria-label={label}>
      {children}
    </dialog>
  )
}

function Kart({ c, K, S, kid }: { c: Kamp; K: Motor; S: Durum; kid: string }) {
  const P = K.profil,
    { dl, txt, son } = daysText(c)
  const ags = K.agler(),
    hit = (s: string) => S.ag.has(s) || ags.includes(s)
  const sts = c.st.toSorted((a, b) => +hit(b) - +hit(a)),
    MAXST = 3
  const myKart = !!kartKid(c) && P.banka.includes(kartKid(c)),
    myUyg = c.tip === "uygulama" && P.uyg.includes(c.kid || ""),
    my = myKart || myUyg
  const gt = gunTxt(c),
    bugun = !!gt && gunOk(c)
  const how = c.tip !== "ag" ? c.join : c.join && c.join !== c.kosul ? c.join : ""
  const tipAd =
    {
      banka: "Banka kartı kampanyası",
      ag: "Şarj uygulaması kampanyası: ağın kendi uygulamasıyla şarjda",
      uygulama: "Uygulama kampanyası: uygulamadan başlatılan şarjda",
    }[c.tip as "banka"] + (saatli(c) ? " (saat bazlı)" : "")
  const ic = saatli(c) ? IC.saat : c.tip === "ag" || c.tip === "uygulama" ? IC.uygulama : IC.banka
  return (
    <article className={"card " + (my ? "mine" : "")}>
      <div className="ct">
        <span className={"ico " + (c.tip === "ag" ? "uygulama" : c.tip)} title={tipAd}>
          {ic}
        </span>
        <div className="who">
          <div className="kurum">{c.kurum}</div>
          <div className="alt">{c.alt}</div>
        </div>
        {isNew(c) && <span className="bdg new">Yeni</span>}
        {c.kontrol && (
          <span className="bdg wait" title="Resmi sayfa otomatik açılamadı">
            Doğrulanıyor
          </span>
        )}
        {myKart ? <span className="bdg me">Kartın</span> : myUyg ? <span className="bdg me">Uygulaman</span> : null}
      </div>
      <div className="big">{listeCizgi(K, c, c.big)}</div>
      <div className="det">{listeCizgi(K, c, c.det)}</div>
      <div className="st" aria-label="Geçerli olduğu istasyonlar">
        {sts.slice(0, MAXST).map(s => (
          <span key={s} className={s === ALL ? "all" : hit(s) ? "hit" : ""}>
            {s}
          </span>
        ))}
        {sts.length > MAXST && <span className="rest">+{sts.length - MAXST}</span>}
      </div>
      <details className="how">
        <summary>Nasıl katılırım?</summary>
        {how && <p>{how}</p>}
        {c.kosul && (
          <>
            <h4>Koşullar</h4>
            <p>{c.kosul}</p>
          </>
        )}
        {sts.length > MAXST && (
          <>
            <h4>Geçerli istasyonlar</h4>
            <p>{sts.join(", ")}</p>
          </>
        )}
        {c.kontrol && (
          <>
            <h4>Doğrulanıyor</h4>
            <p>Resmi sayfa otomatik açılamadı; tarih ve oranı resmi sayfadan teyit et.</p>
          </>
        )}
      </details>
      <div className="foot">
        {gt && (
          <span
            className="bdg gun"
            title={bugun ? "Bugün geçerli" : "Yalnızca bu günlerde geçerli; haritada o gün uygulanır"}
          >
            {gt}
            {bugun ? " · bugün" : ""}
          </span>
        )}
        {txt && (
          <span className={"days " + (dl !== null && dl <= 3 ? "soon" : "")} title={son}>
            {IC.saat}
            {txt}
          </span>
        )}
        <span className="fa">
          <a
            className="src mapgo"
            href={"/harita/#kamp=" + encodeURIComponent(kid)}
            aria-label={`${c.kurum} kampanyasının geçerli olduğu istasyonları haritada gör`}
            onClick={() => an("filtre", "haritada gör: " + c.kurum)}
          >
            <U id="c-harita" />
            Haritada gör
          </a>
          <a
            className="src"
            href={safeUrl(c.link)}
            target="_blank"
            rel="noopener nofollow"
            onClick={() => an("kampanya", c.kurum)}
          >
            Resmi sayfa ↗
          </a>
        </span>
      </div>
    </article>
  )
}

const YARDIM: [ReactNode, string, string][] = [
  [
    <span className="ico">
      <U id="c-kart" />
    </span>,
    "Banka kartı kampanyası",
    "Belirtilen kartla ödeyince kazanırsın.",
  ],
  [
    <span className="ico uygulama">
      <U id="c-uyg" />
    </span>,
    "Şarj uygulaması kampanyası",
    "Şarjı o uygulamadan başlatınca kazanırsın: şarj ağının kendi uygulaması (ZES, Trugo…) ya da birçok ağda geçen uygulama (Rotawatt…).",
  ],
  [
    <span className="ico uygulama">
      <U id="c-saat" />
    </span>,
    "Saat bazlı",
    "Yalnızca belli saatlerde geçerli indirim (ör. gece tarifesi).",
  ],
  [
    <span className="bdg gun">Her salı</span>,
    "Belli günlerde",
    "Yalnızca yazan günlerde geçerli; haritada da yalnızca o gün uygulanır.",
  ],
  [<span className="bdg new">Yeni</span>, "Yeni", "Son 7 günde eklenen kampanya."],
  [
    <span className="bdg wait">?</span>,
    "Doğrulanıyor",
    "Resmi sayfa otomatik açılamadı; ayrıntıyı resmi sayfadan teyit et.",
  ],
  [<span className="bdg me">Kartın</span>, "Kartın", "Profilinde seçtiğin karta uyan kampanya."],
  [
    <span className="gline">
      <U id="c-saat" />
    </span>,
    "Kalan süre",
    "Kampanyanın bitmesine kalan gün.",
  ],
]

export function Kampanyalar({ K, D }: { K: Motor | null; D: any }) {
  const [S, setS] = useState<Durum>(hashOku)
  const [filtre, setFiltre] = useState(false),
    [yardim, setYardim] = useState(false)
  const degis = (f: (s: Durum) => Partial<Durum>) => setS(s => ({ ...s, ...f(s) }))
  const ac = (s: Set<string>, v: string) => {
    const n = new Set(s)
    if (n.has(v)) n.delete(v)
    else n.add(v)
    return n
  }
  useEffect(() => {
    if (K) hashYaz(S)
  }, [S, K])
  useEffect(() => {
    const f = () => setS(hashOku())
    addEventListener("hashchange", f)
    return () => removeEventListener("hashchange", f)
  }, [])
  // Açılınca bütün kampanyalar "görüldü" sayılır (alt çubuktaki sayı kalkar)
  useEffect(() => {
    if (K) lsSet("wk.gorulen", JSON.stringify(K.kampanyalar.map(campKey)))
  }, [K])
  const kid = useMemo(() => (K ? kampIdleri(K.kampanyalar) : new WeakMap<Kamp, string>()), [K])
  const kapatF = useMemo(() => () => setFiltre(false), []),
    kapatY = useMemo(() => () => setYardim(false), [])

  if (!K)
    return (
      <Sayfa onYardim={() => setYardim(true)}>
        <div className="hero">
          <h1>Şarj kampanyaları</h1>
          <div className="upd" id="upd">
            {D === false ? "Yüklenemedi" : "Yükleniyor…"}
          </div>
        </div>
        {D === false && (
          <div className="empty">
            Kampanyalar yüklenemedi. Bağlantını kontrol edip sayfayı yenile.
            <br />
            <button type="button" className="btn" onClick={() => location.reload()}>
              Yenile
            </button>
          </div>
        )}
      </Sayfa>
    )

  const C = K.kampanyalar
  const useMine = S.bana ?? !K.profileEmpty()
  const agler = K.agler()
  const mine = (c: Kamp) => K.kampUyar(c)
  const qw = fold(S.q).split(/\s+/).filter(Boolean)
  const match = (c: Kamp) => {
    if (S.banka.size && !S.banka.has(kartKid(c))) return false
    if (S.ag.size && !(c.st.includes(ALL) || c.st.some(s => S.ag.has(s)))) return false
    // "Uygulama" türü şarj ağlarının kendi kampanyalarını da kapsar
    if (
      S.tip.size &&
      !S.tip.has(c.tip) &&
      !(c.kart && S.tip.has("banka")) &&
      !(c.tip === "ag" && S.tip.has("uygulama"))
    )
      return false
    if (useMine && !mine(c)) return false
    if (qw.length) {
      const h = fold([c.kurum, c.alt, c.big, c.det, c.join, c.kosul, ...c.st].join(" "))
      if (!qw.every(w => h.includes(w))) return false
    }
    return true
  }
  // Seçili ağa özel kampanyalar "tüm istasyonlar" kampanyalarından önce; "Yeniden eskiye"de eklenme tarihi
  const sel = S.ag.size ? S.ag : new Set(agler)
  const rel = (c: Kamp) => (sel.size && c.st.some(s => sel.has(s)) ? 0 : 1)
  const yeni = S.sort === "yeni",
    eklenme = (c: Kamp) => c.eklendi || c.bas || ""
  const list = C.filter(match).toSorted((a, b) =>
    yeni
      ? eklenme(b).localeCompare(eklenme(a)) || (a.bit || "9").localeCompare(b.bit || "9") || tr(a.kurum, b.kurum)
      : rel(a) - rel(b) ||
        (S.sort === "kurum"
          ? tr(a.kurum, b.kurum)
          : (a.bit || "9").localeCompare(b.bit || "9") || tr(a.kurum, b.kurum)),
  )
  const n = S.banka.size + S.ag.size + S.tip.size
  const uyMi = (c: Kamp) => c.tip === "ag" || (c.tip === "uygulama" && !c.kart)
  const uy = list.filter(uyMi),
    di = list.filter(c => !uyMi(c))
  const kart = (c: Kamp) => <Kart key={kid.get(c)} c={c} K={K} S={S} kid={kid.get(c) || ""} />
  const lh = (cls: string, ic: ReactNode, t: string) => (
    <h2 className={"lh " + cls}>
      {ic}
      {t}
    </h2>
  )
  const tipler: [string, string][] = [
    ["banka", "Banka kartı"],
    ["uygulama", "Şarj uygulaması"],
  ]
  const aglar = [...new Set(C.flatMap(c => c.st.filter(s => s !== ALL)))].toSorted(tr)
  const yok: string[] = (D.kampanyasiz_bankalar || []).map((x: string) => x.split(" (")[0])
  const sk: string = D.son_kontrol || D.guncelleme || "",
    fark = sk ? -daysLeft(sk) : 0,
    [, ay, gun] = sk.split("-")
  const sifirla = () =>
    setS(s => ({
      ...s,
      banka: new Set(),
      ag: new Set(),
      tip: new Set(),
      q: "",
      bana: false,
    }))
  const cip = (key: "banka" | "ag" | "tip", v: string, ad: ReactNode, cls = "") => (
    <button
      type="button"
      key={key + v}
      className={"chip " + cls}
      aria-pressed={S[key].has(v)}
      onClick={() => degis(s => ({ [key]: ac(s[key], v) }))}
    >
      {ad}
    </button>
  )

  return (
    <Sayfa onYardim={() => setYardim(true)}>
      <div className="hero">
        <h1>Şarj kampanyaları</h1>
        <div className={"upd" + (fark > 2 ? " stale" : "")} id="upd">
          {!sk
            ? ""
            : fark <= 0
              ? "Bugün kontrol edildi"
              : fark === 1
                ? "Dün kontrol edildi"
                : `Son kontrol: ${+gun} ${AY[+ay - 1]}`}
        </div>
      </div>
      <div className="searchrow">
        <input
          className="search"
          id="q"
          type="search"
          placeholder="Banka, istasyon, kart…"
          autoComplete="off"
          aria-label="Ara"
          value={S.q}
          onChange={e => degis(() => ({ q: e.target.value }))}
        />
        <button
          type="button"
          className="fbtn"
          id="open-f"
          aria-haspopup="dialog"
          aria-label="Filtre"
          title="Filtre"
          onClick={e => {
            e.currentTarget.focus({ preventScroll: true })
            setFiltre(true)
          }}
        >
          <U id="c-filtre" />
          <i id="fcount" hidden={!n}>
            {n || ""}
          </i>
        </button>
      </div>
      <div className="quick" id="quick">
        {K.profileEmpty() ? (
          <a className="chip setup" id="q-setup" href="/profil/">
            + Kartlarını seç
          </a>
        ) : (
          <button
            type="button"
            className="chip"
            id="q-mine"
            aria-pressed={useMine}
            onClick={() => degis(() => ({ bana: !useMine }))}
          >
            Bana uyanlar
          </button>
        )}
        {cip("tip", "banka", <>{IC.banka}Banka kartı</>)}
        {cip("tip", "uygulama", <>{IC.uygulama}Uygulama</>)}
      </div>
      <div className="bar">
        <div className="count" id="count" aria-live="polite">
          {list.length === C.length ? (
            `${C.length} kampanya`
          ) : (
            <>
              {list.length} kampanya <span>/ {C.length}</span>
            </>
          )}
        </div>
        <select id="sort" aria-label="Sırala" value={S.sort} onChange={e => degis(() => ({ sort: e.target.value }))}>
          <option value="son">Son günü yakın olan</option>
          <option value="yeni">Yeniden eskiye</option>
          <option value="kurum">Kuruma göre (A-Z)</option>
        </select>
      </div>
      <div className="list" id="list">
        {!list.length ? (
          <div className="empty">
            Bu seçime uyan kampanya yok.
            <br />
            <button type="button" className="btn" id="reset" onClick={sifirla}>
              Filtreleri temizle
            </button>
          </div>
        ) : yeni ? (
          list.map(kart)
        ) : uy.length && di.length ? (
          <>
            {lh("uy", IC.uygulama, "Şarj uygulaması kampanyaları")}
            {uy.map(kart)}
            {lh("", IC.banka, "Banka kartı kampanyaları")}
            {di.map(kart)}
          </>
        ) : (
          <>
            {lh(
              uy.length ? "uy" : "",
              uy.length ? IC.uygulama : IC.banka,
              uy.length ? "Şarj uygulaması kampanyaları" : "Banka kartı kampanyaları",
            )}
            {list.map(kart)}
          </>
        )}
      </div>
      {yok.length > 0 && (
        <p className="note" id="nocamp">
          <span>Kampanyası olmayanlar</span>
          <TipDugme
            cls="rp-ib"
            tip={`Bu dönem resmi sayfasında doğrulanmış şarj kampanyası olmayan: ${yok.join(", ")}.`}
            label="Kampanyası olmayanlar"
          >
            {IC.bilgi}
          </TipDugme>
        </p>
      )}
      <footer>
        Kampanyalar her sabah bankaların ve şarj ağlarının resmi sayfalarından kontrol edilir. Koşullar değişebilir;
        katılmadan önce resmi sayfaya bak. WattKaç hiçbir banka veya şarj ağıyla bağlantılı değildir.
        <br />
        <a className="linkbtn" href="/geri/">
          Hata mı gördün? Bildir
        </a>
        <nav className="seolinks" aria-label="Şarj ağları">
          <a href="/kampanyalar/">Tüm kampanyalar</a> · <a href="/sarj-agi/">Şarj ağları ve fiyatlar</a> ·{" "}
          {(
            [
              ["trugo", "Trugo"],
              ["zes", "ZES"],
              ["esarj", "Eşarj"],
              ["shell-recharge", "Shell Recharge"],
              ["voltrun", "Voltrun"],
              ["otopriz", "Otopriz"],
              ["ovolt", "Ovolt"],
              ["wat-mobilite", "WAT Mobilite"],
              ["astor-sarj", "ASTOR"],
            ] as const
          ).map(([u, a], i) => (
            <span key={u}>
              {i > 0 && " · "}
              <a href={`/sarj-agi/${u}/`}>{a}</a>
            </span>
          ))}
        </nav>
      </footer>

      <Pencere acik={filtre} kapat={kapatF} className="fsheet wk-yardim" label="Filtreler" ilkOdak="#fs-ok">
        <div className="fs-h">
          <span>Filtreler</span>
          <button type="button" aria-label="Kapat" onClick={kapatF}>
            {IC.x}
          </button>
        </div>
        <div className="fs-b">
          <h3>Kartım</h3>
          <div className="chips" id="f-banka">
            {K.bankalar.map(b => cip("banka", b.id, b.name))}
          </div>
          <h3>Geçerli olduğu şarj ağı</h3>
          <div className="chips" id="f-ag">
            {aglar.map(a => cip("ag", a, a, "ag"))}
          </div>
          <h3>Kampanya türü</h3>
          <div className="chips" id="f-tip">
            {tipler.map(([v, a]) => cip("tip", v, a))}
          </div>
        </div>
        <div className="fs-f">
          <button
            type="button"
            className="btn"
            id="fs-clear"
            onClick={() => degis(() => ({ banka: new Set(), ag: new Set(), tip: new Set() }))}
          >
            Temizle
          </button>
          <button type="button" className="btn primary" id="fs-ok" onClick={kapatF}>
            Sonuçları göster
          </button>
        </div>
      </Pencere>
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
    </Sayfa>
  )
}

function Sayfa({ onYardim, children }: { onYardim: () => void; children: ReactNode }) {
  useEffect(() => {
    const tik = (e: MouseEvent) => {
      const t = e.target as Element
      if (!t.closest("#tip") && !t.closest("[aria-controls=tip]")) closeTip()
    }
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) closeTip(true)
    }
    document.addEventListener("click", tik)
    document.addEventListener("keydown", tus)
    addEventListener("scroll", () => closeTip(), { passive: true })
    return () => {
      document.removeEventListener("click", tik)
      document.removeEventListener("keydown", tus)
    }
  }, [])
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
              onYardim()
            }}
          >
            <span aria-hidden="true" className="text-lg font-extrabold">
              ?
            </span>
          </button>
        }
      />
      <BolumCubugu secili="kamp" />
      <main className="view wrap kamp-sayfa" aria-label="Kampanyalar">
        {children}
      </main>
      <GeriBildirimKarti />
      <TipKutu />
    </div>
  )
}
