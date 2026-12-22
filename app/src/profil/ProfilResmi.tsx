// Profil resmi (kişinin eklediği, yoksa Google'daki, o da yoksa robot) ve Profilim'e götüren yuvarlak bağlantı (haritada ve diğer sayfaların üst çubuğunda sağ üstte).
import { useState } from "react"
import { useHesap } from "./hesapDeposu"

const BosResim = () => (
  <svg className="hs-r" viewBox="0 0 46 46" aria-hidden="true">
    <circle cx="23" cy="18.5" r="6.2" />
    <path d="M11.2 34.5a12.4 12.4 0 0 1 23.6 0 19 19 0 0 1-23.6 0z" />
  </svg>
)

/** Giriş yapmış ama fotoğrafı olmayan kişinin resmi. */
const Robot = () => (
  <svg className="hs-r rbt" viewBox="0 0 46 46" aria-hidden="true">
    <path d="M22 8h2v6h-2zM8 21h30v6H8zM13 36h20v10H13z" />
    <circle cx="23" cy="8" r="2.6" />
    <rect x="11" y="13" width="24" height="20" rx="6" />
    <path d="M16 20h4v5h-4zM26 20h4v5h-4zM18 28h10v2H18z" fill="#ffc72c" />
  </svg>
)

const Yedek = () => (useHesap().jeton ? <Robot /> : <BosResim />)

/** Resim yüklenemezse 3 sn arayla üç kez daha denenir. n tekken beklenir, çiftken yüklenir. */
function Resim({ foto }: { foto: string }) {
  const [n, setN] = useState(0)
  if (n % 2) return <Yedek />
  const hata = () => {
    setN(n + 1)
    if (n < 6) setTimeout(setN, 3000, n + 2)
  }
  return <img className="hs-r" src={foto} alt="" referrerPolicy="no-referrer" onError={hata} />
}

/** Giriş yapılmadıysa boş profil simgesi gösterilir. */
export function ProfilResmi() {
  const { foto, resim } = useHesap()
  const r = resim || foto
  return r ? <Resim key={r} foto={r} /> : <Yedek />
}

/** Sağ üstteki profil resmi: Profilim sayfasını açar. */
export const ProfilBaglantisi = ({ sinif }: { sinif: string }) => (
  <a className={sinif} href="/profil/" aria-label="Profilim" title="Profilim">
    <ProfilResmi />
  </a>
)
