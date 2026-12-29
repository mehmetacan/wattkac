// İstasyon detayının üst satırı: listeye dön, marka ve istasyon adı, uzaklık, hata bildir.
import { IC } from "@/components/simge"
import { pretty } from "@/lib/metin"
import { useHarita } from "../cekirdek/depo"
import { mesafeKaynagi } from "../cekirdek/hesap"
import type { HIst } from "../cekirdek/tipler"
import { istUzaklik } from "../cekirdek/yolHesap"
import { hataLink } from "./detayMetin"

export function DetayBaslik({ s, geri }: { s: HIst; geri: () => void }) {
  const { uz, kaynak } = useHarita(() => ({
    uz: istUzaklik(s),
    kaynak: mesafeKaynagi(),
  }))
  const alt = s.brand && s.named && s.name !== s.brand ? s.name : ""
  return (
    <>
      <button type="button" className="dhb" aria-label="Listeye dön" title="Listeye dön" onClick={geri}>
        {IC.geri}
      </button>
      <div className="dtx">
        <h2 className="dn">{pretty(s.brand) || s.name}</h2>
        {alt && <div className="alt">{alt}</div>}
      </div>
      <span className="dds" title={kaynak === "merkez" ? "Harita merkezine uzaklık (konum kapalı)" : undefined}>
        {uz}
      </span>
      <a className="dhb fbk" href={hataLink(s)} aria-label="Hata bildir" title="Hata bildir">
        {IC.mesaj}
      </a>
    </>
  )
}
