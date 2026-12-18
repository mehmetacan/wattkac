// Profilim'in alt bölümleri: bildirimler, gizlilik, başka cihaza taşıma, ana ekrana ekleme ve sıfırlama.
import { useRef, useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { PUSH_OK, pushAcik, pushDegistir } from "@/lib/bildirim"
import { eklenebilir, IOS, kur, kuruluAcik, useKurulumIstegi } from "@/lib/kurulum"
import { bosProfil, profilAta, profilCoz, profilKodu } from "./kayit"
import { Bilgi, type Mesaj } from "./ortak"

function bildirimBilgisi(acik: boolean) {
  if (!PUSH_OK)
    return IOS && !kuruluAcik()
      ? "Bildirim almak için önce WattKaç'ı ana ekrana ekle, sonra uygulamadan bu ekranı aç."
      : "Bu tarayıcı bildirimleri desteklemiyor."
  return acik
    ? "Sana uyan yeni kampanyada haber veririz; günde en fazla bir bildirim."
    : "Sana uyan yeni kampanya çıkınca bildirim gelsin. Günde en fazla bir bildirim."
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
        <span id="p-bil-t">{ileti || (acik ? "Bildirimler açık" : "Kampanya bildirimleri")}</span>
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
        tip="Giriş yapmazsan seçimlerin yalnızca bu cihazda saklanır. Google ile giriş yaparsan e-posta adresin ve seçimlerin hesabında saklanır; bildirimleri açarsan sana uygun kampanyayı seçebilmek için seçimlerin sunucuya da kaydedilir."
        label="Gizlilik hakkında"
        link="/gizlilik.html"
        linkAd="Aydınlatma Metni"
      />
    </p>
  )
}

type Oz = { K: Motor; degisti: () => void; mesaj: Mesaj }

function KodKopyala({ kod, mesaj }: { kod: string; mesaj: Mesaj }) {
  const ref = useRef<HTMLInputElement>(null)
  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(kod)
      mesaj("Kod kopyalandı.")
    } catch {
      ref.current?.select()
      mesaj("Kodu seçtim; elle kopyalayabilirsin.")
    }
  }
  return (
    <div className="row">
      <input className="field" id="p-code" readOnly aria-label="Profil kodu" value={kod} ref={ref} />
      <button type="button" className="btn" id="p-copy" disabled={!kod} onClick={kopyala}>
        Kopyala
      </button>
    </div>
  )
}

function KodUygula({ K, degisti, mesaj }: Oz) {
  const [kod, setKod] = useState("")
  const uygula = () => {
    const p = profilCoz(K, kod)
    if (!p) return mesaj("Bu kod geçerli görünmüyor.", true)
    profilAta(K, p)
    setKod("")
    degisti()
    mesaj("Seçimlerin yüklendi.")
  }
  return (
    <div className="row">
      <input
        className="field"
        id="p-in"
        placeholder="Diğer cihazdaki kodu yapıştır"
        aria-label="Profil kodunu yapıştır"
        autoComplete="off"
        value={kod}
        onChange={e => setKod(e.target.value)}
      />
      <button type="button" className="btn" id="p-apply" onClick={uygula}>
        Uygula
      </button>
    </div>
  )
}

/** Profil kodu: bu cihazdaki seçimleri başka cihaza taşır. */
export function Tasima(oz: Oz) {
  return (
    <details className="sec fold">
      <summary>Başka cihaza taşı</summary>
      <KodKopyala kod={oz.K.profileEmpty() ? "" : profilKodu(oz.K.profil)} mesaj={oz.mesaj} />
      <KodUygula {...oz} />
    </details>
  )
}

/** Ana ekrana ekleme; kurulu uygulamada gösterilmez. */
export function AnaEkran() {
  useKurulumIstegi()
  const [iosYardim, setIosYardim] = useState(false)
  if (kuruluAcik()) return null
  const ok = eklenebilir()
  const ekle = async () => {
    if (!(await kur()) && IOS) setIosYardim(true)
  }
  return (
    <>
      <div className="sec rowsec" id="p-app">
        <p id="p-app-p">
          <span>Uygulama gibi kullan</span>
          <Bilgi
            tip={
              ok
                ? "WattKaç'ı ana ekranına ekle, uygulama gibi aç."
                : "Tarayıcının menüsünden «Ana ekrana ekle» ya da «Uygulamayı yükle» seçeneğiyle WattKaç'ı uygulama gibi kullanabilirsin."
            }
            label="Ana ekrana ekleme hakkında"
          />
        </p>
        {ok && (
          <button type="button" className="btn primary" id="p-install" onClick={ekle}>
            Ana ekrana ekle
          </button>
        )}
      </div>
      {iosYardim && (
        <p className="note" role="status">
          <b>Ana ekrana ekle</b> Safari'de alttaki Paylaş düğmesine, sonra «Ana Ekrana Ekle»ye dokun.
        </p>
      )}
    </>
  )
}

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
