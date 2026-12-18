// Bütün bölümlerin tek giriş noktası: her bölüm adresi (/harita/, /kampanya/ …) aynı uygulamayı açar.
import "../index.css"
import { sayfaAc } from "@/lib/sayfa"
import { Uygulama } from "./Uygulama"
import { yolBasla } from "./yol"

yolBasla()
sayfaAc(<Uygulama />)
