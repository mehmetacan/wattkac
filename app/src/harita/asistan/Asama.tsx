// Cümle gönderildikten sonra ne yapıldığı ve vazgeçme düğmesi.
import { U } from "@/components/simge"
import { M, useHarita } from "../cekirdek/depo"

/** Komut çalışırken: yolun kendi iletisi (konum, yol) ya da sapma hesabı. */
function isYazisi() {
  if (M.yol?.bek) return "Yol üstündeki istasyonlar aranıyor…"
  return (!M.yerMsg?.bad && M.yerMsg?.t) || "Komutunu anladım, hazırlıyorum…"
}

export function Asama({ ne, vazgec }: { ne: "anla" | "yap"; vazgec: () => void }) {
  const is = useHarita(isYazisi)
  return (
    <div className="as-asama">
      <U id="c-bekle" className="animate-spin" />
      <p role="status">{ne === "anla" ? "Cümleni anlamaya çalışıyorum…" : is}</p>
      <button type="button" onClick={vazgec}>
        Vazgeç
      </button>
    </div>
  )
}
