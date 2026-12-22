// Hesabım: profil fotoğrafı ekleme, değiştirme ve kaldırma. Fotoğraf bu cihazda küçültülür, hesaba yalnızca küçük hâli gider.
import type { ChangeEvent } from "react"
import { U } from "@/components/simge"
import { hesapGuncelle, hsIstek, useHesap } from "./hesapDeposu"
import type { Mesaj } from "./ortak"
import { ProfilResmi } from "./ProfilResmi"

const BOY = 160

/** Fotoğrafın ortasından kare keser ve küçültür (JPEG, data: adresi). */
async function kucult(dosya: File) {
  const r = await createImageBitmap(dosya)
  const k = Math.min(r.width, r.height)
  const t = document.createElement("canvas")
  t.width = t.height = BOY
  const c = t.getContext("2d")
  if (!c) throw new Error("tuval")
  c.fillStyle = "#fff"
  c.fillRect(0, 0, BOY, BOY)
  c.drawImage(r, (r.width - k) / 2, (r.height - k) / 2, k, k, 0, 0, BOY, BOY)
  return t.toDataURL("image/jpeg", 0.85)
}

export function FotoSec({ mesaj }: { mesaj: Mesaj }) {
  const { ad, eposta, resim } = useHesap()
  const yaz = async (v: string | Promise<string>) => {
    try {
      const yeni = await v
      await hsIstek("/foto", { foto: yeni })
      hesapGuncelle({ resim: yeni })
      mesaj("")
    } catch {
      mesaj("Fotoğraf kaydedilemedi. Yeniden dene ya da başka bir fotoğraf seç.", true)
    }
  }
  const sec = (e: ChangeEvent<HTMLInputElement>) => {
    const d = e.target.files?.[0]
    if (d) void yaz(kucult(d))
    e.target.value = ""
  }
  return (
    <div className="hs-e">
      <input
        type="file"
        id="hs-foto"
        className="sr-only"
        accept="image/jpeg,image/png,image/webp"
        aria-label={resim ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}
        onChange={sec}
      />
      <label className="hs-fs" htmlFor="hs-foto">
        <ProfilResmi />
        <U id="c-kamera" />
      </label>
      <div>
        {ad && <b>{ad}</b>}
        <span id="hs-ep">{eposta || "Hesabın"}</span>
        <label className="linkbtn" htmlFor="hs-foto">
          {resim ? "Değiştir" : "Fotoğraf ekle"}
        </label>
        {resim && (
          <button type="button" className="linkbtn danger" onClick={() => void yaz("")}>
            Kaldır
          </button>
        )}
      </div>
    </div>
  )
}
