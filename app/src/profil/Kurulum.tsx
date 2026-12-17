// Hızlı kurulum: ilk girişte bir kez (kartlar → uygulamalar → araç). Seçimler doğrudan profile yazılır.
// Ana sitedeki OB / renderOb / obArac / obSurum ile aynı. Kapanınca (Atla, ✕, Bitir, Esc) "wk.kurulum" yazılır, bir daha açılmaz.
import { useEffect, useState } from "react"
import { fold } from "@/motor/kampanya"
import type { Motor } from "@/motor/kampanya"
import { an } from "@/lib/olay"
import { IC } from "@/components/simge"
import { ARAC_EN_COK, aracAd, aracKopya, aracMarka, aracVeri, lsSet, profilDegisti, tr, uygListesi, vg } from "./ortak"
import type { AracKayit } from "./ortak"
import { Pencere } from "@/components/Pencere"

const ADIM: [string, string, "banka" | "ag" | "arac"][] = [
  ["Hangi kartların var?", "Kartına özel şarj kampanyalarını öne çıkaralım.", "banka"],
  [
    "Hangi şarj uygulamalarını kullanıyorsun?",
    "Seçtiğin uygulamaların ve şarj ettikleri ağların indirimlerini gösterelim.",
    "ag",
  ],
  [
    "Aracın hangisi?",
    "Modelini ve sürümünü seç; aracına özel indirimleri gösterelim, rota planlamada tüketimini kullanalım.",
    "arac",
  ],
]
// Türkiye'de en çok satanlar (ODMD 2026), araclar.json'da olanlar gösterilir
const POP = [
  "Togg T10X",
  "Togg T10F",
  "Tesla Model Y",
  "Mini Countryman",
  "Volvo EX30",
  "Volvo EX40",
  "BMW iX1",
  "Kia EV3",
  "Hyundai IONIQ 5",
  "Hyundai IONIQ 3",
  "BYD Sealion 7",
  "Škoda Elroq",
  "BYD Atto 2",
  "Ford Explorer EV",
  "Kia EV2",
  "BMW iX3",
  "Mercedes-Benz CLA EV",
  "Renault 5 E-Tech",
  "BYD Seal U",
  "Peugeot e-3008",
  "Citroën ë-C3",
  "Tesla Model 3",
]
const yilYaz = (y: [number, number]) => (y[0] === y[1] ? `${y[0]}` : `${y[0]}–${y[1]}`)

export const kurulumGerekli = (K: Motor) => {
  try {
    return !localStorage.getItem("wk.kurulum") && K.profileEmpty() && !K.profil.arac
  } catch {
    return false
  }
}

