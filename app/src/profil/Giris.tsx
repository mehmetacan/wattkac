// Google ile ya da e-postaya gelen kodla giriş düğmeleri: Profilim'deki hesap bölümü ve uygulamanın karşılama ekranı kullanır.
import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { FormEvent } from "react"
import type { Motor } from "@/motor/kampanya"
import { U } from "@/components/simge"
import { AltPencere } from "@/components/yerli"
import { girisYap, type GirisBilgisi } from "./degisim"
import { hsIstek, useHesap } from "./hesapDeposu"
import type { Mesaj } from "./ortak"

type GIS = {
  accounts: {
    id: {
      initialize: (o: object) => void
      renderButton: (el: HTMLElement, o: object) => void
    }
  }
}
const google = () => (window as Window & { google?: GIS }).google

let betikP: Promise<void> | undefined
/** Google Identity Services betiğini bir kez yükler; yüklenemezse sonraki açılışta yeniden dener. */
const gisBetigi = () =>
  (betikP ??= new Promise((tamam, hata) => {
    const sc = document.createElement("script")
    sc.src = "https://accounts.google.com/gsi/client"
    sc.addEventListener("load", () => tamam())
    sc.addEventListener("error", () => {
      betikP = undefined
      hata()
    })
    document.head.append(sc)
  }))

/** Google ilk verilen geri çağırmayı tutar; düğmenin son işlevi buradan çağrılır. */
let girisAl: (kimlik: string) => void = () => {}

function dugmeCiz(el: HTMLElement, id: string, text: string) {
  const g = google()
  if (!g || el.childElementCount) return
  g.accounts.id.initialize({
    client_id: id,
    callback: (r: { credential: string }) => girisAl(r.credential),
  })
  g.accounts.id.renderButton(el, {
    shape: "pill",
    text,
    locale: "tr",
    width: el.clientWidth,
  })
}

type GoogleOz = { id: string; yazi: string; giris: (kimlik: string) => void }

function GoogleDugme({ id, yazi, giris }: GoogleOz) {
  const ref = useRef<HTMLDivElement>(null)
  const [hata, setHata] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !id) return
    girisAl = giris
    gisBetigi().then(
      () => dugmeCiz(el, id, yazi),
      () => setHata(true),
    )
  }, [id, yazi, giris])
  return (
    <div className="hs-g" id="hs-g" ref={ref}>
      {hata ? "Google girişi yüklenemedi; sayfayı yenile." : null}
    </div>
  )
}

const OLMADI = "Giriş yapılamadı. Biraz sonra yeniden dene."
const HATA: Record<string, string> = {
  kimlik: "Kod yanlış ya da süresi dolmuş.",
  sınır: "Çok fazla kod istendi. Bir saat sonra yeniden dene.",
  günlük: "Bugünkü giriş e-postası hakkımız doldu. Şimdi Google ile girebilir ya da yarın yeniden deneyebilirsin.",
  gönderilemedi: "Kod gönderilemedi. Google ile girebilir ya da biraz sonra yeniden deneyebilirsin.",
}

const ADRES = { type: "email", autoComplete: "username", maxLength: 200 }
const KOD = {
  inputMode: "numeric",
  autoComplete: "one-time-code",
  pattern: "\\d{6}",
  maxLength: 6,
  autoFocus: true,
} as const

type Giris = (b: GirisBilgisi) => Promise<void>

/** E-posta adresi yazılır, gelen 6 haneli kodla kayıt olunur ya da giriş yapılır. */
function EpostaFormu({ giris }: { giris: Giris }) {
  const [eposta, setEposta] = useState("")
  const [bekle, setBekle] = useState(false)
  const [hata, setHata] = useState("")
  const gonder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const v = String(new FormData(e.currentTarget).get("deger"))
    setBekle(true)
    setHata("")
    try {
      if (eposta) return await giris({ eposta, kod: v })
      await hsIstek("/kod", { eposta: v })
      setEposta(v)
    } catch (h) {
      setHata(HATA[(h as Error).message] || OLMADI)
    } finally {
      setBekle(false)
    }
  }
  return (
    <form className="hs-f" onSubmit={e => void gonder(e)}>
      <label htmlFor="hs-in">{eposta ? `${eposta} adresine gelen 6 haneli kod` : "E-posta adresin"}</label>
      <input key={eposta} id="hs-in" className="field" name="deger" required {...(eposta ? KOD : ADRES)} />
      <p role="alert">{hata}</p>
      <button type="submit" className="btn primary" disabled={bekle}>
        {eposta ? "Onayla" : "Kod gönder"}
      </button>
      {eposta && (
        <button type="button" className="linkbtn" onClick={() => setEposta("")}>
          Adresi değiştir ya da yeni kod iste
        </button>
      )}
      <p className="hs-k">
        Devam ederek <a href="/gizlilik.html">Aydınlatma Metni</a>'ni okuduğunu kabul edersin.
      </p>
    </form>
  )
}

type YolOz = {
  K: Motor
  mesaj: Mesaj
  /** Giriş tamamlanınca. */
  girdi?: () => void
  /** Karşılama ekranında düğmeler "… devam et" diye yazar. */
  devam?: boolean
}

/** Sunucuda açık olan giriş yolları. */
export function GirisYollari({ K, mesaj, girdi, devam }: YolOz) {
  const hs = useHesap()
  const [acik, setAcik] = useState(false)
  const kapat = useCallback(() => setAcik(false), [])
  const giris: Giris = useCallback(
    async b => {
      await girisYap(K, b)
      mesaj("")
      girdi?.()
    },
    [K, mesaj, girdi],
  )
  const googleGiris = useCallback(
    (kimlik: string) => void giris({ kimlik }).catch(() => mesaj(OLMADI, true)),
    [giris, mesaj],
  )
  const posta = devam ? "E-posta ile devam et" : "E-posta ile kayıt ol"
  return (
    <>
      <div className="hs-d">
        {hs.id && <GoogleDugme id={hs.id} yazi={devam ? "continue_with" : "signin_with"} giris={googleGiris} />}
        {hs.posta && (
          <button type="button" className="hs-p" aria-haspopup="dialog" onClick={() => setAcik(true)}>
            <U id="c-posta" />
            {posta}
          </button>
        )}
      </div>
      {/* Açıldığı pencerenin dışında durur: orada kaydırmak alttaki pencereyi çekmez */}
      {createPortal(
        <AltPencere
          acik={acik}
          kapat={kapat}
          baslik={posta}
          aciklama="Şifre gerekmez, adresine kod göndeririz. Hesabın varsa aynı yolla giriş yaparsın."
          ilkOdak="#hs-in"
        >
          <EpostaFormu giris={giris} />
        </AltPencere>,
        document.body,
      )}
    </>
  )
}
