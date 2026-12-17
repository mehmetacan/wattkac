// Alt pencere (liste): başlık, aranan yer kartı, sıralama, istasyon satırları (ana sitedeki renderSheet / stationItem / yerKart)
import { Route } from "lucide-react"
import { durum } from "@/motor/durum"
import {
  CEVRE, CEVRE_VAR, K, M, YOL_KOR, YMZ, cevreSec, dahaFazla, fmtAdet, fmtKm, fmtNum, korAd, korSec, listeOgeleri, mFiltreVar, mTemizle,
  menzilAdim, menzilIndeks, menzilSec, odak, pretty, rotaAc, sapmaTxt, selectStation, siralamaSec, sureAd, tumSec, yerKartKapat, yolAltSec, yolIleriTxt, yolKalan, yolYenile,
} from "./motor"
import type { HIst } from "./motor"
import { kampSayilari } from "./Detay"
import { IC, U } from "./ui"

const SD_AD: Record<string, string> = { bos: "Müsait", dolu: "Dolu", ariza: "Arızalı ya da bakımda", "": "Anlık durum bilinmiyor" }
const typeBadge = (s: HIst) => s.hasAc && s.hasDc ? "AC/DC" : s.hasDc ? "DC" : s.hasAc ? "AC" : ""

export function CevreEmoji({ y }: { y: number }) {
  if (!y) return null
  const l = CEVRE.filter(([bit]) => y & bit), ad = "Yakında: " + l.map(x => x[2]).join(", ")
  return <span className="cvr" role="img" aria-label={ad} title={ad}>{l.map(([bit, em]) => em.length === 3 ? <span key={bit} className={"zlg " + em} aria-hidden="true" /> : <span key={bit}>{em}</span>)}</span>
}

function Istasyon({ s }: { s: HIst }) {
  const tb = typeBadge(s), head = pretty(s.brand) || s.name
  const sub = s.brand && s.named && s.name !== s.brand ? s.name : ""
  // Her istasyonda tek fiyat: "Kartımla en ucuz" sıralamasında kartlı fiyat, aksi hâlde istasyon fiyatı (indirim kesinse indirimli)
  const useCard = M.sort === "kamp" && s.deal
  const v = useCard ? s.deal!.v : s.final
  const sd = durum(s) || "", ucz = M.ucuzId === s.id
  const dc = useCard ? s.deal!.c : null
  const fy = (x: number) => <><b>{fmtNum(x)}</b><small>TL/kWh</small></>
  const indirim = useCard || !!s.net
  // Rozetler: simge + sayı. Sayı, istasyon detayında o bölümde listelenen kampanya sayısıdır (kart: "Banka kartıyla",
  // telefon: "Şarj uygulamasıyla" — ağın kendi indirimi de burada; saat bazlı indirim varsa saat simgesi). "Kartımla en ucuz"da fiyatı veren kartın / uygulamanın adı yazar.
  const n = kampSayilari(s)
  const etiketler = <>
    {dc ? (dc.tip === "uygulama" && !dc.kart
      ? <span className="tag uy" title={`${dc.kurum} uygulamasıyla`}>{IC.uygulama}{dc.kurum.split(" ")[0]}</span>
      : <span className="tag bk" title={dc.tip === "uygulama" ? `${dc.kurum} uygulaması + ${K.bankName(dc.kart!)} kartınla` : `${dc.kurum} kartınla`}>{IC.banka}{(dc.tip === "uygulama" ? K.bankName(dc.kart!) : dc.kurum).split(" ")[0]}</span>)
      : n.bk > 0 && <span className="tag bk" title={`${n.bk} banka kartı kampanyası (detayda "Banka kartıyla")`} aria-label={`${n.bk} banka kartı kampanyası`}>{IC.banka}{n.bk}</span>}
    {!useCard && n.uy > 0 && <span className="tag uy" title={`${n.uy} uygulama kampanyası${n.saat ? " (saat bazlı indirim var)" : ""} (detayda "Şarj uygulamasıyla")`} aria-label={`${n.uy} uygulama kampanyası${n.saat ? ", saat bazlı" : ""}`}>{n.saat ? IC.saat : IC.uygulama}{n.uy}</span>}
  </>
  return (
    <button type="button" className={`stn ${s.id === M.sel ? "sel" : ""}${ucz ? " ucuz" : ""}`} data-sid={s.id} onClick={() => selectStation(s.id)}>
      <div className="sl">
        <div className="r1"><span className="nm"><span className={"sdot " + sd} role="img" aria-label={SD_AD[sd]} title={SD_AD[sd]} />{head}{ucz && <span className="ucz">En ucuz</span>}</span></div>
        {sub && <div className="sub">{sub}</div>}
        <div className="r2">
          {(tb || s.kw) && <span className={`pill ${tb ? (s.hasDc ? "dc" : "ac") : ""}`}>{[tb, s.kw ? Math.round(s.kw) + " kW" : ""].filter(Boolean).join(" · ")}</span>}
          {etiketler}
        </div>
        {((M.yol && s.ys !== null) || !!s.y) && <div className="r3">{M.yol && s.ys !== null && <span title="İstasyona uğrayıp aynı yola dönünce yol bu kadar uzar">{sapmaTxt(s)}</span>}<CevreEmoji y={s.y} /></div>}
      </div>
      <div className="sr">
        <span className="ds" title={M.yol && s.yk !== null ? `Yol boyunca ${yolIleriTxt(s.yk)} ileride` : undefined}>{M.yol && s.yk !== null ? yolIleriTxt(s.yk) : fmtKm(s.d)}</span>
        {v === null || v === undefined ? null : <span className={"fy" + (indirim ? " ind" : "")}>
          {indirim && <s aria-label={`Liste fiyatı ${fmtNum(s.price!.v)} TL/kWh`}>{fmtNum(s.price!.v)}</s>}
          <span className={indirim ? "deal" : "pr"}>{fy(v)}</span></span>}
      </div>
    </button>
  )
}

