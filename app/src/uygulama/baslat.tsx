// Uygulama kabuğunu başlatır; her bölüm adresinin girişi (src/<bölüm>/main.tsx) önce bunu yükler.
import "../index.css"
import { sayfaAc } from "@/lib/sayfa"
import { Uygulama } from "./Uygulama"
import { yolBasla } from "./yol"

yolBasla()
sayfaAc(<Uygulama />)
