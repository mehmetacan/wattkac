// Taslağın çalıştırılması: rota planı ya da yol üstü, onay beklemeden açılır. Şarj, menzil ve koşullar açılan ekranda değiştirilebilir.
import { rotaIstegiKoy } from "@/lib/rotaIstegi"
import { git } from "@/uygulama/yol"
import { bosFiltre } from "../cekirdek/depo"
import { ekAd } from "../cekirdek/ek"
import type { Yer } from "../cekirdek/tipler"
import { rotaLink } from "../cekirdek/yer"
import { ekKur } from "./komutSuz"
import type { Taslak } from "./taslak"
import { yolUstuGoster } from "./yolUstu"

export function yolaCik(t: Taslak, y: Yer) {
  const l = t.yapilamayan.join(", ")
  const not = l && `Bunu yapamıyorum, hesaba katılmadı: ${l}.`
  if (t.tur === "yolustu") return void yolUstuGoster(y, t.menzil, t.komut, `${t.menzilNotu} ${not}`.trim())
  // Plan ekranında düğmesi olmayan koşullar (istenmeyen ağ, güç) yazıyla gösterilir
  const ek = ekKur(bosFiltre(), t.komut)
  rotaIstegiKoy({
    a: t.a,
    ayar: { s0: t.s0, ...(t.sv === null ? {} : { sv: t.sv }) },
    tur: t.plan,
    kosul: t.kosul,
    haric: t.haric,
    git: t.komut.git,
    not: [ek && `Duraklar: ${ekAd(ek)}.`, not].filter(Boolean).join(" "),
  })
  // Asistan penceresi kapandıktan sonra
  setTimeout(() => git(rotaLink(y)))
}
