// Pencere boşken Faz'ın karşılaması ve örnek cümleler.
import { ASISTAN_AD } from "@/lib/asistanAc"
import { mesafe } from "@/lib/konum"
import { M } from "../cekirdek/depo"
import { FazCanli } from "./FazCanli"

/** Örnekler sunucudaki yerel komutlarla çalışır; yapay zekâ hakkı harcamaz. */
const PLAN = ["Hangi durakta yemek yiyebilirim?", "Yolda Domino's nerede var?", "İlk durağı değiştir"]
const YOLDA = ["Yol üstündeki en ucuz istasyon", "Sapma en fazla 500 metre olsun", "Yol üstünü kapat"]
/** Örnek varışlar: kişinin bulunduğu şehre rota önerilmez. */
const HEDEF = [
  { ad: "Antalya'ya", lat: 36.9, lon: 30.7 },
  { ad: "Ankara'ya", lat: 39.93, lon: 32.86 },
]
const UZAK_M = 100_000
function ornekler(plan: boolean) {
  if (plan) return PLAN
  if (M.yol) return YOLDA
  const me = M.me
  const h = HEDEF.find(x => !me || mesafe(me, x) > UZAK_M) ?? HEDEF[0]
  return ["Bana en uygun istasyonu bul", "Yakınımdaki müsait istasyonlar", `${h.ad} rota planla`]
}

type Oz = { plan: boolean; bek: boolean; soyle: (m: string) => void }

/** Cümle gönderilince yanıt gelene dek yerinde kalır: örneklere dokunulmaz, Faz düşünür. */
export function Karsilama({ plan, bek, soyle }: Oz) {
  const soru = plan ? "Planında neyi değiştirelim?" : "Nereye gidiyoruz?"
  return (
    <div className="as-karsila">
      <FazCanli dusun={bek} />
      <p>
        {bek ? (
          "Hemen bakıyorum…"
        ) : (
          <>
            Merhaba, ben {ASISTAN_AD}. <b>{soru}</b>
          </>
        )}
      </p>
      <div className="as-adim">
        {ornekler(plan).map(m => (
          <button key={m} type="button" disabled={bek} onClick={() => soyle(m)}>
            {m}
          </button>
        ))}
      </div>
    </div>
  )
}
