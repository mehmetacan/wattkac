import "../index.css"
import "../harita/harita.css"
import "../kampanyalar/kampanyalar.css"
import "./profil.css"
import { sayfaAc } from "@/lib/sayfa"
import { useMotor } from "@/lib/veri"
import { Profil } from "./Profil"

function Sayfa() {
  const { K, hata } = useMotor()
  return <Profil K={K} hata={hata} />
}
sayfaAc(<Sayfa />)
