// Asistan yalnızca üyelere açık: misafire pencerede giriş düğmeleri gösterilir, giriş yapınca pencere kullanıma hazırdır.
import { useCallback, useEffect, useState } from "react"
import { ASISTAN_AD } from "@/lib/asistanAc"
import { an } from "@/lib/olay"
import type { PlanHali } from "@/lib/planHali"
import type { Motor } from "@/motor/kampanya"
import { GirisYollari } from "@/profil/Giris"
import { hesap, hesapAyari } from "@/profil/hesapDeposu"
import "../harita.css"
import { motor } from "../cekirdek/depo"
import { motorYukle, profilDegisti } from "../cekirdek/veri"
import { FazCanli } from "./FazCanli"
import { sohbetiSil } from "./sohbet"

const BAGLANTI = "Giriş şu an açılamadı. Bağlantını kontrol edip tekrar dene."

export function GirisGerekli({ plan }: { plan?: PlanHali }) {
  const [K, setK] = useState<Motor | null>(null)
  const [hata, setHata] = useState("")
  useEffect(() => {
    // Çıkış yapan kişinin konuşması sonraki kişiye kalmaz
    sohbetiSil()
    void motorYukle().then(() => setK(motor.K))
    void hesapAyari().then(() => setHata(hesap().id || hesap().posta ? "" : BAGLANTI))
  }, [])
  const girdi = useCallback(() => {
    // Hesaptaki kartlar ve araç haritaya ve açık plana da geçer
    profilDegisti()
    plan?.K.profilEsitle()
    an("profil", "asistan giriş")
  }, [plan])
  return (
    <div className="as-giris">
      <FazCanli dusun={false} />
      <p>
        <b>{ASISTAN_AD}'ı kullanmak için giriş yap.</b>
      </p>
      <p className="hs-k">Harita, rota ve kampanyalar için giriş gerekmez.</p>
      {K && <GirisYollari K={K} mesaj={setHata} girdi={girdi} devam />}
      <p role="alert" className="text-sm font-semibold text-warn empty:hidden">
        {hata}
      </p>
      <p className="hs-k">
        Devam ederek <a href="/gizlilik.html">Aydınlatma Metni</a>'ni okuduğunu kabul edersin.
      </p>
    </div>
  )
}
