// Profilim sayfası (/profil/): kartlar, uygulamalar, araçlar, hesap, bildirimler. Seçimler motorun profilinde tutulur
// ve localStorage'a ("wattkac.profil.v1") yazılır; diğer sayfalar aynı kaydı okur.
import { useCallback, useEffect, useState } from "react"
import type { ReactNode } from "react"
import type { Motor } from "@/motor/kampanya"
import { closeTip } from "@/components/ipucu"
import { U } from "@/components/simge"
import { odaklaVe, rehberIkonu, SayfaKabugu, type RehberSatiri } from "@/components/SayfaKabugu"
import { Araclarim } from "./Araclarim"
import { AnaEkran, Bildirimler, Gizlilik, Sifirla, Tasima } from "./Ayarlar"
import { hesapEsitle, profilDegisti, useProfilSurumu } from "./degisim"
import { HesapBolumu } from "./Hesap"
import { hesapAyari } from "./hesapDeposu"
import { KayitliYerler } from "./KayitliYerler"
import { Bilgi, type Mesaj } from "./ortak"
import { AracPenceresi, SecimPenceresi, type Secim } from "./Pencereler"
import { agSecili, uygListesi } from "./secenek"

const REHBER: RehberSatiri[] = [
  {
    i: rehberIkonu("c-kart", "ico"),
    b: "Kartların ve uygulamaların",
    t: "Seçtiklerine göre kampanyalar ve harita sana göre süzülür.",
  },
  {
    i: rehberIkonu("c-kilit"),
    b: "Gizlilik",
    t: "Giriş yapmazsan seçimlerin yalnızca bu cihazda saklanır; Google ile giriş yaparsan e-posta adresin ve seçimlerin hesabında saklanır (Profilim → Aydınlatma Metni). Geri bildirim gönderirsen, çözüldüğünde sana haber verebilmemiz için bu cihazda rastgele bir takip kodu tutulur. Bazı istasyonlarda anlık durum için tarayıcınız ağın altyapı sağlayıcısına (electroop) doğrudan bağlanır; bu bağlantıda IP adresiniz o sağlayıcıya iletilir. \"Yol üstü\" listesinde yolun çizgisi sunucumuz aracılığıyla OSRM'den (OpenStreetMap) alınır; başlangıç ve varış noktası yaklaşık 100 m'ye yuvarlanır, IP adresiniz iletilmez. Kişisel bilgi gönderilmez.",
  },
]

function SeciliListe({ l }: { l: string[] }) {
  return <span className={"pv" + (l.length ? "" : " bos")}>{l.length ? l.join(", ") : "Seçilmedi"}</span>
}

type SatirOz = { k: Secim; ikon: string; ad: string; ac: (k: Secim) => void; children: ReactNode; bilgi?: ReactNode }

/** Seçim penceresini açan satırın simgesi, başlığı ve seçili değerleri (children). */
function SecimSatiri({ k, ikon, ad, ac, children, bilgi }: SatirOz) {
  return (
    <>
      <span className="pi">
        <U id={ikon} />
      </span>
      <div className="ptx">
        <div className="ptl">
          <button
            type="button"
            className="pt"
            aria-describedby={"pv-" + k}
            aria-haspopup="dialog"
            onClick={odaklaVe(() => {
              closeTip()
              ac(k)
            })}
          >
            {ad}
          </button>
          {bilgi}
        </div>
        <span id={"pv-" + k} className="contents">
          {children}
        </span>
      </div>
    </>
  )
}

const Ok = () => (
  <svg className="pk" viewBox="0 0 24 24" aria-hidden="true">
    <use href="#c-ok" />
  </svg>
)

