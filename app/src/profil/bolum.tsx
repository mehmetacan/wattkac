// Profilim bölümü (/profil/).
import "../harita/harita.css"
import "../kampanyalar/kampanyalar.css"
import "./profil.css"
import { useMotor } from "@/lib/veri"
import { Profil } from "./Profil"

export default function ProfilBolumu() {
  const { K, hata } = useMotor()
  return <Profil K={K} hata={hata} />
}
