// Harita sayfası: ana sitedeki v-harita'nın React karşılığı. Durum motor.ts'deki M'de; React useSyncExternalStore ile çizer.
import { Route } from "lucide-react"
import { KAY_IKON } from "@/components/YerSec"
import { KTUR, kayitliAdres, kayitliKaydet, kayitliOku } from "@/lib/kayitliYer"
import { adresBul } from "@/lib/yerAra"
import { GeriBildirimKarti } from "@/components/GeriBildirimKarti"
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import type { ReactNode } from "react"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { durumDinle } from "@/motor/durum"
import { ALL, fold } from "@/motor/kampanya"
import { INAPP, an } from "@/lib/olay"
import {
  BRAND, CEVRE, CEVRE_VAR, E, HASH, IOS, K, M, PAGE, YOL_KOR, YER, abone, akimSec, aramaHesap, aramaKapat, aramaTemizle, aramaUygula, aramaYaz, aramaKaldir,
  brandStyle, degisti, dist, filtreAc, fmtAdet, fmtKm, haritaKur, indSec, kampAd, kampBul, kampNot, kampSecili, kampUygula, kapali, kapatHepsi, konumDugme, korAd, korSec,
  loadAll, motorYukle, onceKiUnut, mFiltreSay, mTemizle, markaSec, cevreSec, odak, pretty, readHash, refresh, selectStation, setMsg, sheetDurum, surumAl, tr, tumSec, tutamakTik, uygKampVar,
  yerSec, yerYukle, yolKaldir, yolYenile, yuAc, detayKapat, lsGet, lsSet, qWords,
} from "./motor"
import type { Durum, Yer } from "./motor"
import { SEMBOLLER } from "./semboller"
import { IC, TIP, TipDugme, TipKutu, U, closeTip } from "./ui"
import { Liste, ListeBaslik, Menzil } from "./Liste"
import { Detay, DetayBaslik } from "./Detay"
import { Kurulum, kurulumGerekli } from "@/profil/Kurulum"

const IND: [("kbk" | "kuy"), string, string][] = [["kbk", "Kart indirimi", "s-kart"], ["kuy", "Uygulama indirimi", "s-uyg"]]
const MB_ILK = 8   // marka listesinde varsayılan satır sayısı ("Tümünü göster" ile hepsi)
const genis = () => matchMedia("(min-width: 900px)").matches

/* Yerli <dialog>: showModal ile açılır; Esc ve Android geri hareketi tarayıcıdan gelir, kapanınca odak açan düğmeye döner */
function Pencere({ acik, kapat, className, label, labelledby, ilkOdak, children }: { acik: boolean; kapat: () => void; className: string; label?: string; labelledby?: string; ilkOdak?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current; if (!d) return
    if (acik && !d.open) { d.showModal(); const f = ilkOdak ? d.querySelector<HTMLElement>(ilkOdak) : null; if (f) f.focus() }
    else if (!acik && d.open) d.close()
  }, [acik, ilkOdak])
  useEffect(() => {
    const d = ref.current; if (!d) return
    const f = () => { closeTip(); kapat() }
    d.addEventListener("close", f)
    return () => d.removeEventListener("close", f)
  }, [kapat])
  return <dialog ref={ref} className={className} aria-label={label} aria-labelledby={labelledby}>{children}</dialog>
}
const kapatDugme = (f: () => void, id?: string) => <button type="button" id={id} aria-label="Kapat" onClick={f}>{IC.x}</button>

/* ---------- Arama ---------- */
function isaretle(txt: string, w: string[] | null) {
  if (!w) return txt
  const f = fold(txt)
  if (f.length === txt.length) for (const x of w) { const i = f.indexOf(x); if (i >= 0) return <>{txt.slice(0, i)}<mark>{txt.slice(i, i + x.length)}</mark>{txt.slice(i + x.length)}</> }
  return txt
}
function YerSatir({ y, i, w, ic }: { y: Yer; i: number; w: string[] | null; ic: string }) {
  return (
    <button type="button" className="mqi yer" aria-label={[y.ad, y.alt].filter(Boolean).join(", ") + ": haritada göster"} onClick={() => yerSec(i)}>
      <span className="yi" aria-hidden="true">{y.kay ? (() => { const Ik = KAY_IKON[y.kay]; return <Ik /> })() : <U id={ic} />}</span>
      <span className="mt"><span className="t1">{isaretle(y.ad, w)}</span><span className="t2">{[y.tur, y.alt].filter(Boolean).join(" · ")}</span></span>
      {M.me && <span className="ds">{fmtKm(dist(M.me, y))}</span>}
    </button>
  )
}
function AramaSonuclari() {
  const r = aramaHesap()
  const acik = M.mqr && (r.tur === "sonuc" || r.l.length > 0)
  const tus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const l = [...e.currentTarget.querySelectorAll<HTMLElement>(".mqi")], i = l.indexOf(document.activeElement as HTMLElement)
    if (i < 0 || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return
    e.preventDefault(); (e.key === "ArrowDown" ? l[i + 1] : i ? l[i - 1] : E.mq)?.focus()
  }
  return (
    <div className="ov mqr" id="mqr" role="region" aria-label="Arama sonuçları" hidden={!acik} onKeyDown={tus}>
      {acik && (r.tur === "son"
        ? <>{r.l.some(y => y.kay) && <div className="mqs">Kayıtlı yerlerim</div>}{r.l.map((y, i) => y.kay ? <YerSatir key={i} y={y} i={i} w={null} ic="c-pin" /> : null)}
          {r.l.some(y => !y.kay) && <div className="mqs">Son gidilenler</div>}{r.l.map((y, i) => y.kay ? null : <YerSatir key={i} y={y} i={i} w={null} ic="s-yol" />)}</>
        : <>{r.l.map((y, i) => <YerSatir key={i} y={y} i={i} w={r.w} ic="c-pin" />)}
          {r.aranıyor ? <div className="mqe" role="status">Aranıyor…</div> : r.durum && <div className="mqe" role="status">{r.durum}</div>}</>)}
    </div>
  )
}
function AramaKutusu() {
  const acik = M.mqr && (!!qWords(M.mq).length || YER.son.length > 0)
  return (
    <div className={"msearch" + (M.f.q ? " on" : "")} id="msearch" role="search">
      <U id="s-ara" />
      <input id="mq" ref={el => { E.mq = el }} type="search" placeholder="Nereye? Adres, yer, il, ilçe" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
        aria-label="Yer ara: adres, işyeri, okul, hastane, il ya da ilçe" aria-controls="mqr" aria-expanded={acik} value={M.mq}
        onChange={e => aramaYaz(e.target.value)}
        onFocus={() => { M.srch = true; M.mqr = true; const p = yerYukle(); degisti(); if (p) p.then(degisti, () => {}) }}
        onBlur={() => setTimeout(() => { if (!M.mqr && document.activeElement !== E.mq) { M.srch = false; degisti() } }, 0)}
        onKeyDown={e => {
          if (e.key === "Enter") { e.preventDefault(); aramaUygula() }
          else if (e.key === "ArrowDown") { const f = document.querySelector<HTMLElement>("#mqr .mqi"); if (f) { e.preventDefault(); f.focus() } }
        }} />
      <button type="button" className="mqx" id="mqx" aria-label="Aramayı temizle" title="Aramayı temizle" hidden={!M.mq} onClick={aramaTemizle}>{IC.x}</button>
    </div>
  )
}

