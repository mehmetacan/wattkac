// Kampanyalar bölümü (/kampanya/).
import "../harita/harita.css"
import "./kampanyalar.css"
import { useMotor } from "@/lib/veri"
import { Kampanyalar } from "./Kampanyalar"

export default function KampanyalarBolumu() {
  const { K, kamp, hata } = useMotor()
  return <Kampanyalar K={K} D={hata ? false : kamp} />
}
