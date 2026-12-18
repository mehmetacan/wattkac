// Profilim → Hesabım: Google ile giriş, e-posta izni, çıkış ve hesabı silme.
import { useCallback, useEffect, useRef, useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { U } from "@/components/simge"
import { girisYap } from "./degisim"
import { hesapGuncelle, hsBitir, hsIstek, useHesap, type Hesap } from "./hesapDeposu"
import { Bilgi, type Mesaj } from "./ortak"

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

/** Google Identity Services betiğini bir kez ekler. */
function gisBetigi() {
  const var_ = document.querySelector<HTMLScriptElement>("script[data-gis]")
  if (var_) return var_
  const sc = document.createElement("script")
  sc.src = "https://accounts.google.com/gsi/client"
  sc.async = true
  sc.dataset.gis = "1"
  document.head.appendChild(sc)
  return sc
}

function dugmeCiz(el: HTMLElement, id: string, giris: (kimlik: string) => void) {
  const g = google()
  if (!g || el.childElementCount) return
  g.accounts.id.initialize({
    client_id: id,
    callback: (r: { credential: string }) => giris(r.credential),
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
    const ciz = () => dugmeCiz(el, id, giris)
    if (google()) return ciz()
    const sc = gisBetigi()
    const h = () => setHata(true)
    sc.addEventListener("load", ciz)
    sc.addEventListener("error", h)
    return () => {
      sc.removeEventListener("load", ciz)
      sc.removeEventListener("error", h)
    }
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

function Icerde({ hs, mesaj }: { hs: Hesap; mesaj: Mesaj }) {
  return (
    <div id="hs-ic">
      <p className="hs-e">
        <b id="hs-ep">{hs.eposta || "Google hesabın"}</b>
        <span id="hs-dur">{hs.durum || "Seçimlerin bu hesapla bütün cihazlarında aynı."}</span>
      </p>
      <label className="rp-chk">
        <input type="checkbox" id="hs-izin" checked={hs.izin} onChange={e => izinDegistir(e.target.checked, mesaj)} />{" "}
        Kampanyaları e-posta ile almak istiyorum
      </label>
      <div className="hs-a">
        <button type="button" className="btn" id="hs-cikis" onClick={() => cikis(mesaj)}>
          Çıkış yap
        </button>
        <button type="button" className="linkbtn danger" id="hs-sil" onClick={() => hesabiSil(mesaj)}>
          Hesabımı sil
        </button>
      </div>
    </div>
  )
}

/** Hesap bölümü; giriş sunulamıyorsa ve oturum yoksa gösterilmez. */
export function HesapBolumu({ K, mesaj }: { K: Motor; mesaj: Mesaj }) {
  const hs = useHesap()
  if (!hs.id && !hs.jeton) return null
  return (
    <div className="sec hs" id="p-hesap">
      <div className="ph">
        <span className="pi">
          <U id="c-kisi" />
        </span>
        <h2>Hesabım</h2>
        <Bilgi
          tip="Google hesabınla giriş yaparsan kart, uygulama, ağ ve araç seçimlerin bilgisayarında ve telefonunda aynı olur. Hesapta yalnızca e-posta adresin ve bu seçimler saklanır; şifre tutulmaz."
          label="Hesabım hakkında"
        />
      </div>
      {hs.jeton ? <Icerde hs={hs} mesaj={mesaj} /> : <Disarida hs={hs} K={K} mesaj={mesaj} />}
    </div>
  )
}
