// Asistanın yüzü: pencere boşken karşılama ve örnek cümleler, yanıtın ve sorunun yanında küçük resim.
import { ASISTAN_AD } from "@/lib/asistanAc"
import { FazCanli } from "./FazCanli"
import yuz from "./faz-yuz.webp"

/** Örnekler sunucudaki yerel komutlarla çalışır; yapay zekâ hakkı harcamaz. */
const ORNEK = {
  harita: ["Bana en uygun istasyonu bul", "Yakınımdaki müsait istasyonlar", "Antalya'ya rota planla"],
  plan: ["İlk durağı değiştir", "Varışta %40 kalsın"],
}

export const FazYuz = () => <img className="as-yuz" src={yuz} alt="" width={44} height={44} />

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
        {ORNEK[plan ? "plan" : "harita"].map(m => (
          <button key={m} type="button" disabled={bek} onClick={() => soyle(m)}>
            {m}
          </button>
        ))}
      </div>
    </div>
  )
}
