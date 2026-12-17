// Kampanyalar sayfası (/kampanya/): süzgeçler, arama, sıralama ve kampanya kartları.
import { Fragment, useCallback, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { TipDugme, TipKutu } from "@/components/ipucu"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { IC, U } from "@/components/simge"
import { SEMBOLLER } from "@/harita/semboller"
import { jsonYaz } from "@/lib/depo"
import { ALL, kampIdleri } from "@/motor/kampanya"
import type { Kamp, KampanyaDosyasi, Motor } from "@/motor/kampanya"
import {
  degistir,
  gorulenAnahtari,
  hashOku,
  hashYaz,
  kalanGun,
  kontrolYazisi,
  siralama,
  suzgec,
  tr,
  uygulamaMi,
  type Durum,
  type SecimAlani,
} from "./durum"
import { Kart } from "./Kart"
import { FiltrePenceresi, YardimPenceresi } from "./Pencereler"

const TURLER: [string, string][] = [
  ["banka", "Banka kartı"],
  ["uygulama", "Şarj uygulaması"],
]

const SEO_AGLAR = [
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

const BOS_SECIM = { banka: new Set<string>(), ag: new Set<string>(), tip: new Set<string>() }

/** Sayfa durumu adres çubuğuyla eşit tutulur (geri/ileri ve paylaşılan bağlantı aynı görünümü açar). */
function useDurum(yaz: boolean) {
  const [S, setS] = useState<Durum>(hashOku)
  useEffect(() => {
    if (yaz) hashYaz(S)
  }, [S, yaz])
  useEffect(() => {
    const f = () => setS(hashOku())
    addEventListener("hashchange", f)
    return () => removeEventListener("hashchange", f)
  }, [])
  const degis = useCallback((f: (s: Durum) => Partial<Durum>) => setS(s => ({ ...s, ...f(s) })), [])
  return [S, degis] as const
}

/** Açılınca bütün kampanyalar "görüldü" sayılır (alt çubuktaki sayı kalkar). */
function useGorulen(K: Motor | null) {
  useEffect(() => {
    if (K) jsonYaz("wk.gorulen", K.kampanyalar.map(gorulenAnahtari))
  }, [K])
}

type Bolum = { cls: string; ic: ReactNode; baslik: string; l: Kamp[] }
const UYG_BASLIK = "Şarj uygulaması kampanyaları"
const BANKA_BASLIK = "Banka kartı kampanyaları"

/** Liste bölümleri: "Yeniden eskiye"de tek liste; yoksa önce uygulama, sonra banka kampanyaları. */
function bolumler(list: Kamp[], yeni: boolean): Bolum[] {
  if (yeni) return [{ cls: "", ic: null, baslik: "", l: list }]
  const uy = list.filter(uygulamaMi)
  const di = list.filter(c => !uygulamaMi(c))
  if (uy.length && di.length)
    return [
      { cls: "uy", ic: IC.uygulama, baslik: UYG_BASLIK, l: uy },
      { cls: "", ic: IC.banka, baslik: BANKA_BASLIK, l: di },
    ]
  if (uy.length) return [{ cls: "uy", ic: IC.uygulama, baslik: UYG_BASLIK, l: list }]
  return [{ cls: "", ic: IC.banka, baslik: BANKA_BASLIK, l: list }]
}

function Liste({
  list,
  K,
  S,
  kid,
  sifirla,
}: {
  list: Kamp[]
  K: Motor
  S: Durum
  kid: WeakMap<Kamp, string>
  sifirla: () => void
}) {
  if (!list.length)
    return (
      <div className="empty">
        Bu seçime uyan kampanya yok.
        <br />
        <button type="button" className="btn" id="reset" onClick={sifirla}>
          Filtreleri temizle
        </button>
      </div>
    )
  return bolumler(list, S.sort === "yeni").map(b => (
    <Fragment key={b.baslik}>
      {b.baslik && (
        <h2 className={"lh " + b.cls}>
          {b.ic}
          {b.baslik}
        </h2>
      )}
      {b.l.map(c => (
        <Kart key={kid.get(c)} c={c} K={K} S={S} kid={kid.get(c) || ""} />
      ))}
    </Fragment>
  ))
}

function Yukleniyor({ hata }: { hata: boolean }) {
  return (
    <>
      <div className="hero">
        <h1>Şarj kampanyaları</h1>
        <div className="upd" id="upd">
          {hata ? "Yüklenemedi" : "Yükleniyor…"}
        </div>
      </div>
      {hata && (
        <div className="empty">
          Kampanyalar yüklenemedi. Bağlantını kontrol edip sayfayı yenile.
          <br />
          <button type="button" className="btn" onClick={() => location.reload()}>
            Yenile
          </button>
        </div>
      )}
    </>
  )
}

function Ust({ D }: { D: KampanyaDosyasi }) {
  const sk = D.son_kontrol || D.guncelleme || ""
  return (
    <div className="hero">
      <h1>Şarj kampanyaları</h1>
      <div className={"upd" + (sk && -kalanGun(sk) > 2 ? " stale" : "")} id="upd">
        {kontrolYazisi(sk)}
      </div>
    </div>
  )
}

function Kampanyasizlar({ D }: { D: KampanyaDosyasi }) {
  const yok = (D.kampanyasiz_bankalar || []).map(x => x.split(" (")[0])
  if (!yok.length) return null
  return (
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
  )
}

function Alt() {
  return (
    <footer>
      Kampanyalar her sabah bankaların ve şarj ağlarının resmi sayfalarından kontrol edilir. Koşullar değişebilir;
      katılmadan önce resmi sayfaya bak. WattKaç hiçbir banka veya şarj ağıyla bağlantılı değildir.
      <br />
      <a className="linkbtn" href="/geri/">
        Hata mı gördün? Bildir
      </a>
      <nav className="seolinks" aria-label="Şarj ağları">
        <a href="/kampanyalar/">Tüm kampanyalar</a> · <a href="/sarj-agi/">Şarj ağları ve fiyatlar</a> ·{" "}
        {SEO_AGLAR.map(([u, a], i) => (
          <span key={u}>
            {i > 0 && " · "}
            <a href={`/sarj-agi/${u}/`}>{a}</a>
          </span>
        ))}
      </nav>
    </footer>
  )
}

type CipOz = {
  alan: SecimAlani
  v: string
  S: Durum
  degis: (f: (s: Durum) => Partial<Durum>) => void
  cls?: string
  children: ReactNode
}

function Cip({ alan, v, S, degis, cls = "", children }: CipOz) {
  return (
    <button
      type="button"
      className={"chip " + cls}
      aria-pressed={S[alan].has(v)}
      onClick={() => degis(s => ({ [alan]: degistir(s[alan], v) }))}
    >
      {children}
    </button>
  )
}

const odaklaVe = (f: () => void) => (e: React.MouseEvent<HTMLElement>) => {
  e.currentTarget.focus({ preventScroll: true })
  f()
}

type AramaOz = { S: Durum; degis: CipOz["degis"]; n: number; filtreAc: () => void }

function Arama({ S, degis, n, filtreAc }: AramaOz) {
  return (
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
        onClick={odaklaVe(filtreAc)}
      >
        <U id="c-filtre" />
        <i id="fcount" hidden={!n}>
          {n || ""}
        </i>
      </button>
    </div>
  )
}

function Hizli({ K, S, degis }: { K: Motor; S: Durum; degis: CipOz["degis"] }) {
  const bana = S.bana ?? !K.profileEmpty()
  return (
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
          aria-pressed={bana}
          onClick={() => degis(() => ({ bana: !bana }))}
        >
          Bana uyanlar
        </button>
      )}
      <Cip alan="tip" v="banka" S={S} degis={degis}>
        {IC.banka}Banka kartı
      </Cip>
      <Cip alan="tip" v="uygulama" S={S} degis={degis}>
        {IC.uygulama}Uygulama
      </Cip>
    </div>
  )
}