function Secimler({ K, ac }: { K: Motor; ac: (k: Secim) => void }) {
  const P = K.profil
  const aglar = agSecili(K).length
  const bankalar = K.bankalar.filter(b => P.banka.includes(b.id)).map(b => b.name)
  const uygulamalar = uygListesi(K)
    .filter(x => P[x.pk].includes(x.v))
    .map(x => x.ad)
  return (
    <div className="sec pl">
      <div className="pr">
        <SecimSatiri k="banka" ikon="c-kart" ad="Kartlarım" ac={ac}>
          <SeciliListe l={bankalar} />
        </SecimSatiri>
        <Ok />
      </div>
      <div className="pr" id="p-uyg-h">
        <SecimSatiri
          k="uyg"
          ikon="c-uyg"
          ad="Şarj uygulamalarım"
          ac={ac}
          bilgi={
            <Bilgi
              tip="Telefonunda yüklü şarj uygulamaları: şarj ağlarının kendi uygulamaları (ZES, Trugo…) ve birçok ağda geçenler (Rotawatt…). Seçtiğin uygulamanın ağlarındaki kampanyaları gösteririz; o uygulamayla şarj başlatabildiğin ağlar da kendiliğinden hesaba katılır (ör. Trugo → Eşarj, Oncharge, Shell Recharge)."
              label="Şarj uygulamalarım hakkında"
            />
          }
        >
          <SeciliListe l={uygulamalar} />
        </SecimSatiri>
        {aglar > 0 && (
          <span className="pn" id="pn-ag" title={`Bu uygulamalarla ${aglar} şarj ağında şarj başlatabilirsin`}>
            {aglar} ağ
          </span>
        )}
        <Ok />
      </div>
    </div>
  )
}

/** Açılışta hesap ayarı alınır ve oturum varsa hesapla eşitlenir. */
function useHesapAcilisi(K: Motor) {
  useEffect(() => {
    void hesapAyari()
    void hesapEsitle(K)
  }, [K])
}

type Ileti = { t: string; bad?: boolean }

function Icerik({ K }: { K: Motor }) {
  useProfilSurumu()
  useHesapAcilisi(K)
  const [secim, setSecim] = useState<Secim | null>(null)
  const [arac, setArac] = useState<number | null>(null)
  const [ileti, setIleti] = useState<Ileti>({ t: "" })
  const mesaj: Mesaj = useCallback((t, bad) => setIleti({ t, bad }), [])
  const degisti = useCallback(() => profilDegisti(K), [K])
  const kapatSecim = useCallback(() => setSecim(null), [])
  const kapatArac = useCallback(() => setArac(null), [])
  return (
    <>
      <HesapBolumu K={K} mesaj={mesaj} />
      <Secimler K={K} ac={setSecim} />
      <Araclarim K={K} degisti={degisti} duzenle={setArac} />
      <KayitliYerler mesaj={mesaj} />
      <Bildirimler K={K} />
      <Gizlilik />
      <Tasima K={K} degisti={degisti} mesaj={mesaj} />
      <div id="pmsg" role="status" aria-live="polite" className={ileti.bad ? "bad" : ""}>
        {ileti.t}
      </div>
      <AnaEkran />
      <Sifirla K={K} degisti={degisti} mesaj={mesaj} />
      <SecimPenceresi k={secim} K={K} kapat={kapatSecim} degisti={degisti} />
      <AracPenceresi i={arac} K={K} kapat={kapatArac} degisti={degisti} />
    </>
  )
}

function Yukleniyor({ hata }: { hata: boolean }) {
  if (!hata) return <p className="note">Yükleniyor…</p>
  return (
    <div className="empty">
      Profil bilgileri yüklenemedi. Bağlantını kontrol edip sayfayı yenile.
      <br />
      <button type="button" className="btn" onClick={() => location.reload()}>
        Yenile
      </button>
    </div>
  )
}

export function Profil({ K, hata }: { K: Motor | null; hata: boolean }) {
  return (
    <SayfaKabugu bolum="profil" ad="Profilim" sinif="profil-sayfa" rehber={REHBER}>
      <div className="hero">
        <h1>Profilim</h1>
      </div>
      {K ? <Icerik K={K} /> : <Yukleniyor hata={hata} />}
    </SayfaKabugu>
  )
}
