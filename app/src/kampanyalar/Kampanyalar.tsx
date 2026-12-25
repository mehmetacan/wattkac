// Kampanyalar sayfası (/kampanya/): "Şarj ağları", "Bankalar" ve "Diğer" sekmeleri, arama, süzgeçler ve kapanan satırlar.
import { useCallback, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { TipDugme } from "@/components/ipucu"
import { IC, U } from "@/components/simge"
import { jsonYaz } from "@/lib/depo"
import { ALL, kampIdleri } from "@/motor/kampanya"
import type { Kamp, KampanyaDosyasi, Motor } from "@/motor/kampanya"
import {
  degistir,
  gorulenAnahtari,
  hashOku,
  hashYaz,
  kalanGun,
  kartKid,
  kontrolYazisi,
  SEKMELER,
  siralama,
  SIRALAR,
  suzgec,
  tr,
  type Durum,
  type SecimAlani,
} from "./durum"
import { gruplar, ortakSatir, type Grup } from "./gruplar"
import { Satir } from "./Kart"
import { FiltrePenceresi, KAMPANYA_REHBERI } from "./Pencereler"
import { odaklaVe, SayfaKabugu } from "@/components/SayfaKabugu"

const SATIR_ADI = { ag: "ağ ve uygulama", banka: "banka", diger: "marka" }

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

const BOS_SECIM = { banka: new Set<string>(), ag: new Set<string>() }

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

/** Sonuç bu kadar satıra inince (arama, tek banka) satırlar açık gelir. */
const ACIK_SATIR = 2
/** Uzun listede önce bu kadar satır; kalanı "Diğer … göster" açar. */
const ILK_SATIR = 14

type ListeOz = { l: Grup[]; K: Motor; kid: WeakMap<Kamp, string>; sifirla: () => void }
function Liste({ l, K, kid, sifirla }: ListeOz) {
  const [hepsi, setHepsi] = useState(false)
  const [ters, setTers] = useState(() => new Set<string>())
  if (!l.length)
    return (
      <div className="empty">
        Bu seçime uyan kampanya yok.
        <br />
        <button type="button" className="btn" id="reset" onClick={sifirla}>
          Filtreleri temizle
        </button>
      </div>
    )
  const gizli = hepsi || l.length <= ILK_SATIR + 2 ? 0 : l.length - ILK_SATIR
  return (
    <>
      {l.slice(0, gizli ? ILK_SATIR : undefined).map(g => (
        <Satir
          key={g.ad}
          g={g}
          K={K}
          kid={kid}
          acik={l.length <= ACIK_SATIR !== ters.has(g.ad)}
          degis={() => setTers(degistir(ters, g.ad))}
        />
      ))}
      {gizli > 0 && (
        <button type="button" className="dgr" onClick={() => setHepsi(true)}>
          Diğer {gizli} ağı göster
        </button>
      )}
    </>
  )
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

type Degis = (f: (s: Durum) => Partial<Durum>) => void
type CipOz = { secili: boolean; sec: () => void; children: ReactNode }

function Cip({ secili, sec, children }: CipOz) {
  return (
    <button type="button" className="chip" aria-pressed={secili} onClick={sec}>
      {children}
    </button>
  )
}

function Sekmeler({ S, degis }: { S: Durum; degis: Degis }) {
  return (
    <div className="ksek" role="group" aria-label="Kampanyaları grupla">
      {SEKMELER.map(([v, ad]) => (
        <button type="button" key={v} aria-pressed={S.sekme === v} onClick={() => degis(() => ({ sekme: v }))}>
          {ad}
        </button>
      ))}
    </div>
  )
}

type AramaOz = { S: Durum; degis: Degis; n: number; filtreAc: () => void }

function Arama({ S, degis, n, filtreAc }: AramaOz) {
  return (
    <div className="searchrow">
      <input
        className="search"
        id="q"
        type="search"
        placeholder="Şarj ağı, banka ya da kart ara"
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

/** Sayı ve sağında "Bana uyanlar" (profil boşsa seçmeye götürür). */
function Sayac({ K, S, degis, n, satir }: { K: Motor; S: Durum; degis: Degis; n: number; satir: number }) {
  return (
    <div className="bar">
      <div className="count" id="count" aria-live="polite">
        {n} kampanya{" "}
        {satir > 0 && (
          <span>
            · {satir} {SATIR_ADI[S.sekme]}
          </span>
        )}
      </div>
      {K.profileEmpty() ? (
        <a className="chip setup" id="q-setup" href="/profil/">
          + Kartlarını seç
        </a>
      ) : (
        <Cip secili={S.bana} sec={() => degis(s => ({ bana: !s.bana }))}>
          Bana uyanlar
        </Cip>
      )}
    </div>
  )
}

function Icerik({ K, D }: { K: Motor; D: KampanyaDosyasi }) {
  const [S, degis] = useDurum(true)
  const [filtre, setFiltre] = useState(false)
  const kid = useMemo(() => kampIdleri(K.kampanyalar), [K])
  const C = K.kampanyalar
  const l = gruplar(K, S, C.filter(suzgec(K, S)).toSorted(siralama(S, K.agler())))
  const aglar = useMemo(() => [...new Set(C.flatMap(c => c.st.filter(s => s !== ALL)))].toSorted(tr), [C])
  // Filtrede yalnızca kampanyası olan bankalar; profilde bütün bankalar seçilebilir
  const kampanyali = K.bankalar.filter(b => S.banka.has(b.id) || C.some(c => kartKid(c) === b.id))
  const kapat = useCallback(() => setFiltre(false), [])
  const sifirla = () => degis(() => ({ ...BOS_SECIM, q: "", bana: false }))
  const cip = (alan: SecimAlani) => (v: string, ad: string) => (
    <Cip key={v} secili={S[alan].has(v)} sec={() => degis(s => ({ [alan]: degistir(s[alan], v) }))}>
      {ad}
    </Cip>
  )
  return (
    <>
      <Ust D={D} />
      <Sekmeler S={S} degis={degis} />
      <Arama S={S} degis={degis} n={S.banka.size + S.ag.size} filtreAc={() => setFiltre(true)} />
      <Sayac
        K={K}
        S={S}
        degis={degis}
        n={new Set(l.flatMap(g => g.l)).size}
        satir={l.filter(g => !ortakSatir(g)).length}
      />
      <div className="list" id="list">
        <Liste key={S.sekme + S.q} l={l} K={K} kid={kid} sifirla={sifirla} />
      </div>
      <Kampanyasizlar D={D} />
      <Alt />
      <FiltrePenceresi
        acik={filtre}
        kapat={kapat}
        temizle={() => degis(() => ({ ...BOS_SECIM, sort: "cok" }))}
        siralar={SIRALAR.map(([v, ad]) => (
          <Cip key={v} secili={S.sort === v} sec={() => degis(() => ({ sort: v }))}>
            {ad}
          </Cip>
        ))}
        bankalar={kampanyali.map(b => cip("banka")(b.id, b.name))}
        aglar={aglar.map(a => cip("ag")(a, a))}
      />
    </>
  )
}

export function Kampanyalar({ K, D }: { K: Motor | null; D: KampanyaDosyasi | false | null }) {
  useGorulen(K)
  return (
    <SayfaKabugu ad="Kampanyalar" sinif="kamp-sayfa" rehber={KAMPANYA_REHBERI}>
      {K && D ? <Icerik K={K} D={D} /> : <Yukleniyor hata={D === false} />}
    </SayfaKabugu>
  )
}