export function Kurulum({
  acik,
  K,
  kapandi,
  degisti,
}: {
  acik: boolean
  K: Motor
  kapandi: () => void
  degisti: () => void
}) {
  const [i, setI] = useState(0),
    [tum, setTum] = useState(false),
    [q, setQ] = useState(""),
    [m, setM] = useState(""),
    [L, setL] = useState<AracKayit[] | null>(null),
    [hata, setHata] = useState(false)
  const [, setSurum] = useState(0)
  const yenile = () => {
    setSurum(x => x + 1)
    degisti()
  }
  const kapat = () => {
    lsSet("wk.kurulum", "1")
    kapandi()
  }
  const [t, , k] = ADIM[i],
    son = i === ADIM.length - 1,
    P = K.profil
  useEffect(() => {
    if (acik && k === "arac" && !L)
      aracVeri()
        .then(d => setL(d.araclar))
        .catch(() => setHata(true))
  }, [acik, k, L])
  useEffect(() => {
    document.querySelector("#ob .fs-b")?.scrollTo(0, 0)
  }, [i, q, m])
  const tg = (pk: "banka" | "ag" | "uyg", v: string) => {
    const a = P[pk],
      j = a.indexOf(v)
    if (j >= 0) a.splice(j, 1)
    else a.push(v)
    profilDegisti(K, yenile)
  }
  const surumSec = (x: AracKayit) => {
    // seçilen sürüm varsayılan araç olur (Araç ekle ile aynı kayıt)
    const [a] = K.aracNorm([aracKopya(x)])
    if (!a) return
    const j = P.araclar.findIndex(y => y.id === a.id)
    if (j >= 0) P.araclar.splice(j, 1)
    else if (P.araclar.length >= ARAC_EN_COK) P.araclar.pop()
    P.araclar.unshift(a)
    P.arac = aracMarka(a.marka)
    setM("")
    an("profil", "kurulum araç " + a.marka)
    profilDegisti(K, yenile)
  }
  let icerik
  if (k !== "arac") {
    // Uygulamalar: önce en çok kullanılanlar; diğerleri (küçük ağların uygulamaları) "Tümünü göster"le
    const U = uygListesi(K),
      one = U.filter(x => x.one >= 0).toSorted((a, b) => a.one - b.one),
      dig = U.filter(x => x.one < 0 && (tum || P[x.pk].includes(x.v)))
    const L2: [string, string, "banka" | "uyg" | "ag"][] =
      k === "banka" ? K.bankalar.map(b => [b.id, b.name, "banka"]) : [...one, ...dig].map(x => [x.v, x.ad, x.pk])
    icerik = (
      <div className="chips" id="ob-c">
        {L2.map(([v, l, pk]) => (
          <button
            type="button"
            key={pk + v}
            className="chip"
            aria-pressed={P[pk].includes(v)}
            onClick={() => tg(pk, v)}
          >
            {k !== "banka" ? IC.uygulama : null}
            {l}
          </button>
        ))}
        {k !== "banka" && !tum && (
          <button type="button" className="chip setup" id="ob-tum" onClick={() => setTum(true)}>
            Tümünü göster
          </button>
        )}
      </div>
    )
  } else {
    const ad = (x: { marka: string; model: string }) => `${x.marka} ${x.model}`,
      sec = P.araclar[0]
    let ar
    if (!L)
      ar = (
        <p className="ob-s">
          {hata ? "Araç listesi yüklenemedi. Bağlantını kontrol edip yeniden dene." : "Araç listesi yükleniyor…"}
        </p>
      )
    else if (m)
      ar = (
        <>
          <p className="ob-s">
            <button type="button" className="linkbtn" style={{ padding: 0 }} onClick={() => setM("")}>
              ‹ Modeller
            </button>{" "}
            · <b>{m}</b> sürümünü seç
          </p>
          <div className="chips">
            {L.filter(x => ad(x) === m).map(x => (
              <button
                type="button"
                key={x.id}
                className="chip"
                aria-pressed={!!sec && sec.id === x.id}
                onClick={() => surumSec(x)}
              >
                {`${x.surum || "Standart"} · ${vg(x.kwh)} kWh · ${x.menzil} km · ${yilYaz(x.yil)}`}
              </button>
            ))}
          </div>
        </>
      )
    else {
      const tum = [...new Set(L.map(ad))],
        w = fold(q.trim()).split(/\s+/).filter(Boolean)
      const ms = w.length
        ? tum
            .filter(x => {
              const f = fold(x)
              return w.every(y => f.includes(y))
            })
            .toSorted(tr)
            .slice(0, 40)
        : POP.filter(x => tum.includes(x))
      ar = (
        <>
          {sec && (
            <p className="ob-s">
              Seçili: <b>{aracAd(sec)}</b>
              {sec.surum ? " · " + sec.surum : ""}
            </p>
          )}
          {!w.length && <p className="ob-s">Çok satanlar</p>}
          <div className="chips">
            {ms.length ? (
              ms.map(x => (
                <button
                  type="button"
                  key={x}
                  className="chip"
                  aria-pressed={!!sec && ad(sec) === x}
                  onClick={() => setM(x)}
                >
                  {x}
                </button>
              ))
            ) : (
              <p className="ob-s">Bulunamadı. Başka bir yazımla dene (ör. "model y", "t10x").</p>
            )}
          </div>
        </>
      )
    }
    icerik = (
      <div className="chips" id="ob-c">
        <input
          id="ob-q"
          className="ob-q"
          type="search"
          placeholder="Aracını ara: ör. Togg T10X, Model Y"
          autoComplete="off"
          aria-label="Araç ara"
          value={q}
          onChange={e => {
            setQ(e.target.value)
            setM("")
          }}
        />
        <div id="ob-ar" className="ob-ar">
          {ar}
        </div>
      </div>
    )
  }
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet ob" label="Hızlı kurulum" ilkOdak="#ob-next">
      <div id="ob" className="contents">
        <div className="fs-h">
          <span id="ob-t">{t}</span>
          <button type="button" id="ob-x" aria-label="Kapat" onClick={kapat}>
            {IC.x}
          </button>
        </div>
        <div className="fs-b">{icerik}</div>
        <div className="fs-f ob-f">
          <button type="button" className="btn" id="ob-skip" onClick={kapat}>
            Atla
          </button>
          <span className="ob-d" id="ob-d" aria-hidden="true">
            {ADIM.map((_, j) => (
              <i key={j} className={j === i ? "on" : ""} />
            ))}
          </span>
          <button
            type="button"
            className="btn primary"
            id="ob-next"
            onClick={() => {
              if (!son) setI(i + 1)
              else {
                an("filtre", "kurulum bitti")
                kapat()
              }
            }}
          >
            {son ? "Bitir" : "İleri"}
          </button>
        </div>
      </div>
    </Pencere>
  )
}
