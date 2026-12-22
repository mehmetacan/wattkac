// Google profil resmi ve Profilim'e götüren yuvarlak bağlantı (haritada ve diğer sayfaların üst çubuğunda sağ üstte).
import { useState } from "react"
import { useHesap } from "./hesapDeposu"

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

/** Sağ üstteki profil resmi: Profilim sayfasını açar. */
export const ProfilBaglantisi = ({ sinif }: { sinif: string }) => (
  <a className={sinif} href="/profil/" aria-label="Profilim" title="Profilim">
    <ProfilResmi />
  </a>
)
