// Taslağın çalıştırılması: rota planı ya da yol üstü, onay beklemeden açılır. Şarj, menzil ve koşullar açılan ekranda değiştirilebilir.
import { rotaIstegiKoy } from "@/lib/rotaIstegi"
import { git } from "@/uygulama/yol"
import { bosFiltre } from "../cekirdek/depo"
import { ekAd } from "../cekirdek/ek"
import type { Yer } from "../cekirdek/tipler"
import { rotaLink } from "../cekirdek/yer"
import { SINIF_AD, ekKur, rotaSinifi } from "./komutSuz"
import type { Taslak } from "./taslak"
import { yolUstuGoster } from "./yolUstu"

export function yolaCik(t: Taslak, y: Yer) {
  const l = t.yapilamayan.join(", ")
  const not = l && `Bunu yapamıyorum, hesaba katılmadı: ${l}.`
  if (t.tur === "yolustu") return void yolUstuGoster(t, y, `${t.menzilNotu} ${not}`.trim())
  // Plan ekranında düğmesi olmayan koşullar (istenmeyen ağ, güç) yazıyla gösterilir
  const ek = ekKur(bosFiltre(), t.komut)
  const durak = [SINIF_AD[rotaSinifi(t.komut) ?? ""], ek && ekAd(ek)].filter(Boolean).join(" · ")
  const { guc: kw } = t.ayar
  const guc = kw !== undefined && `En düşük istasyon gücü bu plan için ${kw ? `${kw} kW` : "sınırsız"}.`
  rotaIstegiKoy({
    a: t.a,
    ara: t.ara,
    ayar: t.ayar,
    tur: t.plan,
    kosul: t.kosul,
    haric: t.haric,
    git: t.komut.git,
    not: [durak && `Duraklar: ${durak}.`, guc, not].filter(Boolean).join(" "),
  })
  // Asistan penceresi kapandıktan sonra
  setTimeout(() => git(rotaLink(y)))
}