/* ---------- Haritanın üstündeki çipler ve düğmeler ---------- */
function FiltreCipleri() {
  const c = kampSecili(), n = fmtAdet(M.filtered.length), out: ReactNode[] = []
  if (M.yol) out.push(<div className="fchip" key="yol"><button type="button" className="fl" aria-label={`Yol üstü: ${M.yol.ad}, ${M.filtered.length} istasyon. Yolu değiştir`} onClick={yuAc}>
    <span aria-hidden="true" className="fyi"><U id="s-yol" /></span><span className="ft"><b>{M.yol.ad}</b> yolu · {n} istasyon<span>{M.yol.duz ? "Düz hat (yol bilgisi alınamadı)" : `${M.yol.alt ? M.yol.alt[M.yol.ai || 0].ad + " · " : ""}${fmtAdet(Math.round(M.yol.km))} km`} · sapma en fazla {korAd(M.yol.kor)}</span></span></button>
    <button type="button" className="fx" aria-label="Yol üstü filtresini kaldır" title="Kaldır" onClick={() => { kapatHepsi(); yolKaldir(); E.mfOpen?.focus() }}>{IC.x}</button></div>)
  if (c) {
    const nt = kampNot(c).slice(0, 2).join(" · ")
    out.push(<div className="fchip" key="kamp"><button type="button" className="fl" aria-label={`Kampanya filtresi: ${kampAd(c)}, ${M.filtered.length} istasyon${nt ? ". " + nt : ""}. Filtreleri aç`} onClick={filtreAc}>
      {IC[c.tip === "ag" ? "ag" : c.tip === "uygulama" ? "uygulama" : "banka"]}<span className="ft"><b>{kampAd(c)}</b> · {n} istasyon{nt && <span>{nt}</span>}</span></button>
      <button type="button" className="fx" aria-label="Kampanya filtresini kaldır" title="Kaldır" onClick={() => { kampUygula(""); E.mfOpen?.focus() }}>{IC.x}</button></div>)
  }
  const ua = M.f.uyg ? K.uygBul(M.f.uyg) : null
  if (ua) out.push(<div className="fchip" key="uyg"><button type="button" className="fl" aria-label={`Uygulama filtresi: ${ua.ad}, ${M.filtered.length} istasyon. Filtreleri aç`} onClick={filtreAc}>
    {IC.uygulama}<span className="ft"><b>{ua.ad}</b> ile şarj · {n} istasyon</span></button>
    <button type="button" className="fx" aria-label="Uygulama filtresini kaldır" title="Kaldır" onClick={() => { M.f.uyg = ""; M.shown = PAGE; refresh(); E.mfOpen?.focus() }}>{IC.x}</button></div>)
  if (M.f.q) out.push(<div className="fchip" key="q"><button type="button" className="fl" aria-label={`Arama: ${M.f.q}, ${M.filtered.length} istasyon. Aramayı düzenle`} onClick={() => E.mq?.focus()}>
    <U id="s-ara" /><span className="ft"><b>“{M.f.q}”</b> · {n} istasyon</span></button>
    <button type="button" className="fx" aria-label="Aramayı kaldır" title="Kaldır" onClick={() => { aramaKaldir(); E.mq?.focus() }}>{IC.x}</button></div>)
  return <div className="ov fchips" id="fchips" aria-live="polite">{out}</div>
}
function HizliFiltre() {
  return <div className="ov qf" id="qf" role="group" aria-label="Hızlı filtreler">{IND.map(([k, ad, ic]) =>
    <button type="button" key={k} className="mbtn" title={ad} aria-label={ad} aria-pressed={!!M.f[k]} disabled={kapali(k, M.f[k])} aria-disabled={kapali(k, M.f[k]) || undefined} onClick={() => indSec(k)}><U id={ic} /></button>)}</div>
}
function AkimDugmeleri() {
  const b = (v: string, t: string, k: string) => <button type="button" key={v} className="mbtn" title={t} aria-label={t} aria-pressed={M.f.akim.has(v)} disabled={kapali(v, M.f.akim.has(v))}
    aria-disabled={kapali(v, M.f.akim.has(v)) || undefined} onClick={() => akimSec(v)}><U id={"s-" + v} /><i aria-hidden="true">{k}</i></button>
  return <div className="ov seg" id="seg" role="group" aria-label="Akım türü">{b("ac", "AC: normal şarj", "AC")}{b("dc", "DC: hızlı şarj (120 kW altı)", "DC")}{b("hpc", "Çok hızlı DC: 120 kW ve üzeri", "DC+")}</div>
}
function Ileti() {
  const m = M.msg
  if (!m) return <div className="ov mapmsg" id="mapmsg" hidden />
  if (m.tur === "konum") return (
    <div className="ov mapmsg soft" id="mapmsg">
      {INAPP ? (IOS ? <>Uygulama içi tarayıcı konumunu paylaşmıyor. Sağ üstteki <b>⋯</b> menüsünden <b>“Tarayıcıda aç”</b> dersen yakınındaki istasyonları görürsün.</>
        : <>Uygulama içi tarayıcı konumunu paylaşmıyor.<br /><a className="btn" href={`intent://${location.host}${location.pathname}${location.hash}#Intent;scheme=https;end`}>Tarayıcıda aç</a></>)
        : "Konumun kullanılamadı. Haritayı kaydırarak yer seçebilirsin."}
      <button type="button" className="mx" aria-label="Kapat" onClick={() => setMsg("")}>{IC.x}</button>
    </div>)
  return <div className={"ov mapmsg" + (m.bad ? " bad" : "")} id="mapmsg" role="status">{m.t}{m.retry && <><br /><button type="button" className="btn" onClick={() => loadAll()}>Tekrar dene</button></>}</div>
}

