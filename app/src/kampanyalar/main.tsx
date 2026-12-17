import "../index.css"
import "../harita/harita.css"
import "./kampanyalar.css"
import { sayfaAc } from "@/lib/sayfa"
import { useMotor } from "@/lib/veri"
import { Kampanyalar } from "./Kampanyalar"

function Sayfa() {
  const { K, kamp, hata } = useMotor()
  return <Kampanyalar K={K} D={hata ? false : kamp} />
}
sayfaAc(<Sayfa />)
