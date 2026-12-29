// Geri bildirim sayfası (/geri/): konu, mesaj, isteğe bağlı e-posta; haritadan gelinirse istasyon bilgisi.
import { useRef, useState } from "react"
import type { FormEvent, RefObject } from "react"
import { IC } from "@/components/simge"
import { TipDugme } from "@/components/ipucu"
import { rehberIkonu, SayfaKabugu, type RehberSatiri } from "@/components/SayfaKabugu"
import { an } from "@/lib/olay"
import { adrestenOku, BOS_ISTASYON, gonder, izinSorulur, type Form as FormVerisi } from "./gonder"

const TURLER: [string, string][] = [
  ["fiyat", "Yanlış fiyat"],
  ["istasyon", "İstasyon / konum"],
  ["kampanya", "Kampanya"],
  ["hata", "Site hatası"],
  ["oneri", "Öneri"],
]

const REHBER: RehberSatiri[] = [
  {
    i: rehberIkonu("c-mesaj"),
    b: "Geri bildirim",
    t: "Yanlış fiyat, eksik istasyon, kampanya hatası ya da önerini yaz. Çözülünce siteyi bu cihazda açtığında sana haber veririz.",
  },
  {
    i: rehberIkonu("c-kilit"),
    b: "Gizlilik",
    t: "Ad, plaka, kart numarası gibi kişisel bilgi yazma. E-posta isteğe bağlıdır, yalnızca yanıt vermek için kullanılır; bu cihazda rastgele bir takip kodu tutulur.",
  },
]

type Ileti = { t: string; cls: "" | "ok" | "err" }

function Konu({ tur, sec }: { tur: string; sec: (t: string) => void }) {
  return (
    <div className="chips" id="fb-tur" role="group" aria-label="Konu">
      {TURLER.map(([k, ad]) => (
        <button key={k} type="button" className="chip" aria-pressed={tur === k} onClick={() => sec(tur === k ? "" : k)}>
          {ad}
        </button>
      ))}
    </div>
  )
}

function MesajBasligi() {
  return (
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
  )
}

/** Botların doldurduğu gizli alan. */
function Tuzak({ deger, degis }: { deger: string; degis: (v: string) => void }) {
  return (
    <div className="hp" aria-hidden="true">
      <input
        type="text"
        id="fb-w"
        tabIndex={-1}
        autoComplete="off"
        value={deger}
        onChange={e => degis(e.target.value)}
      />
    </div>
  )
}

function Eposta({ deger, degis }: { deger: string; degis: (v: string) => void }) {
  return (
    <>
      <label htmlFor="fb-c">
        E-posta <small style={{ color: "var(--mut)", fontWeight: 500 }}>(isteğe bağlı, yanıt istersen)</small>
      </label>
      <input
        type="email"
        id="fb-c"
        maxLength={120}
        autoComplete="email"
        inputMode="email"
        value={deger}
        onChange={e => degis(e.target.value)}
      />
    </>
  )
}

function Gonder({ mesgul, ileti }: { mesgul: boolean; ileti: Ileti }) {
  return (
    <>
      <div className="row">
        <button className="btn primary" id="fb-go" type="submit" disabled={mesgul}>
          Gönder
        </button>
      </div>
      <div className={"fbmsg" + (ileti.cls ? " " + ileti.cls : "")} id="fb-msg" role="status" aria-live="polite">
        {ileti.t}
      </div>
    </>
  )
}

/** Gönderim durumu: doğrulama, gönderme, sonuç iletisi. Başarılıysa temizle çağrılır. */
function useGonderim(veri: () => FormVerisi, temizle: () => void, mRef: RefObject<HTMLTextAreaElement | null>) {
  const [ileti, setIleti] = useState<Ileti>({ t: "", cls: "" })
  const [mesgul, setMesgul] = useState(false)
  async function gonderildi(e: FormEvent) {
    e.preventDefault()
    const f = veri()
    if (f.mesaj.length < 5) {
      setIleti({ t: "Lütfen birkaç kelimeyle anlat.", cls: "err" })
      mRef.current?.focus()
      return
    }
    setMesgul(true)
    setIleti({ t: "Gönderiliyor…", cls: "" })
    try {
      const bildirim = await gonder(f)
      const sonra = bildirim ? "Çözülünce bildirim göndereceğiz." : "Çözülünce burada haber vereceğiz."
      setIleti({ t: "Teşekkürler, aldık! " + sonra, cls: "ok" })
      an("geri_bildirim", f.tur || "diger")
      temizle()
    } catch {
      setIleti({ t: "Gönderilemedi. Biraz sonra tekrar dene.", cls: "err" })
    }
    setMesgul(false)
  }
  return { ileti, mesgul, gonderildi }
}

function Form() {
  const [ist, setIst] = useState(adrestenOku)
  const [tur, setTur] = useState(() => (ist.sid ? "istasyon" : ""))
  const [m, setM] = useState("")
  const [c, setC] = useState("")
  const [w, setW] = useState("")
  const [bil, setBil] = useState(false)
  const [sor] = useState(izinSorulur)
  const [t0] = useState(() => Date.now())
  const mRef = useRef<HTMLTextAreaElement>(null)
  const temizle = () => {
    setM("")
    setBil(false)
    setTur("")
    setIst(BOS_ISTASYON)
    if (location.hash) history.replaceState(null, "", location.pathname + location.search)
  }
  const veri = () => ({ tur, mesaj: m.trim(), iletisim: c, ist, web: w, t0, bildirimIste: sor && bil })
  const { ileti, mesgul, gonderildi } = useGonderim(veri, temizle, mRef)
  return (
    <form className="sec fb" id="fb" noValidate onSubmit={gonderildi}>
      <Konu tur={tur} sec={setTur} />
      {ist.ctx ? (
        <div className="ctx" id="fb-ctx">
          İstasyon: {ist.ctx}
        </div>
      ) : null}
      <MesajBasligi />
      <textarea
        id="fb-m"
        ref={mRef}
        maxLength={2000}
        required
        placeholder="Ne gördün, ne olmalıydı?"
        value={m}
        onChange={e => setM(e.target.value)}
      />
      <Eposta deger={c} degis={setC} />
      {sor ? (
        <label className="chk" id="fb-pl">
          <input type="checkbox" id="fb-p" checked={bil} onChange={e => setBil(e.target.checked)} /> Çözülünce bildirim
          gönder
        </label>
      ) : null}
      <Tuzak deger={w} degis={setW} />
      <Gonder mesgul={mesgul} ileti={ileti} />
    </form>
  )
}

export function Geri() {
  return (
    <SayfaKabugu ad="Geri bildirim" sinif="profil-sayfa" rehber={REHBER} geri={false}>
      <div className="hero">
        <h1>Geri bildirim</h1>
      </div>
      <Form />
    </SayfaKabugu>
  )
}