/* ---------- Uygulamayı yükle önerisi: haritada 20 sn sonra, bir kez; kapatılırsa 14 gün sormaz ---------- */
type KurEvt = Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> }
const KUR = { evt: null as KurEvt | null, acik: false, ios: false }
const STANDALONE = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
function kurGoster() {
  if (STANDALONE() || !(KUR.evt || IS_IOS) || KUR.acik) return
  const v = lsGet("wk.install")
  if (v === "kuruldu" || (v && Date.now() - +v < 14 * 864e5)) return
  KUR.acik = true; KUR.ios = IS_IOS && !KUR.evt; degisti()
}
async function kurYap() {
  if (!KUR.evt) return
  KUR.evt.prompt()
  const r = await KUR.evt.userChoice.catch(() => null); KUR.evt = null
  if (r && r.outcome === "accepted") { KUR.acik = false; lsSet("wk.install", "kuruldu") }
  degisti()
}
function YukleOneri() {
  if (!KUR.acik) return null
  return (
    <div className="install" id="install" role="dialog" aria-label="Uygulamayı yükle">
      <img src="/icons/icon-192.png" alt="" />
      <p id="install-t">{KUR.ios ? <><b>Ana ekrana ekle</b>Safari'de alttaki <svg className="ios-share" viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" /></svg> Paylaş düğmesine, sonra «Ana Ekrana Ekle»ye dokun.</>
        : <><b>WattKaç'ı ana ekrana ekle</b>Uygulama gibi tek dokunuşla açılır, hızlı yüklenir.</>}</p>
      {!KUR.ios && <button type="button" className="ok" id="install-ok" onClick={kurYap}>Ekle</button>}
      <button type="button" className="x" id="install-x" aria-label="Kapat" onClick={() => { KUR.acik = false; lsSet("wk.install", String(Date.now())); degisti() }}>{IC.x}</button>
    </div>
  )
}

/* ---------- Harita filtreleri penceresi ---------- */
function FiltrePenceresi() {
  const kapat = () => { M.filtreAcik = false; degisti() }
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => { if (M.filtreAcik && kutu.current) kutu.current.scrollTop = 0 }, [M.filtreAcik])   // eslint-disable-line react-hooks/exhaustive-deps
  const bilgi = (t: string, ad: string) => <TipDugme cls="ibtn" tip={t} label={ad + " hakkında bilgi"}>{IC.bilgi}</TipDugme>
  const bas = (id: string, ad: string, t: string) => <div className="fsh"><h3 id={id}>{ad}</h3>{t && bilgi(t, ad)}</div>
  const say = (n?: number | null) => n === null || n === undefined ? null : <span className="fn">{fmtAdet(n)}</span>
  const sat = (key: string, on: boolean, ic: ReactNode, ad: ReactNode, n: number | null, tik: () => void, o: { al?: string; dis?: boolean; hidden?: boolean } = {}) =>
    <button type="button" key={key} className="frow" aria-pressed={on} aria-label={o.al} disabled={o.dis} aria-disabled={o.dis || undefined} hidden={o.hidden} onClick={tik}>
      {ic && <span className="fic">{ic}</span>}<span className="fad">{ad}</span>{say(n)}<span className="fck" aria-hidden="true" /></button>
  const sel = kampSecili()
  const ak = M.f.akim, sg = (v: string, ad: ReactNode, t: string) => <button type="button" key={v} aria-pressed={ak.has(v)} title={t} aria-label={t} disabled={kapali(v, ak.has(v))} onClick={() => akimSec(v)}>{ad}</button>
  // Uygulama: önce çok ağlı uygulamalar, sonra ortak kullanımlı ağ uygulamaları; aynı ağlarda geçenler tek satırda
  const us = M.uygCnt || new Map<string, number>(), grp = new Map<string, any[]>(), yalnizUy = M.f.kuy && !M.f.kag && !M.f.kbk
  for (const a of K.UYGV as any[]) {
    if ((!us.get(a.id) || (yalnizUy && !uygKampVar(a.id))) && a.id !== M.f.uyg) continue
    const k = (a.aglar || []).map((x: any) => [x.ag, x.akim || "", x.ad_desen || ""].join("~")).sort().join("|") || a.id
    if (grp.has(k)) grp.get(k)!.push(a); else grp.set(k, [a])
  }
  const gs = (g: any[]) => Math.max(...g.map(a => us.get(a.id) || 0))
  const ul = [...grp.values()].sort((a, b) => +(b[0].tur === "coklu") - +(a[0].tur === "coklu") || gs(b) - gs(a))
  const uDot = (a: any) => a.tur === "coklu" ? IC.uygulama : <span className="bdot" style={{ "--bg-b": (BRAND[a.ag] || ["var(--ico)"])[0] } as React.CSSProperties} />
  const uyg = ul.map(g => {
    const on = g.find(a => a.id === M.f.uyg), id = (on || g.reduce((x, a) => (us.get(a.id) || 0) > (us.get(x.id) || 0) ? a : x)).id
    const ad = g.length > 1 ? g.map(a => a.ad.split(" ")[0]).join(" · ") : g[0].ad
    return sat("u" + id, !!on, uDot(g[0]), ad, gs(g), () => {
      const v = M.f.uyg === id ? "" : id; if (v) an("filtre", "uygulama: " + v)
      M.f.uyg = v; M.shown = PAGE; M.sel = null; refresh(); if (v) odak(false)
    }, { al: `${g.map(a => a.ad).join(", ")}: ${fmtAdet(gs(g))} istasyon` })
  })
  // Marka: haritadaki alan; seçililer üstte, sonra istasyon sayısına göre
  const bm = new Map(M.brands); M.f.brands.forEach(b => { if (!bm.has(b)) bm.set(b, 0) })
  const bl = [...bm].sort((x, y) => +M.f.brands.has(y[0]) - +M.f.brands.has(x[0]) || y[1] - x[1] || tr(x[0], y[0]))
  const q = fold((M.mbq || "").trim()); let gorunen = 0
  const br = bl.map(([b, n], i) => {
    const on = M.f.brands.has(b), g = q ? on || fold(b).includes(q) : on || M.mbAll || i < MB_ILK
    if (g) gorunen++
    return sat("m" + b, on, <span className="bdot" style={{ "--bg-b": brandStyle({ known: true, brand: b })![0] } as React.CSSProperties} />, pretty(b), n, () => markaSec(b), { hidden: !g })
  })
  const ara = M.mbAra
  return (
    <Pencere acik={M.filtreAcik} kapat={kapat} className={"fsheet mfs" + (ara ? " ara" : "")} label="Harita filtreleri" ilkOdak="#mfs-ok">
      <div className="fs-h"><span>Harita filtreleri</span>{kapatDugme(kapat, "mfs-x")}</div>
      <div className="fs-b" id="mfs-b" ref={kutu} onScroll={() => closeTip()}>
        {sel && <>{bas("mfs-kh", "Kampanya", sel.st.includes(ALL) ? "Bu kampanya tüm istasyonlarda geçerli; harita kampanyaya göre daralmaz." : "Yalnızca kampanyanın geçerli olduğu istasyonlar gösteriliyor. Kaldırmak için satıra dokun.")}
          <div className="flist" role="group" aria-labelledby="mfs-kh"><button type="button" className="frow" aria-pressed="true" aria-label={`Kampanya filtresi: ${kampAd(sel)}. Kaldır`} onClick={() => kampUygula("")}>
            <span className="fic">{IC[sel.tip === "ag" ? "ag" : sel.tip === "uygulama" ? "uygulama" : "banka"]}</span><span className="fad">{kampAd(sel)}</span><span className="fx" aria-hidden="true">{IC.x}</span></button></div></>}
        {bas("mfs-ah", "Akım türü", "Birden fazlası seçilebilir; hiçbiri seçili değilse hepsi görünür. Çok hızlı DC: 120 kW ve üzeri. Seçimlerinle haritadaki alanda olmayan tür soluk görünür.")}
        <div className="segc" role="group" aria-labelledby="mfs-ah">{sg("ac", "AC", "AC: normal şarj")}{sg("dc", "DC", "DC: hızlı şarj (120 kW altı)")}{sg("hpc", <>DC <small>120 kW+</small></>, "Çok hızlı DC: 120 kW ve üzeri")}</div>
        {bas("mfs-ih", "İndirim", "İstasyon: ağın herkese açık kendi indirimi. Kart: o ağda geçerli banka kartı kampanyası. Uygulama: şarjı bir uygulamadan (ör. Rotawatt) başlatınca bugün geçerli kampanya. Bölüm içinde herhangi biri, bölümler arasında hepsi geçerli olur; sayılar öteki seçimlerine göre, haritadaki alan için.")}
        <div className="flist" role="group" aria-labelledby="mfs-ih">{IND.map(([k, ad, ic]) => sat(k, M.f[k], <U id={ic} />, ad, (M.cnt && M.cnt[k]) || 0, () => indSec(k), { dis: kapali(k, M.f[k]) }))}</div>
        {uyg.length > 0 ? <>{bas("mfs-uh", "Uygulama", "Seçtiğin uygulamayla şarj başlatılabilen istasyonlar kalır. Rotawatt ve Voltla birçok ağda geçer; ağ uygulamaları kendi ağında ve ortak kullanım anlaşması olan ağlarda. Sayılar haritadaki alan için.")}
          <div className="flist" role="group" aria-labelledby="mfs-uh">{uyg}</div></>
          : mFiltreSay() > 0 && <>{bas("mfs-uh", "Uygulama", "")}<p className="fbos">Bu seçimlerle haritadaki alanda uygulama yok.</p></>}
        {CEVRE_VAR && <>{bas("mfs-yh", "Yakınında", "İstasyonun yaklaşık 250 m yakınında olanlar (OpenStreetMap verisi; eksik olabilir). Birden fazlası seçilirse hepsi yakında olmalı. Sayılar haritadaki alan için.")}
          <div className="flist" role="group" aria-labelledby="mfs-yh">{CEVRE.map(([bit, em, ad]) => sat("c" + bit, !!(M.f.cevre & bit), <span className="cve" aria-hidden="true">{em.length === 3 ? <span className={"zlg " + em} /> : em}</span>, ad, (M.cvCnt || {})[bit] || 0, () => cevreSec(bit)))}</div></>}
        {bas("mfs-mh", "Marka", "Haritadaki alanda öteki seçimlerine uyan markalar. Birden fazlası seçilebilir; seçililer üstte durur.")}
        {br.length ? <>
          <div className="mbqw" id="mfs-mw"><U id="s-ara" /><input className="mbq" id="mfs-mq" type="search" placeholder="Marka ara" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" aria-label="Marka ara"
            value={M.mbq} onChange={e => { M.mbq = e.target.value; degisti() }}
            onFocus={e => { M.mbAra = true; degisti(); const b = kutu.current, h = e.currentTarget.parentElement; setTimeout(() => { if (b && h) b.scrollTop = h.offsetTop - 2 }, 50) }}
            onBlur={() => setTimeout(() => { if (document.activeElement?.id !== "mfs-mq") { M.mbAra = false; degisti() } }, 0)} /></div>
          <div className="flist" id="mfs-mc" role="group" aria-labelledby="mfs-mh">{br}
            <button type="button" className="frow fmore" id="mfs-mm" hidden={!!q || M.mbAll || bl.length <= MB_ILK}
              onClick={() => { M.mbAll = true; degisti(); requestAnimationFrame(() => document.querySelectorAll<HTMLElement>("#mfs-mc .frow:not(.fmore)")[MB_ILK]?.focus({ preventScroll: true })) }}>
              <span className="fad">Tümünü göster</span><span className="fn">{fmtAdet(bl.length)}</span><span className="fck" aria-hidden="true" /></button></div>
          <p className="fbos" id="mfs-mn" hidden={!q || gorunen > 0}>Bu alanda bu adla marka yok. Haritayı uzaklaştırıp tekrar dene.</p>
          {ara && <div aria-hidden="true" style={{ height: "60dvh" }} />}
        </> : <p className="fbos">{mFiltreSay() ? "Bu seçimlerle haritadaki alanda marka yok." : "Haritadaki alanda marka yok."}</p>}
        <div className="flist ftek"><div className="frow tg"><label className="fad" htmlFor="m-tum">Tanımsız istasyonları göster</label>{bilgi("Markası bilinmeyen ya da tanınmayan istasyonlar varsayılan olarak gizlenir.", "Tanımsız istasyonlar")}
          <input type="checkbox" role="switch" className="sw" id="m-tum" checked={M.f.tum} onChange={e => tumSec(e.target.checked)} /></div></div>
      </div>
      <div className="fs-f"><button type="button" className="btn" id="mfs-clear" onClick={mTemizle}>Temizle</button>
        <button type="button" className="btn primary" id="mfs-ok" onClick={kapat}>{fmtAdet(M.f.kamp || M.f.q ? M.filtered.length : M.view.length)} istasyonu göster</button></div>
    </Pencere>
  )
}

