// Asistanın anladıkları: varış, şarj ya da menzil ve durak koşulları. Kişi düzeltir, sonra çalıştırır.
import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Aralik } from "@/components/yerli"
import { aracAd } from "@/lib/aracAra"
import { cevre } from "@/lib/cevre"
import { rotaIstegiKoy } from "@/lib/rotaIstegi"
import { MOLA } from "@/motor/plan/tipler"
import { bosFiltre } from "../cekirdek/depo"
import type { Yer } from "../cekirdek/tipler"
import { rotaLink } from "../cekirdek/yer"
import { ekAd } from "../cekirdek/ek"
import { ekKur } from "./komutSuz"
import type { Taslak } from "./taslak"
import { yolUstuGoster } from "./yolUstu"

const yerYazisi = (y: Yer) => (y.alt ? `${y.ad}, ${y.alt}` : y.ad)
const yerler = (maske: number) =>
  cevre(maske)
    .map(([, , ad]) => ad)
    .join(", ")
const DUGME = "h-12 w-full rounded-full text-[15px] font-bold"

/** Varış: tek sonuç yazıyla, birden çoksa seçilebilir. */
function Varis({ l, i, sec }: { l: Yer[]; i: number; sec: (i: number) => void }) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-[13.5px] font-medium">
        Nereye
      </label>
      <select id={id} className="as-sec" value={i} onChange={e => sec(Number(e.target.value))}>
        {l.map((y, k) => (
          <option key={`${y.lat},${y.lon}`} value={k}>
            {yerYazisi(y)}
          </option>
        ))}
      </select>
    </div>
  )
}

const rotaSatirlari = (t: Taslak) => [
  ["Araç", t.arac ? aracAd(t.arac) : "Kayıtlı değil, sonraki ekranda seçersin"],
  ["Mola", t.kosul.bir ? `%${MOLA[0]}–${MOLA[1]} şarjla varılacak istasyonda` : ""],
  ["Plan", t.plan === "hizli" ? "En hızlı" : "En ucuz"],
]

/** Ağ ve güç koşulları: "Trugo · 180 kW ve üstü". */
function kosulAdi({ komut: k }: Taslak) {
  const ek = ekKur(bosFiltre(), k)
  return [...k.ag, ek && ekAd(ek)].filter(Boolean).join(" · ")
}

/** Söylenen koşullar ve karşılanamayan istekler. */
function Anlasilan({ t }: { t: Taslak }) {
  const l = [
    ["Nereden", t.a ? yerYazisi(t.a) : "Bulunduğun yer"],
    ["İstasyon", kosulAdi(t)],
    ["Her durakta", yerler(t.kosul.her)],
    ["Yolda bir kez", yerler(t.kosul.bir)],
    ...(t.tur === "rota" ? rotaSatirlari(t) : []),
  ].filter(([, v]) => v)
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-secondary p-3 text-[13.5px]">
        {l.map(([ad, v]) => (
          <div key={ad} className="contents">
            <dt className="text-muted-foreground">{ad}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {t.yapilamayan.length > 0 && (
        <p className="rounded-xl bg-warn-soft p-3 text-[13px] text-warn">
          Bunu yapamıyorum, hesaba katılmadı: <b>{t.yapilamayan.join(", ")}</b>
        </p>
      )}
    </>
  )
}

type Oz = { t: Taslak; duzelt: () => void; bitir: () => void }
const Duzelt = ({ duzelt }: { duzelt: () => void }) => (
  <Button type="button" variant="ghost" className={DUGME} onClick={duzelt}>
    Cümleyi değiştir
  </Button>
)

function RotaOnayi({ t, duzelt, bitir }: Oz) {
  const [i, setI] = useState(0)
  const [s0, setS0] = useState(t.s0)
  const git = () => {
    rotaIstegiKoy({
      a: t.a,
      ayar: { s0, ...(t.sv === null ? {} : { sv: t.sv }) },
      tur: t.plan,
      kosul: t.kosul,
      haric: t.haric,
    })
    bitir()
  }
  return (
    <div className="space-y-4 pb-3">
      <Varis l={t.varislar} i={i} sec={setI} />
      <Aralik ad="Başlangıçta şarjım" deger={s0} degis={setS0} min={1} adim={1} />
      <Anlasilan t={t} />
      <Button asChild size="lg" className={DUGME}>
        <a href={rotaLink(t.varislar[i])} onClick={git}>
          Rotayı planla
        </a>
      </Button>
      <Duzelt duzelt={duzelt} />
    </div>
  )
}

function YolUstuOnayi({ t, duzelt, bitir }: Oz) {
  const id = useId()
  const [i, setI] = useState(0)
  const [km, setKm] = useState(t.menzil === null ? "" : String(t.menzil))
  const goster = (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseInt(km, 10)
    bitir()
    void yolUstuGoster(t.varislar[i], n > 0 ? n : null, t.komut)
  }
  return (
    <form className="space-y-4 pb-3" onSubmit={goster}>
      <Varis l={t.varislar} i={i} sec={setI} />
      <div className="grid gap-1">
        <label htmlFor={id} className="text-[13.5px] font-medium">
          En fazla kaç km ilerideki istasyonlar
        </label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={1500}
          enterKeyHint="go"
          className="h-11 rounded-xl"
          aria-describedby={`${id}-n`}
          value={km}
          onChange={e => setKm(e.target.value)}
        />
        <p id={`${id}-n`} className="text-[13px] text-muted-foreground">
          {t.menzilNotu}
        </p>
      </div>
      <Anlasilan t={t} />
      <Button type="submit" size="lg" className={DUGME}>
        İstasyonları göster
      </Button>
      <Duzelt duzelt={duzelt} />
    </form>
  )
}

export const Onay = (o: Oz) => (o.t.tur === "rota" ? <RotaOnayi {...o} /> : <YolUstuOnayi {...o} />)
