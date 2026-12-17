import "leaflet/dist/leaflet.css"
import "../index.css"
import "./harita.css"
import { sayfaAc } from "@/lib/sayfa"
import { readHash } from "./cekirdek/veri"
import { Harita } from "./Harita"

readHash()
sayfaAc(<Harita />)
