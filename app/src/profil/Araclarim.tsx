// Profilim → Araçlarım ve Bölgem: kayıtlı araçlar (ilki varsayılan), il seçimi ve profile uyan kampanya sayısı.
import type { Motor, ProfilArac } from "@/motor/kampanya"
import { AracResmi } from "@/components/AracResmi"
import { U } from "@/components/simge"
import { odaklaVe } from "@/components/SayfaKabugu"
import { kisaOndalik } from "@/lib/bicim"
import { ARAC_EN_COK, aracAd } from "./arac"
import { ILLER } from "./iller"
import { aracSil, aracVarsayilan, ilSec } from "./kayit"
import { Bilgi } from "./ortak"

type Oz = { K: Motor; degisti: () => void; duzenle: (i: number) => void }

const aracOzeti = (a: ProfilArac) =>
  (a.ad ? `${a.marka} ${a.model} · ` : "") +
  (a.surum ? a.surum + " · " : "") +
  `${kisaOndalik(a.kwh)} kWh · ${kisaOndalik((a.wh || 0) / 10)} kWh/100 km` +
  (a.dc ? ` · DC ${Math.round(a.dc)} kW` : "")

function AracSatiri({ a, i, cok, K, degisti, duzenle }: Oz & { a: ProfilArac; i: number; cok: boolean }) {
  const vs = i === 0 && cok
  const sil = () => {
    if (!confirm(`${aracAd(a)} silinsin mi?`)) return
    aracSil(K.profil, i)
    degisti()
  }
  return (
    <div className={"arc" + (vs ? " vs" : "")}>
      <div className="ag">
        <AracResmi arac={a} className="arac-img" />
      </div>
      <div className="ai">
        <div className="an">
          {aracAd(a)}
          {vs && <span className="tag">VARSAYILAN</span>}
        </div>
        <div className="ad">{aracOzeti(a)}</div>
      </div>
      <div className="ab">
        {i > 0 && (
          <button
            type="button"
            className="wk-dg"
            onClick={() => {
              aracVarsayilan(K.profil, i)
              degisti()
            }}
          >
            Varsayılan
          </button>
        )}
        <button type="button" className="wk-dg" aria-haspopup="dialog" onClick={odaklaVe(() => duzenle(i))}>
          Düzenle
        </button>
        <button type="button" className="wk-dg" aria-label={`${aracAd(a)} aracını sil`} onClick={sil}>
          Sil
        </button>
      </div>
    </div>
  )
}

function AracListesi(oz: Oz) {
  const l = oz.K.profil.araclar
  return (
    <div id="p-araclar">
      {l.length > 0 && (
        <div className="arl">
          {l.map((a, i) => (
            <AracSatiri key={a.id + "|" + (a.ad || "")} a={a} i={i} cok={l.length > 1} {...oz} />
          ))}
        </div>
      )}
      {l.length < ARAC_EN_COK && (
        <button type="button" className="chip setup" aria-haspopup="dialog" onClick={odaklaVe(() => oz.duzenle(-1))}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Araç ekle
        </button>
      )}
    </div>
  )
}

function Bolgem({ K, degisti }: Pick<Oz, "K" | "degisti">) {
  return (
    <div className="ph pil">
      <span className="pi">
        <U id="c-pin" />
      </span>
      <h2>
        <label htmlFor="p-il">Bölgem</label>
      </h2>
      <Bilgi tip="Yalnızca belli illerde geçerli kampanyalar için." label="Bölgem hakkında" />
      <select
        id="p-il"
        value={K.profil.il}
        onChange={e => {
          ilSec(K.profil, e.target.value)
          degisti()
        }}
      >
        <option value="">Seç</option>
        {ILLER.map(i => (
          <option key={i}>{i}</option>
        ))}
      </select>
    </div>
  )
}

function UyanKampanyalar({ K }: { K: Motor }) {
  if (K.profileEmpty()) return null
  return (
    <div className="sumbox">
      <b id="p-n">{K.kampanyalar.filter(c => K.kampUyar(c)).length}</b>
      <span id="p-sum">kampanya sana uyuyor</span>
      <a className="btn primary" id="p-go" href="/kampanya/#bana=1">
        Göster
      </a>
    </div>
  )
}

export function Araclarim(oz: Oz) {
  return (
    <div className="sec">
      <div className="ph">
        <span className="pi">
          <U id="c-araba" />
        </span>
        <h2>Araçlarım</h2>
        <Bilgi
          tip="Rota planlamada batarya ve tüketim için kullanılır. Varsayılan aracın markası kampanya eşleşmesinde de sayılır."
          label="Araçlarım hakkında"
        />
      </div>
      <AracListesi {...oz} />
      <Bolgem K={oz.K} degisti={oz.degisti} />
      <UyanKampanyalar K={oz.K} />
    </div>
  )
}