// Rota planlama sayfası: varış bu yer, şarj bilgileri orada girilir
const rotaLink = (y: { ad: string; tur?: string; lat: number; lon: number }) =>
  "/rota/#" + new URLSearchParams({ b: `${y.lat.toFixed(5)},${y.lon.toFixed(5)}`, bad: y.ad, ...(y.tur ? { btur: y.tur } : {}) })

// Listenin üstündeki aranan yer kartı
function YerKart() {
  const y = M.yer; if (!y) return null
  const uz = M.me ? dist2(M.me, y) : null
  const alt = [y.tur, y.alt, uz !== null ? `${fmtKm(uz)} uzakta` : ""].filter(Boolean).join(" · ")
  return (
    <div className="yerk">
      <div className="yerk-h"><span className="yi" aria-hidden="true"><U id="c-pin" /></span><span className="mt"><b>{y.ad}</b>{alt && <small>{alt}</small>}</span>
        <button type="button" className="yx" aria-label="Yeri kapat" title="Kapat" onClick={yerKartKapat}>{IC.x}</button></div>
      {M.korAc ? <><p className="ysh2" id="yk-kh">Yoldan en fazla ne kadar sapabilirsin?</p>
        <div className="ysk" role="group" aria-labelledby="yk-kh">{YOL_KOR.map(m => <button type="button" key={m} className="chip" aria-pressed={M.yolKor === m} onClick={() => korSec(m, true)}>{korAd(m)}</button>)}</div></>
        : <div className="yerk-d">
          <a className="btn primary yerk-r" href={rotaLink(y)}><Route aria-hidden="true" />Rota planla</a>
          <button type="button" className="btn yerk-r" onClick={rotaAc}><U id="s-yol" />Yol üstü istasyonlar</button>
        </div>}
      <p className={"ysm" + (M.yerMsg?.bad ? " bad" : "")} id="yk-m" role="status">{M.yerMsg?.t || ""}</p>
    </div>
  )
}
const dist2 = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const R = 6371000, t = (x: number) => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lon - a.lon)
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2))
}

// Tutamaktaki başlık satırı
export function ListeBaslik() {
  if (M.sel) return null
  const open = M.s !== "peek", ok = !open && <span className="tg" aria-hidden="true">↑</span>
  if (M.group) {
    const n = listeOgeleri().length
    if (n) return <><span className="back">{IC.geri}Tüm liste</span><span className="tg" style={{ color: "var(--mut)" }}>Bu noktada {n} istasyon</span></>
  }
  if (!M.all.length) return <b>Şarj istasyonları</b>
  const sz = M.f.kamp || M.f.q
  if (M.yol) return <><span><b>{M.view.length}</b> istasyon · {M.yol.ad} yolunda{(M.yol.bek || 0) > 0 && <span className="sn"> · sapmalar hesaplanıyor %{Math.round(100 * (1 - M.yol.bek! / M.yol.top!))}</span>}</span>{ok}</>
  if (M.yer) return <><span><b>{M.view.length}</b> istasyon · {M.yer.ad} çevresinde</span>{ok}</>
  return <><span><b>{M.view.length}</b> istasyon · haritadaki alanda{sz ? ` · toplam ${M.filtered.length}` : ""}</span>{ok}</>
}