function Sayac({ n, top, sort, degis }: { n: number; top: number; sort: string; degis: CipOz["degis"] }) {
  return (
    <div className="bar">
      <div className="count" id="count" aria-live="polite">
        {n === top ? (
          `${top} kampanya`
        ) : (
          <>
            {n} kampanya <span>/ {top}</span>
          </>
        )}
      </div>
      <select
        id="sort"
        aria-label="Sırala"
        value={sort}
        onChange={e => degis(() => ({ sort: e.target.value as Durum["sort"] }))}
      >
        <option value="son">Son günü yakın olan</option>
        <option value="yeni">Yeniden eskiye</option>
        <option value="kurum">Kuruma göre (A-Z)</option>
      </select>
    </div>
  )
}

function Icerik({ K, D }: { K: Motor; D: KampanyaDosyasi }) {
  const [S, degis] = useDurum(true)
  const [filtre, setFiltre] = useState(false)
  const kid = useMemo(() => kampIdleri(K.kampanyalar), [K])
  const C = K.kampanyalar
  const list = C.filter(suzgec(K, S)).toSorted(siralama(S, K.agler()))
  const aglar = useMemo(() => [...new Set(C.flatMap(c => c.st.filter(s => s !== ALL)))].toSorted(tr), [C])
  const kapat = useCallback(() => setFiltre(false), [])
  const sifirla = () => degis(() => ({ ...BOS_SECIM, q: "", bana: false }))
  const cip =
    (alan: SecimAlani, cls = "") =>
    (v: string, ad: string) => (
      <Cip key={v} alan={alan} v={v} S={S} degis={degis} cls={cls}>
        {ad}
      </Cip>
    )
  return (
    <>
      <Ust D={D} />
      <Arama S={S} degis={degis} n={S.banka.size + S.ag.size + S.tip.size} filtreAc={() => setFiltre(true)} />
      <Hizli K={K} S={S} degis={degis} />
      <Sayac n={list.length} top={C.length} sort={S.sort} degis={degis} />
      <div className="list" id="list">
        <Liste list={list} K={K} S={S} kid={kid} sifirla={sifirla} />
      </div>
      <Kampanyasizlar D={D} />
      <Alt />
      <FiltrePenceresi
        acik={filtre}
        kapat={kapat}
        temizle={() => degis(() => BOS_SECIM)}
        bankalar={K.bankalar.map(b => cip("banka")(b.id, b.name))}
        aglar={aglar.map(a => cip("ag", "ag")(a, a))}
        turler={TURLER.map(([v, a]) => cip("tip")(v, a))}
      />
    </>
  )
}

export function Kampanyalar({ K, D }: { K: Motor | null; D: KampanyaDosyasi | false | null }) {
  const [yardim, setYardim] = useState(false)
  const kapat = useCallback(() => setYardim(false), [])
  useGorulen(K)
  return (
    <Sayfa onYardim={() => setYardim(true)}>
      {K && D ? <Icerik K={K} D={D} /> : <Yukleniyor hata={D === false} />}
      <YardimPenceresi acik={yardim} kapat={kapat} />
    </Sayfa>
  )
}

function Sayfa({ onYardim, children }: { onYardim: () => void; children: ReactNode }) {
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
            onClick={odaklaVe(onYardim)}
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