/* ---------- Yol üstü: sapma sınırı ve rota menüsü ---------- */
function YolMenusu() {
  const kapat = () => { M.yumAcik = false; degisti() }
  return (
    <Pencere acik={M.yumAcik && !!M.yol} kapat={kapat} className="yol yum wk-yol" labelledby="yum-t">
      <div className="yol-bg" onClick={kapat} />
      <div className="yol-k">
        <div className="yol-b" id="yum-t">{M.yol ? M.yol.ad + " yolu" : ""}</div>
        <p className="ysh2">Yoldan en fazla sapma</p>
        <div className="ysk" id="yum-k" role="group" aria-label="Yoldan en fazla sapma">{YOL_KOR.map(m =>
          <button type="button" key={m} className="chip" aria-pressed={M.yolKor === m} onClick={() => { korSec(m, false); kapat() }}>{korAd(m)}</button>)}</div>
        <button type="button" className="btn" onClick={() => yolYenile()}>↻ Yolu buradan yenile</button>
        <button type="button" className="btn" onClick={() => { kapat(); yolKaldir(); E.mfOpen?.focus() }}>Rotayı kapat</button>
      </div>
    </Pencere>
  )
}

/* ---------- Yol tarifi: uygulama seçimi. Android'de "geo:" bağlantısı telefondaki navigasyon uygulamalarını listeler ---------- */
function YolTarifi() {
  const kapat = () => { M.yolTarifiAcik = false; degisti() }
  const s = M.sel ? M.byId.get(M.sel) : null
  const sec: [string, string, ReactNode, string, string, string][] = []
  if (s) {
    const ll = `${s.lat},${s.lon}`, ua = navigator.userAgent, android = /Android/i.test(ua), apple = /iPhone|iPad|iPod|Macintosh/i.test(ua)
    sec.push(["Google Haritalar", "#1A73E8", "G", `https://www.google.com/maps/dir/?api=1&destination=${ll}`, "", "google"])
    if (apple) sec.push(["Apple Haritalar", "#111827", <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" fill="#fff" /></svg>, `https://maps.apple.com/?daddr=${ll}&dirflg=d`, "", "apple"])
    sec.push(["Yandex Navigasyon", "#FC3F1D", "Y", `https://yandex.com.tr/maps/?rtext=~${ll}&rtt=auto`, "", "yandex"])
    if (android) sec.push(["Diğer navigasyon uygulamaları", "#0E7490", "…", `geo:${ll}?q=${ll}(${encodeURIComponent(s.name || s.brand || "Şarj istasyonu")})`, "Telefondaki uygulamalardan seç", "diger"])
  }
  return (
    <Pencere acik={M.yolTarifiAcik && !!s} kapat={kapat} className="yol wk-yol" labelledby="yol-t" ilkOdak="#yol-l a">
      <div className="yol-bg" onClick={kapat} />
      <div className="yol-k"><div className="yol-b" id="yol-t">Hangi uygulamayla gidelim?</div>
        <div id="yol-l">{sec.map(([ad, renk, h, url, alt, k]) =>
          <a key={k} className="dir" href={url} {...(url.startsWith("geo:") ? {} : { target: "_blank", rel: "noopener" })}
            onClick={() => { an("yol_tarifi", s ? pretty(s.brand) || "markasız" : ""); an("yol_uygulama", k); setTimeout(kapat, 0) }}>
            <i style={{ background: renk }} aria-hidden="true">{h}</i><span>{ad}{alt && <small>{alt}</small>}</span></a>)}</div>
        <button type="button" className="btn yol-i" onClick={kapat}>Vazgeç</button></div>
    </Pencere>
  )
}

/* ---------- Konumu kaydet: haritada konum noktasına dokununca (Ev, İşyeri, Okul, adıyla başka yer) ---------- */
function KonumKaydet() {
  const p = M.kaydetAc, [ad, setAd] = useState("")
  const kapat = () => { M.kaydetAc = null; setAd(""); degisti() }
  const var_ = kayitliOku()
  const kaydet = (tur: typeof KTUR[number]["tur"]) => {
    if (!p) return
    const k = kayitliKaydet(tur, { ...p, alt: "" }, ad)
    adresBul(p).then(a => kayitliAdres(k, a))
    kapat(); setMsg(`${k.ad} kaydedildi. Aramada ve rota planlarken en üstte çıkar.`)
  }
  return (
    <Pencere acik={!!p} kapat={kapat} className="yol wk-yol wk-kay" labelledby="kay-t" ilkOdak="#kay-l button">
      <div className="yol-bg" onClick={kapat} />
      <div className="yol-k"><div className="yol-b" id="kay-t">Bu konumu kaydet</div>
        <div id="kay-l">{KTUR.filter(t => t.tur !== "diger").map(t => { const Ik = KAY_IKON[t.tur], eski = var_.find(x => x.tur === t.tur); return (
          <button key={t.tur} type="button" className="dir" onClick={() => kaydet(t.tur)}>
            <i aria-hidden="true"><Ik /></i><span>{t.ad}{eski && <small>Kayıtlı {t.ad.toLocaleLowerCase("tr")} bu konumla değişir</small>}</span></button>) })}
          <form className="kay-d" onSubmit={e => { e.preventDefault(); if (ad.trim()) kaydet("diger") }}>
            <input className="field" placeholder="Başka bir ad (ör. Annem)" aria-label="Başka bir adla kaydet" maxLength={40} value={ad} onChange={e => setAd(e.target.value)} />
            <button type="submit" className="btn primary" disabled={!ad.trim()}>Kaydet</button></form></div>
        <p className="kay-n">Yalnızca bu cihazda saklanır (adres OpenStreetMap üzerinden bulunur). Profilim → Kayıtlı yerlerim'den değiştirebilirsin.</p>
        <button type="button" className="btn yol-i" onClick={kapat}>Vazgeç</button></div>
    </Pencere>
  )
}

/* ---------- Yardım: bu ekrandaki simgeler + alt çubuk ---------- */
const pin = (ek: ReactNode, cls = "") => <span className={"pinb gpin " + cls} style={{ "--bg-b": "#E11D2E", "--fg-b": "#fff" } as React.CSSProperties}><span className="lb">ZES</span>{ek}</span>
const gbtn = (id: string) => <span className="gbtn"><U id={id} /></span>
const YARDIM: [ReactNode, string, string][] = [
  [pin(null), "Şarj istasyonu", "Üzerinde şarj ağının kısa adı yazar, rengi ağa göredir. Dokun: fiyat ve yol tarifi."],
  [pin(<i className="pc ag"><U id="c-uyg" /></i>, "own"), "Herkese uygulama indirimi", "Yeşil telefon rozeti: bu istasyonda şarj ağının uygulamasıyla şarj eden herkese indirim var; fiyat indirimli yazılır."],
  [pin(<i className="pc ag"><U id="c-saat" /></i>, "own"), "Saat bazlı indirim", "Yeşil saat rozeti: indirim belli saatlerde geçerli (ör. gece tarifesi)."],
  [pin(<i className="pc bk"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19" /></svg></i>), "Banka kartı kampanyası", "Sarı kart rozeti: bu ağda geçerli kart kampanyası var."],
  [pin(<i className="pc uy"><U id="c-uyg" /></i>), "Uygulama kampanyası", "Turkuaz telefon rozeti: bugün bu istasyonda bir şarj uygulamasıyla (ör. Rotawatt) ya da koşullu indirim var."],
  [<span className="tag bk gtag"><U id="c-kart" />5</span>, "Listedeki sayı", "Kart simgesinin yanındaki sayı, istasyona dokununca \"Banka kartıyla\" altında listelenen kampanya sayısıdır; telefon simgesininki \"Şarj uygulamasıyla\" altındakileri (ağın kendi indirimleri de burada) sayar. Saat simgesi saat bazlı indirim demektir."],
  [<span className="gline"><U id="c-bilgi" /></span>, "İndirimli fiyat", "Üstü çizili liste fiyatı, yanında indirimli fiyat. Bilgi simgesine dokun: indirimin koşulu."],
  [<span className="gline" aria-hidden="true"><Route /></span>, "Rota planla", "Üstteki kutuda gideceğin yeri ara, “Rota planla”ya dokun: aracını ve şarjını gir, şarj durakları planlansın. Ara durak ekleyebilir, plan haritasındaki küçük yeşil noktalardan istediğin istasyonu durak yapabilirsin."],
  [<span className="gline" aria-hidden="true"><U id="s-yol" /></span>, "Yol üstü", "Üstteki kutuda gideceğin yeri ara, “Yol üstü istasyonlar”a dokun ve yoldan ne kadar sapabileceğini seç: yolun yakınındaki istasyonların tamamı yol sırasıyla listelensin. Rotada konum düğmesi maviyse harita seni izliyor. İstasyonun altındaki simgeler yakınındakileri gösterir: 🛒 market, 🍽️ restoran, ☕ kafe, ⛽ akaryakıt, 🛍️ AVM, 🕌 mescit."],
  [<span className="gnum">12</span>, "Birden çok istasyon", "Dokun, harita yakınlaşsın."],
  [gbtn("s-ac"), "AC şarj", "Haritanın sol altındaki AC düğmesi: normal hızda şarj (Type 2 fişi). Dokun, yalnızca AC istasyonlar kalsın."],
  [gbtn("s-dc"), "DC hızlı şarj", "Hızlı şarj, 120 kW altı (CCS fişi). Dokun, yalnızca bunlar kalsın."],
  [gbtn("s-hpc"), "Çok hızlı DC", "120 kW ve üzeri istasyonlar (şimşekli fiş). AC, DC ve çok hızlı DC birlikte de seçilebilir."],
  [gbtn("s-ara"), "Yer ara", "Adres, yer, il ya da ilçe yaz; sonuca dokun, harita oraya gitsin."],
  [gbtn("s-filtre"), "Filtre", "Kampanyaya, uygulamaya ya da şarj ağına (markaya) göre süz. Seçili kampanya haritanın üstünde çip olarak durur; ✕ ile kaldırılır."],
  [gbtn("s-kart"), "Kart indirimi", "Banka kartı kampanyası geçerli olan istasyonlar."],
  [gbtn("s-uyg"), "Uygulama indirimi", "Bugün bir şarj uygulamasıyla indirim olan istasyonlar."],
  [gbtn("s-konum"), "Konumum", "Haritayı bulunduğun yere getirir. Haritadaki mavi konum noktana dokunursan burayı Ev, İşyeri, Okul ya da istediğin adla kaydedebilirsin; kayıtlı yerler aramada ve rota planlarken en üstte çıkar."],
  [<span className="gbar" />, "İstasyon listesi", "Haritada gördüğün alandaki istasyonlar. Haritayı kaydır ya da yakınlaş, liste değişir."],
]
function Yardim() {
  const kapat = () => { M.yardimAcik = false; degisti() }
  const li = (i: ReactNode, b: string, t: string) => <li key={b}><span className="gi">{i}</span><span><b>{b}</b>{t}</span></li>
  return (
    <Pencere acik={M.yardimAcik} kapat={kapat} className="fsheet wk-yardim" label="Yardım" ilkOdak="#gs-ok">
      <div className="fs-h"><span>Bu ekranda ne var?</span>{kapatDugme(kapat)}</div>
      <div className="fs-b">
        <ul className="guide">{YARDIM.map(([i, b, t]) => li(i, b, t))}</ul>
        <h3>Alt çubuk</h3>
        <ul className="guide">
          {li(<span className="gline"><U id="c-harita" /></span>, "Harita", "Yakınındaki şarj istasyonları ve fiyatları.")}
          {li(<span className="gline"><U id="c-etiket" /></span>, "Kampanyalar", "Banka kartı, şarj ağı ve uygulama kampanyaları.")}
          {li(<span className="gline"><U id="c-kisi" /></span>, "Profilim", "Kartlarını ve şarj uygulamalarını seç.")}
        </ul>
      </div>
      <div className="fs-f"><button type="button" className="btn primary" id="gs-ok" onClick={kapat}>Tamam</button></div>
    </Pencere>
  )
}

/* ---------- Alt pencere: tutamaktan sürükleyerek aç-kapat; dokunmak bir sonraki konuma geçirir ---------- */
const SUR = { on: false, dragged: false }
function useSurukle(sheet: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const sh = sheet.current, v = E.view; if (!sh || !v) return
    let y0 = 0, h0 = 0, moved = false, drag = false, last = 0, lastT = 0, vel = 0, el: HTMLElement | null = null
    // İstasyon detayı tam açılınca haritanın üstünü örter (arama ve süzgeçler gizlenir; kampanyalar tek sayfada görünür)
    const stops = () => { const H = v.clientHeight; return { peek: 64, half: H * .46, full: sh.classList.contains("det") ? H : H * .8 } as Record<Durum, number> }
    // istasyon detayının başlık satırı (.dhead) da tutamak gibi sürüklenir; içindeki düğmelerden başlayan dokunuş düğmeye kalır
    const down = (e: PointerEvent) => {
      const t = e.target as Element, hd = t.closest<HTMLElement>(".handle, .dhead")
      if (genis() || !hd || (hd.classList.contains("dhead") && t.closest("button, a"))) return
      drag = true; moved = false; y0 = last = e.clientY; lastT = performance.now(); vel = 0; h0 = sh.offsetHeight; el = hd
      try { hd.setPointerCapture(e.pointerId) } catch { /* yok */ }
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const dy = e.clientY - y0
      if (!moved && Math.abs(dy) < 6) return
      if (!moved) { moved = true; SUR.on = true; v.classList.add("dragging") }
      const now = performance.now(); vel = (e.clientY - last) / Math.max(1, now - lastT); last = e.clientY; lastT = now
      const st = stops(), h = Math.min(st.full, Math.max(st.peek, h0 - dy))
      v.style.setProperty("--sheet-h", h + "px")
    }
    const end = () => {
      if (!drag) return; drag = false
      if (!moved) return
      const st = stops(), h = sh.offsetHeight, order: Durum[] = ["peek", "half", "full"]
      let target = order.reduce((a, k) => Math.abs(st[k] - h) < Math.abs(st[a] - h) ? k : a, "peek" as Durum)
      if (vel < -0.5) target = order.find(k => st[k] > h + 1) || "full"
      else if (vel > 0.5) target = [...order].reverse().find(k => st[k] < h - 1) || "peek"
      SUR.on = false; v.classList.remove("dragging"); v.style.removeProperty("--sheet-h")
      if (target === "peek") { M.sel = null; M.group = null; onceKiUnut() }
      sheetDurum(target); refresh()
      SUR.dragged = true; setTimeout(() => { SUR.dragged = false }, 50)
      el = null
    }
    sh.addEventListener("pointerdown", down); sh.addEventListener("pointermove", move)
    sh.addEventListener("pointerup", end); sh.addEventListener("pointercancel", end)
    return () => { sh.removeEventListener("pointerdown", down); sh.removeEventListener("pointermove", move); sh.removeEventListener("pointerup", end); sh.removeEventListener("pointercancel", end); void el }
  }, [sheet])
}

function AltPencere() {
  const sheet = useRef<HTMLDivElement>(null), shb = useRef<HTMLDivElement>(null)
  useSurukle(sheet)
  const s = M.sel ? M.byId.get(M.sel) : null
  // Detay açılınca (ya da başka istasyon seçilince) içerik başa döner
  useLayoutEffect(() => { if (shb.current) shb.current.scrollTop = 0 }, [M.sel])   // eslint-disable-line react-hooks/exhaustive-deps
  const geri = () => { detayKapat(); requestAnimationFrame(() => shb.current?.querySelector<HTMLElement>(".stn")?.focus({ preventScroll: true })) }
  return (
    <div className={"sheet" + (s ? " det" : "")} id="sheet" ref={el => { sheet.current = el; E.sheet = el }}>
      <button type="button" className="handle" id="handle" aria-label="Listeyi aç veya kapat" onClick={e => { e.stopPropagation(); if (!SUR.dragged) tutamakTik() }}>
        <span className="bar" /><span className="sh-h" id="sh-h"><ListeBaslik /></span></button>
      {s && <div className="dhead" id="sh-dh"><DetayBaslik s={s} geri={geri} /></div>}
      <Menzil />
      <div className="sh-b" id="sh-b" ref={el => { shb.current = el; E.shb = el }} onScroll={() => closeTip()}>
        {s ? <Detay key={s.id} s0={s} onYol={() => { M.yolTarifiAcik = true; degisti() }} /> : <Liste />}
      </div>
    </div>
  )
}

export function Harita() {
  useSyncExternalStore(abone, surumAl)
  useSyncExternalStore(durumDinle, durumSurum)
  const harita = useRef<HTMLDivElement>(null)
  // İlk ziyarette hızlı kurulum (kartlar → uygulamalar → araç); kapanınca bir daha açılmaz
  const [ob, setOb] = useState(false)
  useEffect(() => { motorYukle().then(() => { if (kurulumGerekli(K)) setOb(true) }) }, [])
  useEffect(() => {
    if (harita.current) { E.map = harita.current; haritaKur(harita.current) }
    // Bağlantıdaki kampanya / istasyon (geri / ileri, elle yazılan adres)
    const hc = () => {
      readHash()
      if (HASH.kamp ? kampBul(HASH.kamp) !== kampSecili() : M.f.kamp) kampUygula(HASH.kamp)
      if (HASH.ist && M.byId.has(HASH.ist) && M.sel !== HASH.ist) selectStation(HASH.ist)
    }
    addEventListener("hashchange", hc)
    // Esc: önce bilgi kutusu, sonra arama sonuçları (pencereleri <dialog> kendisi kapatır)
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return
      if (TIP.b) closeTip(true)
      else if (M.mqr || document.activeElement === E.mq) { const f = document.getElementById("mqr")?.contains(document.activeElement); aramaKapat(); if (f) E.mq?.focus(); else { E.mq?.blur(); M.srch = false; degisti() } }
    }
    const tik = (e: MouseEvent) => {
      const t = e.target as Element
      if (TIP.b && !t.closest("#tip") && !t.closest("[aria-controls=tip]")) closeTip()
      if (M.mqr && !t.closest("#mqr") && !t.closest("#msearch")) aramaKapat()
    }
    const boyut = () => closeTip()
    document.addEventListener("keydown", tus); document.addEventListener("click", tik); addEventListener("resize", boyut)
    // Uygulamayı yükle önerisi
    const bip = (e: Event) => { e.preventDefault(); KUR.evt = e as KurEvt; kurGoster() }
    const kuruldu = () => { an("kurulum", "ana ekrana eklendi"); KUR.acik = false; lsSet("wk.install", "kuruldu"); degisti() }
    addEventListener("beforeinstallprompt", bip); addEventListener("appinstalled", kuruldu)
    const kt = setTimeout(kurGoster, 20000)
    return () => {
      removeEventListener("hashchange", hc); document.removeEventListener("keydown", tus); document.removeEventListener("click", tik); removeEventListener("resize", boyut)
      removeEventListener("beforeinstallprompt", bip); removeEventListener("appinstalled", kuruldu); clearTimeout(kt)
    }
  }, [])
  const n = mFiltreSay()
  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: SEMBOLLER }} />
      <UstCubuk sag={<button type="button" className="wk-ikon ml-auto" id="help" aria-label="Yardım: bu ekranda ne var?" title="Yardım" aria-haspopup="dialog"
        onClick={e => { e.currentTarget.focus({ preventScroll: true }); kapatHepsi(); M.yardimAcik = true; degisti() }}><span aria-hidden="true" className="text-lg font-extrabold">?</span></button>} />
      <BolumCubugu secili="harita" />
      <main className="min-h-0 flex-1">
        <h1 className="sr-only">Elektrikli araç şarj istasyonları haritası</h1>
        <section id="v-harita" className={"view mapview" + (M.srch ? " srch" : "") + (M.sel ? " detay" : "") + (SUR.on ? " dragging" : "")} aria-label="Harita" data-s={M.s} ref={el => { E.view = el }}>
          <div id="map" ref={harita} role="application" aria-label="Şarj istasyonları haritası" />
          <div className="ov mtop">
            <AramaKutusu />
            <button type="button" className={"mbtn" + (n ? " on" : "")} id="mf-open" ref={el => { E.mfOpen = el }} aria-haspopup="dialog" aria-label="Filtreler: akım türü, uygulama, marka" title="Filtreler"
              onClick={e => { e.currentTarget.focus({ preventScroll: true }); filtreAc() }}><U id="s-filtre" /><i id="mf-n" hidden={!n}>{n || ""}</i></button>
          </div>
          <AramaSonuclari />
          <FiltreCipleri />
          <HizliFiltre />
          <button type="button" className={"mbtn ov locbtn" + (M.takip ? " takip" : "") + (M.konumBekle ? " busy" : "")} id="loc" ref={el => { E.loc = el }} aria-label="Konumuma git" title="Konumuma git" onClick={konumDugme}><U id="s-konum" /></button>
          <Ileti />
          <AkimDugmeleri />
          <YukleOneri />
          <Kurulum acik={ob} K={K} kapandi={() => setOb(false)} degisti={() => { if (M.yuklendi) { M.shown = PAGE; refresh() } else degisti() }} />
          <AltPencere />
        </section>
      </main>
      <FiltrePenceresi />
      <YolMenusu />
      <YolTarifi />
      <KonumKaydet />
      <Yardim />
      <GeriBildirimKarti />
      <TipKutu />
    </div>
  )
}
let dsurum = 0
durumDinle(() => { dsurum++ })
const durumSurum = () => dsurum
