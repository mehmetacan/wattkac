// Google ile ya da e-postaya gelen kodla giriş (isteğe bağlı): Profilim → Hesabım bölümü.
import { useCallback, useEffect, useRef, useState } from "react"
import type { FormEvent } from "react"
import type { Motor } from "@/motor/kampanya"
import { U } from "@/components/simge"
import { AltPencere } from "@/components/yerli"
import { girisYap, type GirisBilgisi } from "./degisim"
import { hesapGuncelle, hsBitir, hsIstek, useHesap, type Hesap } from "./hesapDeposu"
import { Bilgi, type Mesaj } from "./ortak"
import { ProfilResmi } from "./ProfilResmi"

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

function dugmeCiz(el: HTMLElement, id: string) {
  const g = google()
  if (!g || el.childElementCount) return
  g.accounts.id.initialize({
    client_id: id,
    callback: (r: { credential: string }) => girisAl(r.credential),
  })
  g.accounts.id.renderButton(el, {
    shape: "pill",
    text: "signin_with",
    locale: "tr",
    width: el.clientWidth,
  })
}

function GoogleDugme({ id, giris }: { id: string; giris: (kimlik: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [hata, setHata] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !id) return
    girisAl = giris
    gisBetigi().then(
      () => dugmeCiz(el, id),
      () => setHata(true),
    )
  }, [id, giris])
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

function Disarida({ hs, K, mesaj }: { hs: Hesap; K: Motor; mesaj: Mesaj }) {
  const [acik, setAcik] = useState(false)
  const kapat = useCallback(() => setAcik(false), [])
  const giris: Giris = useCallback(b => girisYap(K, b).then(t => mesaj(t)), [K, mesaj])
  const googleGiris = useCallback(
    (kimlik: string) => void giris({ kimlik }).catch(() => mesaj(OLMADI, true)),
    [giris, mesaj],
  )
  return (
    <>
      <div className="ph">
        <h2>WattKaç hesabın</h2>
        <Bilgi
          tip="Giriş yaparsan telefonunu değiştirsen de kart, uygulama ve araç seçimlerin geri gelir. Zorunlu değil; giriş yapmadan da her şeyi kullanabilirsin. Giriş yaparak Aydınlatma Metni'ni okuduğunu kabul edersin."
          label="Hesap hakkında"
          link="/gizlilik.html"
          linkAd="Aydınlatma Metni"
        />
      </div>
      <div className="hs-d">
        {hs.id && <GoogleDugme id={hs.id} giris={googleGiris} />}
        {hs.posta && (
          <button type="button" className="hs-p" aria-haspopup="dialog" onClick={() => setAcik(true)}>
            <U id="c-posta" />
            E-posta ile kayıt ol
          </button>
        )}
      </div>
      <AltPencere
        acik={acik}
        kapat={kapat}
        baslik="E-posta ile kayıt ol"
        aciklama="Şifre gerekmez, adresine kod göndeririz. Hesabın varsa aynı yolla giriş yaparsın."
        ilkOdak="#hs-in"
      >
        <EpostaFormu giris={giris} />
      </AltPencere>
    </>
  )
}

function izinDegistir(v: boolean, mesaj: Mesaj) {
  hesapGuncelle({ izin: v })
  hsIstek("/izin", { izin: v })
    .then(j => {
      hesapGuncelle({ izin: !!j.izin })
      mesaj(
        v
          ? "Kampanya e-postalarına izin verdin; istediğin zaman kaldırabilirsin."
          : "Kampanya e-postası iznin kaldırıldı.",
      )
    })
    .catch(() => {
      hesapGuncelle({ izin: !v })
      mesaj("Kaydedilemedi. Biraz sonra yeniden dene.", true)
    })
}

function cikis(mesaj: Mesaj) {
  hsIstek("/cikis", {}).catch(() => {})
  hsBitir()
  mesaj("Çıkış yapıldı. Seçimlerin bu cihazda kalır.")
}

function hesabiSil(mesaj: Mesaj) {
  if (!confirm("Hesabın ve hesapta saklanan seçimlerin kalıcı olarak silinsin mi? Bu cihazdaki seçimler kalır.")) return
  hsIstek("/sil", {})
    .then(() => {
      hsBitir()
      mesaj("Hesabın ve hesaptaki bilgilerin silindi.")
    })
    .catch(() => mesaj("Silinemedi. Biraz sonra yeniden dene.", true))
}

function Kimlik({ hs, mesaj }: { hs: Hesap; mesaj: Mesaj }) {
  return (
    <>
      <div className="hs-e">
        <ProfilResmi />
        <p>
          {hs.ad && <b>{hs.ad}</b>}
          <span id="hs-ep">{hs.eposta || "Hesabın"}</span>
        </p>
      </div>
      <button type="button" className="btn" id="hs-cikis" onClick={() => cikis(mesaj)}>
        Çıkış yap
      </button>
    </>
  )
}

function Iceride({ hs, mesaj }: { hs: Hesap; mesaj: Mesaj }) {
  return (
    <>
      <h2>Hesabım</h2>
      <Kimlik hs={hs} mesaj={mesaj} />
      <p id="hs-dur">{hs.durum || "Seçimlerin bu hesapla bütün cihazlarında aynı."}</p>
      <label className="rp-chk">
        <input type="checkbox" id="hs-izin" checked={hs.izin} onChange={e => izinDegistir(e.target.checked, mesaj)} />{" "}
        Kampanyaları e-posta ile almak istiyorum
      </label>
      <button type="button" className="linkbtn danger" id="hs-sil" onClick={() => hesabiSil(mesaj)}>
        Hesabımı sil
      </button>
    </>
  )
}

/** Profilim'in en üstündeki hesap bölümü; giriş sunulamıyorsa ve oturum yoksa gösterilmez. */
export function HesapBolumu({ K }: { K: Motor }) {
  const hs = useHesap()
  const [ileti, setIleti] = useState({ t: "", bad: false })
  const mesaj: Mesaj = useCallback((t, bad = false) => setIleti({ t, bad }), [])
  if (!hs.id && !hs.posta && !hs.jeton) return null
  return (
    <div className="sec hs" id="p-hesap">
      {hs.jeton ? <Iceride hs={hs} mesaj={mesaj} /> : <Disarida hs={hs} K={K} mesaj={mesaj} />}
      <p role="status" className={"hs-m" + (ileti.bad ? " bad" : "")}>
        {ileti.t}
      </p>
    </div>
  )
}
