// Google ile giriş (isteğe bağlı): Profilim → Hesabım bölümü ve haritadaki profil resminin açtığı küçük pencere.
import { useCallback, useEffect, useRef, useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { AltPencere } from "@/components/yerli"
import { girisYap, hesapEsitle } from "./degisim"
import { hesapAyari, hesapGuncelle, hsBitir, hsIstek, useHesap, type Hesap } from "./hesapDeposu"
import type { Mesaj } from "./ortak"

type GIS = {
  accounts: {
    id: {
      initialize: (o: object) => void
      renderButton: (el: HTMLElement, o: object) => void
      disableAutoSelect: () => void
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

/** Google tek bir geri çağırma tutar; harita ve profil düğmelerinden ekranda olan kullanılır. */
let girisAl: (kimlik: string) => void = () => {}

function dugmeCiz(el: HTMLElement, id: string) {
  const g = google()
  if (!g || el.childElementCount) return
  g.accounts.id.initialize({
    client_id: id,
    callback: (r: { credential: string }) => girisAl(r.credential),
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
      {hata ? "Google girişi yüklenemedi; bağlantını kontrol edip sayfayı yenile." : null}
    </div>
  )
}

function Disarida({ hs, K, mesaj }: { hs: Hesap; K: Motor; mesaj: Mesaj }) {
  const giris = useCallback(
    (kimlik: string) =>
      void girisYap(K, kimlik).then(
        t => mesaj(t),
        () => mesaj("Giriş yapılamadı. Biraz sonra yeniden dene.", true),
      ),
    [K, mesaj],
  )
  return (
    <div id="hs-dis">
      <GoogleDugme id={hs.id} giris={giris} />
      <p className="hs-k">
        Giriş yaparak <a href="/gizlilik.html">Aydınlatma Metni</a>'ni okuduğunu kabul edersin.
      </p>
    </div>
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
  try {
    google()?.accounts.id.disableAutoSelect()
  } catch {
    /* Google betiği yüklenmediyse yapılacak bir şey yok. */
  }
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

const BosResim = () => (
  <svg className="hs-r" viewBox="0 0 46 46" aria-hidden="true">
    <circle cx="23" cy="18.5" r="6.2" />
    <path d="M11.2 34.5a12.4 12.4 0 0 1 23.6 0 19 19 0 0 1-23.6 0z" />
  </svg>
)

/** Resim yüklenemezse 3 sn arayla üç kez daha denenir. n tekken beklenir, çiftken yüklenir. */
function Resim({ foto }: { foto: string }) {
  const [n, setN] = useState(0)
  if (n % 2) return <BosResim />
  const hata = () => {
    setN(n + 1)
    if (n < 6) setTimeout(setN, 3000, n + 2)
  }
  return <img className="hs-r" src={foto} alt="" referrerPolicy="no-referrer" onError={hata} />
}

/** Google profil resmi; giriş yapılmadıysa ya da resim yüklenemezse boş profil simgesi. */
export function ProfilResmi() {
  const { foto } = useHesap()
  return foto ? <Resim key={foto} foto={foto} /> : <BosResim />
}

function Kimlik({ hs, mesaj }: { hs: Hesap; mesaj: Mesaj }) {
  return (
    <>
      <div className="hs-e">
        <ProfilResmi />
        <p>
          {hs.ad && <b>{hs.ad}</b>}
          <span id="hs-ep">{hs.eposta || "Google hesabın"}</span>
        </p>
      </div>
      <button type="button" className="btn" id="hs-cikis" onClick={() => cikis(mesaj)}>
        Çıkış yap
      </button>
    </>
  )
}

const NEDEN = "Google ile giriş yap; telefonunu değiştirsen de kart, uygulama ve araç seçimlerin geri gelsin."

/** Profilim'in altındaki hesap bölümü; giriş sunulamıyorsa ve oturum yoksa gösterilmez. */
export function HesapBolumu({ K, mesaj }: { K: Motor; mesaj: Mesaj }) {
  const hs = useHesap()
  if (!hs.id && !hs.jeton) return null
  return (
    <div className="sec hs" id="p-hesap">
      <h2>{hs.jeton ? "Hesabım" : "Verilerin kaybolmasın"}</h2>
      {hs.jeton ? (
        <>
          <Kimlik hs={hs} mesaj={mesaj} />
          <p id="hs-dur">{hs.durum || "Seçimlerin bu hesapla bütün cihazlarında aynı."}</p>
          <label className="rp-chk">
            <input
              type="checkbox"
              id="hs-izin"
              checked={hs.izin}
              onChange={e => izinDegistir(e.target.checked, mesaj)}
            />{" "}
            Kampanyaları e-posta ile almak istiyorum
          </label>
          <button type="button" className="linkbtn danger" id="hs-sil" onClick={() => hesabiSil(mesaj)}>
            Hesabımı sil
          </button>
        </>
      ) : (
        <>
          <p>{NEDEN}</p>
          <Disarida hs={hs} K={K} mesaj={mesaj} />
        </>
      )}
    </div>
  )
}

type PencereOz = { K: Motor; acik: boolean; kapat: () => void; degisti: () => void }

/** Haritada profil resmine dokununca açılan pencere: giriş ya da ad, e-posta ve çıkış. */
export function HesapPenceresi({ K, acik, kapat, degisti }: PencereOz) {
  const hs = useHesap()
  const [ileti, setIleti] = useState("")
  // Banka listesi gelmeden hesaptaki seçimler tanınmaz ve silinirdi
  const hazir = acik && K.bankalar.length > 0
  useEffect(() => {
    if (!hazir) return
    void hesapAyari()
    void hesapEsitle(K).then(degisti)
  }, [hazir, K, degisti])
  const mesaj = useCallback(
    (t: string) => {
      setIleti(t)
      degisti()
    },
    [degisti],
  )
  return (
    <AltPencere acik={acik} kapat={kapat} baslik="Hesabım" aciklama={hs.jeton ? "" : NEDEN}>
      <div className="hs">
        {hazir && (hs.jeton ? <Kimlik hs={hs} mesaj={mesaj} /> : <Disarida hs={hs} K={K} mesaj={mesaj} />)}
        <p role="status">{ileti}</p>
      </div>
    </AltPencere>
  )
}
