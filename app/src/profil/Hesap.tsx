// Hesap (isteğe bağlı): Profilim → Hesabım bölümü. Giriş düğmeleri Giris.tsx'te.
import { useCallback, useState } from "react"
import type { Motor } from "@/motor/kampanya"
import { FotoSec } from "./FotoSec"
import { GirisYollari } from "./Giris"
import { hesapGuncelle, hsBitir, hsIstek, useHesap, type Hesap } from "./hesapDeposu"
import { Bilgi, type Mesaj } from "./ortak"

function Disarida({ K, mesaj }: { K: Motor; mesaj: Mesaj }) {
  return (
    <>
      <div className="ph">
        <h2>WattKaç hesabın</h2>
        <Bilgi
          tip="Giriş yaparsan telefonunu değiştirsen de kart, uygulama ve araç seçimlerin geri gelir. Zorunlu değil; giriş yapmadan da asistan dışında her şeyi kullanabilirsin. Giriş yaparak Aydınlatma Metni'ni okuduğunu kabul edersin."
          label="Hesap hakkında"
          link="/gizlilik.html"
          linkAd="Aydınlatma Metni"
        />
      </div>
      <GirisYollari K={K} mesaj={mesaj} />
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

function Iceride({ hs, mesaj }: { hs: Hesap; mesaj: Mesaj }) {
  return (
    <>
      <h2>Hesabım</h2>
      <FotoSec mesaj={mesaj} />
      {hs.durum && <p id="hs-dur">{hs.durum}</p>}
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
      {hs.jeton ? <Iceride hs={hs} mesaj={mesaj} /> : <Disarida K={K} mesaj={mesaj} />}
      <p role="status" className={"hs-m" + (ileti.bad ? " bad" : "")}>
        {ileti.t}
      </p>
    </div>
  )
}