// Yol üstü menzil çubuğu (listenin kaydırılan bölümünün dışında)
export function Menzil() {
  const y = M.yol
  if (!y || M.sel) return null
  const a = menzilAdim(y), i = YMZ.surukle ? (y.menzil ? Math.max(0, a.indexOf(y.menzil)) : a.length) : menzilIndeks(y)
  const yazi = i >= a.length ? `Varışa kadar · ${fmtAdet(Math.round(yolKalan(y)))} km` : `${a[i]} km'ye kadar`
  const bit = () => setTimeout(() => { if (YMZ.surukle) menzilSec(i, true) }, 50)
  return (
    <div className="ymz" id="sh-mz">
      <label htmlFor="mz"><span>Menzil</span><b id="mz-v">{yazi}</b></label>
      <input type="range" id="mz" min={0} max={a.length} step={1} value={i} aria-valuetext={yazi} style={{ "--p": (a.length ? 100 * i / a.length : 100) + "%" } as React.CSSProperties}
        onChange={e => menzilSec(+e.target.value, false)} onPointerUp={bit} onPointerCancel={bit} onTouchEnd={bit} onTouchCancel={bit} onBlur={bit} onLostPointerCapture={bit}
        onKeyUp={e => menzilSec(+(e.target as HTMLInputElement).value, true)} />
    </div>
  )
}

export function Liste() {
  if (M.group) {
    const items = listeOgeleri()
    if (items.length) return <>{items.map(s => <Istasyon key={s.id} s={s} />)}</>
  }
  if (!M.all.length) return <p className="note">İstasyonlar yükleniyor…</p>
  const sz = M.f.kamp || M.f.q
  const hidden = M.f.tum ? 0 : (M.cnt && M.cnt.unk) || 0
  // "Kartımla en ucuz": profildeki kartlar ve uygulamalarla ödenecek fiyata göre
  const kampOk = K.P.banka.length || K.P.uyg.length
  const srt: [string, string][] = [...(M.yol ? [["yol", "Yol sırası"] as [string, string]] : []), ["yakin", "En yakın"], ["ucuz", "En ucuz"], ...(kampOk ? [["kamp", K.P.banka.length ? "Kartımla en ucuz" : "Uygulamamla en ucuz"] as [string, string]] : []), ["guc", "En güçlü"], ["pahali", "En pahalı"]]
  // Yol üstünde sade: yalnızca "Yol sırası" ve "En ucuz", aynı satırda yakınındaki yer süzgeci
  const srtG = M.yol ? srt.filter(([v]) => v === "yol" || v === "ucuz") : srt
  const goster = M.view.slice(0, M.shown)
  return (
    <>
      <YerKart />
      <div className="sortbar" role="group" aria-label="Sırala">
        {srtG.map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={M.sort === v} onClick={() => siralamaSec(v)}>{l}</button>)}
        {M.yol && CEVRE_VAR && <><span className="sbay" aria-hidden="true" />{CEVRE.filter(([bit]) => bit !== 16 && bit !== 32 && bit !== 64).map(([bit, em, ad]) =>
          <button type="button" key={bit} className="chip" aria-pressed={!!(M.f.cevre & bit)} aria-label={`Yakınında ${ad}`} onClick={() => cevreSec(bit)}>{em.length === 3 ? <span className={"zlg " + em} aria-hidden="true" /> : em} {ad.split(" ")[0]}</button>)}</>}
      </div>
      {M.yol && M.yol.alt && <div className="cvchips yalt" role="group" aria-label="Güzergâh">{M.yol.alt.map((a, i) =>
        <button type="button" key={i} className="chip" aria-pressed={M.yol!.ai === i} onClick={() => yolAltSec(i)}>{a.ad} <small>{fmtAdet(Math.round(a.km))} km · {sureAd(a.dk)}</small></button>)}</div>}
      {M.yol && M.yol.disari && M.yol.yer && <div className="ydis" role="status"><span>Yoldan çıkmışsın gibi görünüyor.</span><button type="button" className="btn" onClick={() => yolYenile()}>↻ Yolu buradan yenile</button></div>}
      {goster.map(s => <Istasyon key={s.id} s={s} />)}
      {M.view.length > M.shown && <button type="button" className="btn more" id="more" onClick={dahaFazla}>Daha fazla göster ({M.view.length - M.shown})</button>}
      {!M.view.length && <>
        <p className="note">{M.yol ? ((M.yol.bek || 0) > 0 ? "Sapmalar hesaplanıyor…" : `Bu yolda sapması en fazla ${korAd(M.yol.kor)} olan, bu filtrelere uyan istasyon yok. Sapma sınırını artırmayı ya da filtreleri azaltmayı dene.`) : "Haritadaki alanda bu filtrelerle istasyon yok. Haritayı kaydır ya da uzaklaş."}</p>
        {sz && M.filtered.length > 0 && <button type="button" className="btn more" onClick={() => odak(true)}>En yakın {M.filtered.length === 1 ? "istasyona" : "istasyonlara"} git</button>}
        {mFiltreVar() && <button type="button" className="btn more" onClick={mTemizle}>Filtreleri temizle</button>}
      </>}
      {hidden > 0 && <button type="button" className="btn more" onClick={() => tumSec(true)}>Tanımsız {hidden} istasyonu da göster</button>}
      <div className="credit">Veri: EPDK, ağların resmi haritaları, © OpenStreetMap, © Open Charge Map</div>
    </>
  )
}
