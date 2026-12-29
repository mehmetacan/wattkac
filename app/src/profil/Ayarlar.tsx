// Profilim'in alt bölümleri: bildirimler, gizlilik ve sıfırlama.
import { useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { PUSH_OK, pushAcik, pushDegistir } from "@/lib/bildirim"
import { IOS, UYGULAMA, kuruluAcik } from "@/lib/kurulum"
import { bosProfil, profilAta } from "./kayit"
import { Bilgi, type Mesaj } from "./ortak"

function bildirimBilgisi(acik: boolean) {
  if (!PUSH_OK && UYGULAMA) return "Uygulamanın bu sürümünde bildirim yok."
  if (!PUSH_OK)
    return IOS && !kuruluAcik()
      ? "Bildirim almak için Safari'de Paylaş → «Ana Ekrana Ekle» ile WattKaç'ı ekle, sonra oradan bu ekranı aç."
      : "Bu tarayıcı bildirimleri desteklemiyor."
  return acik
    ? "Sana uyan yeni kampanyada haber veririz; günde en fazla bir bildirim."
    : "Sana uyan yeni kampanya çıkınca bildirim gelsin. Günde en fazla bir bildirim."
}

/** Uygulamada bildirimler ilk açılışta, seçim yapılmadan açılabilir; seçim yoksa bildirilecek kampanya da yoktur. */
function baslik(acik: boolean, K: Motor) {
  if (!acik) return "Kampanya bildirimleri"
  return K.profileEmpty() && !K.profil.arac
    ? "Bildirimler açık. Gelmesi için yukarıdan kartını ya da aracını seç."
    : "Bildirimler açık"
}

export function Bildirimler({ K }: { K: Motor }) {
  const [ileti, setIleti] = useState("")
  const [mesgul, setMesgul] = useState(false)
  const acik = pushAcik()
  const degistir = async () => {
    setMesgul(true)
    setIleti(await pushDegistir(K))
    setMesgul(false)
  }
  return (
    <div className={"sec rowsec" + (acik ? " on" : "")} id="p-bil">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style={{ flex: "none" }}>
        <use href="#c-zil" />
      </svg>
      <p id="p-bil-p">
        <span id="p-bil-t">{ileti || baslik(acik, K)}</span>
        <Bilgi tip={bildirimBilgisi(acik)} label="Bildirimler hakkında" />
      </p>
      {PUSH_OK && (
        <button
          type="button"
          className={acik ? "btn" : "btn primary"}
          id="p-bil-b"
          disabled={mesgul}
          onClick={degistir}
        >
          {acik ? "Kapat" : "Aç"}
        </button>
      )}
    </div>
  )
}

export function Gizlilik() {
  return (
    <p className="privacy">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style={{ flex: "none" }}>
        <use href="#c-kilit" />
      </svg>
      <span>Gizlilik</span>
      <Bilgi
        tip="Giriş yapmazsan seçimlerin yalnızca bu cihazda saklanır. Giriş yaparsan e-posta adresin ve seçimlerin hesabında saklanır; bildirimleri açarsan sana uygun kampanyayı seçebilmek için seçimlerin sunucuya da kaydedilir."
        label="Gizlilik hakkında"
        link="/gizlilik.html"
        linkAd="Aydınlatma Metni"
      />
    </p>
  )
}

type Oz = { K: Motor; degisti: () => void; mesaj: Mesaj }

export function Sifirla({ K, degisti, mesaj }: Oz) {
  const sifirla = () => {
    if (!confirm("Seçtiğin kartlar, uygulamalar ve araçlar silinsin mi?")) return
    profilAta(K, bosProfil())
    degisti()
    mesaj("Seçimlerin silindi.")
  }
  return (
    <div className="row plinks">
      <a className="linkbtn" href="/geri/">
        Geri bildirim gönder
      </a>
      <button type="button" className="linkbtn danger" id="p-reset" onClick={sifirla}>
        Seçimlerimi sıfırla
      </button>
    </div>
  )
}
