// Harita bölümü: stilleri ve bağlantıdaki seçim (#kamp=…, #ist=…) bölüm ilk yüklenirken okunur.
import "leaflet/dist/leaflet.css"
import "./harita.css"
import { readHash } from "./cekirdek/veri"
import { Harita } from "./Harita"

readHash()
export default Harita
