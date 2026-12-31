// Hızlı kurulum: haritanın ilk açılışında bir kez (kartlar → uygulamalar → araç). Kart ve uygulamalar dokununca, araç pencere kapanırken profile yazılır;
// kapanınca (Atla, ✕, Bitir, Esc) bir daha açılmaz.
import { useRef, useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { oku, yaz } from "@/lib/depo"
import { an } from "@/lib/olay"
import { IC } from "@/components/simge"
import { KapatDugme, Pencere } from "@/components/Pencere"
import { aracKopya, surumYazisi } from "./arac"
import { Secimler, surumleri, useAracListesi, useSecim } from "./AracSecici"
import { useProfilSurumu } from "@/lib/profilSurumu"
import { profilDegisti } from "./degisim"
import { aracOneAl, tersle } from "./kayit"
import { oneCikanlar, uygListesi } from "./secenek"

const ANAHTAR = "wk.kurulum"
type Adim = { baslik: string; tur: "banka" | "ag" | "arac" }
const ADIMLAR: Adim[] = [
  { baslik: "Hangi kartların var?", tur: "banka" },
  { baslik: "Hangi şarj uygulamalarını kullanıyorsun?", tur: "ag" },
  { baslik: "Aracın hangisi?", tur: "arac" },
]
/** Kurulum hiç yapılmadıysa ve profil boşsa true. */
export const kurulumGerekli = (K: Motor) => !oku(ANAHTAR) && K.profileEmpty() && !K.profil.arac

type Oz = { K: Motor; degisti: () => void }

/** Kartlar ya da uygulamalar: dokununca seçilir / bırakılır. */
function Cipler({ K, degisti, banka }: Oz & { banka: boolean }) {
  const [tum, setTum] = useState(false)
  const P = K.profil
  const { one, dig } = oneCikanlar(uygListesi(K))
  const l: [string, string, "banka" | "uyg" | "ag"][] = banka
    ? K.bankalar.map(b => [b.id, b.name, "banka"])
    : [...one, ...dig.filter(x => tum || P[x.pk].includes(x.v))].map(x => [x.v, x.ad, x.pk])
  return (
    <div className="chips" id="ob-c">
      {l.map(([v, ad, pk]) => (
        <button
          type="button"
          key={pk + v}
          className="chip"
          aria-pressed={P[pk].includes(v)}
          onClick={() => {
            tersle(P[pk], v)
            degisti()
          }}
        >
          {banka ? null : IC.uygulama}
          {ad}
        </button>
      ))}
      {!banka && !tum && (
        <button type="button" className="chip setup" id="ob-tum" onClick={() => setTum(true)}>
          Tümünü göster
        </button>
      )}
    </div>
  )
}

/** Adım ya da liste değişince pencerenin kaydırılan gövdesi başa döner. */
const basaKaydir = (el: HTMLElement | null) => el?.closest(".fs-b")?.scrollTo(0, 0)

const EKSIK = "ob-eksik"

/** Araç adımının seçimi. Liste adım açılınca iner; seçilen araç pencere kapanırken varsayılan araç olarak yazılır. */
function useAracAdimi(K: Motor, acik: boolean) {
  const { L, hata } = useAracListesi(acik)
  const s = useSecim(L, null)
  const [uyar, setUyar] = useState(false)
  const kaydet = () => {
    const [a] = s.k ? K.aracNorm([aracKopya(s.k)]) : []
    if (!a) return false
    aracOneAl(K.profil, a)
    an("profil", "kurulum araç " + a.marka)
    return true
  }
  /** Marka seçilip model ya da sürüm boş bırakıldıysa uyarır ve boş listeye odaklanır. */
  const eksikMi = () => {
    const eksik = !!s.marka && !s.k
    setUyar(eksik)
    if (eksik) document.getElementById(s.model ? "as-surum" : "as-model")?.focus()
    return eksik
  }
  return { L, hata, s, uyar: uyar && !!s.marka && !s.k, kaydet, eksikMi }
}

/** Araç: marka → model (→ birden çoksa sürüm) açılır listeleri. */
function AracAdimi({ a }: { a: ReturnType<typeof useAracAdimi> }) {
  const { L, hata, s, uyar } = a
  return (
    <div id="ob-c">
      <p className="ob-s">
        {hata
          ? "Araç listesi yüklenemedi. Aracını sonra Profilim'den ekleyebilirsin."
          : "Rota planında menzil ve şarj durakları aracına göre hesaplanır."}
      </p>
      <Secimler L={L} hata={hata} s={s} kisa eksik={uyar ? EKSIK : undefined} />
      <p className="ob-e" id={EKSIK} role="alert">
        {uyar && `${s.model ? "Sürümü" : "Modeli"} seç ya da aracı eklemeden geçmek için Atla'ya dokun.`}
      </p>
      {L && s.k && surumleri(L, s.marka, s.model).length === 1 && <p className="ob-s">{surumYazisi(s.k)}</p>}
    </div>
  )
}

function Adimlar({ i }: { i: number }) {
  return (
    <span className="ob-d" id="ob-d" aria-hidden="true">
      {ADIMLAR.map((a, j) => (
        <i key={a.tur} className={j === i ? "on" : ""} />
      ))}
    </span>
  )
}

type KurulumOz = { acik: boolean; K: Motor; kapandi: () => void; degisti: () => void }

export function Kurulum({ acik, K, kapandi, degisti }: KurulumOz) {
  useProfilSurumu()
  const [i, setI] = useState(0)
  const govde = useRef<HTMLDivElement>(null)
  const { baslik, tur } = ADIMLAR[i]
  const son = i === ADIMLAR.length - 1
  const arac = useAracAdimi(K, acik && tur === "arac")
  const yenile = () => {
    profilDegisti(K)
    degisti()
  }
  const kapat = () => {
    yaz(ANAHTAR, "1")
    if (arac.kaydet()) yenile()
    kapandi()
  }
  const ileri = () => {
    if (!son) {
      setI(i + 1)
      return basaKaydir(govde.current)
    }
    if (arac.eksikMi()) return
    an("filtre", "kurulum bitti")
    kapat()
  }
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet ob" label="Hızlı kurulum" ilkOdak="#ob-next">
      <div id="ob" className="contents">
        <div className="fs-h">
          <span id="ob-t">{baslik}</span>
          <KapatDugme kapat={kapat} id="ob-x" />
        </div>
        <div className="fs-b" ref={govde}>
          {tur === "arac" ? (
            acik && <AracAdimi a={arac} />
          ) : (
            <Cipler key={tur} K={K} degisti={yenile} banka={tur === "banka"} />
          )}
        </div>
        <div className="fs-f ob-f">
          <button type="button" className="btn" id="ob-skip" onClick={kapat}>
            Atla
          </button>
          <Adimlar i={i} />
          <button type="button" className="btn primary" id="ob-next" onClick={ileri}>
            {son ? "Bitir" : "İleri"}
          </button>
        </div>
      </div>
    </Pencere>
  )
}
