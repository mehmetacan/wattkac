// "Kampanyaları biz takip ediyoruz" Reels videosu (1080x1920, 30 fps, sessiz): wattkac.com → Profilim'den istasyon
// (şarj uygulaması/kart) seç → kampanya bildirimlerini aç → isteyen e-postayla giriş yapsın. Ekranlar sitenin gerçek
// etiketleri ve renkleriyle (app/src/profil/*.tsx, app/src/index.css) telefonda canlandırılır; gerçek ekran kaydı değildir.
// Kullanım: node tools/ozel/video/site_takip.mjs <çıktı-klasörü> [kare]
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
import { spawn, execFileSync } from "node:child_process"
const { chromium } = createRequire(import.meta.url)("playwright")

const [cikti, mod] = process.argv.slice(2)
const KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..")
const b64 = (f, m) => `data:${m};base64,` + fs.readFileSync(path.join(KOK, f)).toString("base64")
const LOGO = b64("media/logo/wattkac-yazi-acik-zemin.png", "image/png")
const FONT = ["latin-ext", "latin"]
  .map(s => `@font-face{font-family:PJS;src:url(${b64(`site/fonts/plus-jakarta-sans-${s}-wght-normal.woff2`, "font/woff2")}) format('woff2');font-weight:200 800}`)
  .join("")

export const SAHNE = [
  { ad: "kanca", d: 3.6 },
  { ad: "site", d: 5 },
  { ad: "istasyon", d: 6.8 },
  { ad: "bildirim", d: 6 },
  { ad: "eposta", d: 6.6 },
  { ad: "kapanis", d: 3.8 },
]

// Site renkleri (app/src/index.css): sarı #ffc72c, mürekkep #211e19, soluk #f5f3ee / #77716a, vurgu #fff3cf
const CSS = `${FONT}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1920px;overflow:hidden;font-family:PJS,sans-serif;color:#211e19}
body{background:radial-gradient(900px 620px at 50% -6%,rgba(255,199,44,.30),transparent 70%),radial-gradient(800px 700px at 0% 100%,rgba(14,116,144,.08),transparent 70%),#FAF8F3}
.sc{position:absolute;inset:0;opacity:0}
.top{position:absolute;top:96px;left:0;right:0;display:flex;justify-content:center;z-index:5}.top img{height:58px}
.cap{position:absolute;top:200px;left:60px;right:60px;text-align:center}
.adim{display:inline-flex;align-items:center;gap:14px;background:#211e19;color:#fff;border-radius:999px;font-weight:800;font-size:30px;padding:10px 28px 10px 12px}
.adim b{display:inline-grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#ffc72c;color:#211e19;font-size:28px}
.cap h2{margin-top:22px;font-size:58px;font-weight:800;letter-spacing:-1.5px;line-height:1.12}
.y{background:#ffc72c;border-radius:16px;padding:0 14px 6px}
/* telefon */
.tel{position:absolute;left:170px;top:470px;width:740px;height:1360px;border-radius:84px;background:#211e19;padding:20px;box-shadow:0 40px 90px rgba(33,30,25,.28)}
.ekran{position:relative;width:100%;height:100%;border-radius:66px;overflow:hidden;background:#fff}
.cent{position:absolute;top:18px;left:50%;width:190px;height:44px;margin-left:-95px;border-radius:24px;background:#211e19;z-index:9}
.adres{position:absolute;top:80px;left:26px;right:26px;height:72px;border-radius:24px;background:#f5f3ee;display:flex;align-items:center;gap:14px;padding:0 24px;font-size:30px;font-weight:700;color:#211e19}
.adres .imlec{width:3px;height:36px;background:#211e19;margin-left:-8px}
.ic{position:absolute;top:172px;left:0;right:0;bottom:0;padding:10px 30px;background:#FAF8F3}
.sb{display:flex;align-items:center;justify-content:space-between;margin:6px 4px 20px}
.sb h3{font-size:44px;font-weight:800;letter-spacing:-1px}
.kont{font-size:22px;font-weight:800;background:#E3F6EC;color:#0F7A45;border-radius:999px;padding:8px 18px}
.kk{background:#fff;border:2px solid #ECE8DF;border-radius:30px;padding:22px 24px;margin-bottom:18px;display:flex;align-items:center;gap:20px;box-shadow:0 6px 18px rgba(33,30,25,.05)}
.kk .lg{width:84px;height:84px;border-radius:22px;display:grid;place-items:center;font-weight:800;font-size:26px;color:#fff;flex:none}
.kk .t1{font-size:30px;font-weight:800;line-height:1.15}.kk .t2{font-size:23px;font-weight:600;color:#77716a;margin-top:4px}
.kk .oran{margin-left:auto;font-size:34px;font-weight:800;background:#fff3cf;border-radius:16px;padding:6px 14px;white-space:nowrap}
.yeni{font-size:19px;font-weight:800;background:#ffc72c;border-radius:10px;padding:2px 10px;margin-left:8px;vertical-align:4px}
.ph1{font-size:52px;font-weight:800;letter-spacing:-1.2px;margin:6px 4px 22px}
.sec{background:#fff;border:2px solid #ECE8DF;border-radius:30px;margin-bottom:20px;overflow:hidden}
.pr{display:flex;align-items:center;gap:20px;padding:26px 26px;border-bottom:2px solid #F2EFE8}.pr:last-child{border-bottom:0}
.pr .ik{width:60px;height:60px;border-radius:18px;background:#fff3cf;display:grid;place-items:center;flex:none}
.pr .ad{font-size:30px;font-weight:800}.pr .pv{font-size:24px;font-weight:600;color:#77716a;margin-top:2px}
.pr .ok{margin-left:auto;color:#B5AEA3;font-size:40px;font-weight:800}
.pn{font-size:21px;font-weight:800;background:#E3F6EC;color:#0F7A45;border-radius:999px;padding:5px 14px;margin-left:auto}
.alt{position:absolute;left:0;right:0;bottom:0;height:900px;background:#fff;border-radius:44px 44px 0 0;box-shadow:0 -20px 60px rgba(33,30,25,.18);padding:30px 34px;transform:translateY(105%)}
.alt .tut{width:90px;height:10px;border-radius:5px;background:#E2DDD3;margin:0 auto 26px}
.alt h4{font-size:38px;font-weight:800;margin-bottom:8px}.alt p{font-size:24px;color:#77716a;font-weight:600;margin-bottom:20px;line-height:1.35}
.sat{display:flex;align-items:center;gap:20px;padding:20px 8px;border-bottom:2px solid #F2EFE8;font-size:31px;font-weight:700}
.kut{width:48px;height:48px;border-radius:14px;border:3px solid #CFC8BC;display:grid;place-items:center;flex:none;background:#fff}
.kut.on{background:#ffc72c;border-color:#ffc72c}
.kut svg{opacity:0}.kut.on svg{opacity:1}
.sat .ag{margin-left:auto;font-size:22px;color:#77716a;font-weight:700}
.btn{font:inherit;font-size:28px;font-weight:800;border-radius:18px;padding:16px 30px;border:2px solid #E2DDD3;background:#fff;color:#211e19}
.btn.pri{background:#ffc72c;border-color:#ffc72c}
.rowsec{display:flex;align-items:center;gap:20px;padding:28px 26px}
.rowsec.on{background:#fff8e1}
.rowsec p{flex:1;font-size:30px;font-weight:800}
.rowsec small{display:block;font-size:22px;font-weight:600;color:#77716a;margin-top:6px;line-height:1.3}
.bnr{position:absolute;top:76px;left:22px;right:22px;background:rgba(255,255,255,.97);border-radius:34px;box-shadow:0 18px 50px rgba(33,30,25,.25);padding:22px 24px;display:flex;gap:18px;z-index:8;transform:translateY(-220%)}
.bnr .bi{width:70px;height:70px;border-radius:18px;background:#ffc72c;display:grid;place-items:center;flex:none;font-size:40px}
.bnr .b1{font-size:23px;font-weight:800;color:#77716a}.bnr .b2{font-size:28px;font-weight:800;margin-top:4px;line-height:1.2}
.hs-d{display:flex;flex-direction:column;gap:16px;padding:6px 26px 28px}
.gbtn,.pbtn{display:flex;align-items:center;justify-content:center;gap:16px;font-size:29px;font-weight:800;border-radius:20px;padding:22px;border:2px solid #E2DDD3;background:#fff}
.inp{border:2px solid #E2DDD3;border-radius:18px;padding:20px 22px;font-size:29px;font-weight:600;margin:6px 0 18px;min-height:74px}
.tik{position:absolute;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;background:rgba(255,199,44,.45);border:5px solid rgba(255,199,44,.95);opacity:0;z-index:7;pointer-events:none}
.mrk{display:flex;align-items:center;gap:18px;font-size:29px;font-weight:800;padding:24px 26px;background:#fff8e1;border-radius:22px;margin:0 26px 20px}
.h1{font-size:96px;font-weight:800;letter-spacing:-3px;line-height:1.05}
.p{font-size:42px;font-weight:600;color:#4b463f;line-height:1.4}
.mid{position:absolute;left:70px;right:70px;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:160px 0 300px}
`
const TIK = `<svg viewBox="0 0 24 24" width="32" height="32"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#211e19" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
const ZIL = `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" fill="none" stroke="#211e19" stroke-width="2.2" stroke-linejoin="round"/></svg>`
const KART = `<svg viewBox="0 0 24 24" width="34" height="34"><rect x="3" y="6" width="18" height="12" rx="2.5" fill="none" stroke="#211e19" stroke-width="2.2"/><path d="M3 10h18" stroke="#211e19" stroke-width="2.2"/></svg>`
const UYG = `<svg viewBox="0 0 24 24" width="34" height="34"><rect x="7" y="3" width="10" height="18" rx="2.5" fill="none" stroke="#211e19" stroke-width="2.2"/><path d="M12.6 8 10.5 12.2h3l-2.1 4.2" fill="none" stroke="#211e19" stroke-width="2" stroke-linejoin="round"/></svg>`
const POSTA = `<svg viewBox="0 0 24 24" width="36" height="36"><rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="#211e19" stroke-width="2.2"/><path d="m4 7 8 6 8-6" fill="none" stroke="#211e19" stroke-width="2.2"/></svg>`
const G = `<svg viewBox="0 0 48 48" width="38" height="38"><path fill="#4285F4" d="M43.6 24.5c0-1.6-.1-2.8-.4-4.1H24v7.5h11.2c-.2 1.9-1.5 4.8-4.3 6.7l6.6 5.1c3.9-3.6 6.1-8.9 6.1-15.2z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.5-11.4-8.3l-6.8 5.3C9.2 39.7 16 44 24 44z"/><path fill="#FBBC05" d="M12.6 27.7c-.4-1.2-.7-2.5-.7-3.7s.3-2.6.7-3.7l-6.8-5.3C4.4 17.8 3.6 20.8 3.6 24s.8 6.2 2.2 9z"/><path fill="#EA4335" d="M24 11.9c3.8 0 6.4 1.6 7.9 3l5.8-5.7C34.1 5.9 29.5 4 24 4 16 4 9.2 8.3 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg>`

const tel = (icerik, ek = "") => `<div class="tel"><div class="ekran"><div class="cent"></div>${icerik}</div>${ek}</div>`
const adres = (yazi, id = "") => `<div class="adres"><svg viewBox="0 0 24 24" width="28" height="28"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="#77716a" stroke-width="2.2"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#77716a" stroke-width="2.2"/></svg><span ${id}>${yazi}</span><i class="imlec"></i></div>`
const cap = (n, metin) => `<div class="cap"><span class="adim"><b>${n}</b>${n === "✓" ? "İsteğe bağlı" : "Adım " + n}</span><h2>${metin}</h2></div>`
const kk = (renk, kisa, t1, t2, oran, yeni = false) =>
  `<div class="kk"><div class="lg" style="background:${renk}">${kisa}</div><div><div class="t1">${t1}${yeni ? '<span class="yeni">Yeni</span>' : ""}</div><div class="t2">${t2}</div></div><div class="oran">${oran}</div></div>`

const KAMPANYALAR = `<div class="sb"><h3>Kampanyalar</h3><span class="kont">✓ Bugün kontrol edildi</span></div>
  ${kk("#0E7490", "ROTA", "Rotawatt", "Her salı · 25 ağda", "%20")}
  ${kk("#1A5C3A", "OTO", "Otopriz", "Seçili istasyonlarda · 31 Aralık", "%30")}
  ${kk("#0408D4", "CS", "ChargeSquare × Zeplin", "Her pazar · 31 Ocak", "%25", true)}
  ${kk("#E2231A", "PŞ", "Powerşarj", "Yıl sonuna kadar", "DC 10,90")}
  ${kk("#00A651", "WAT", "WAT Mobilite", "Her salı · 29 Aralık", "%10")}`

const S = [
  // 0 kanca
  `<div class="sc"><div class="mid"><div class="p" style="margin-bottom:34px">Şarj kampanyalarını tek tek mi takip ediyorsun?</div><div class="h1">Bırak,<br><span class="y">biz takip</span><br>edelim.</div><div class="p" style="margin-top:40px">Bankalar, şarj ağları ve uygulamalar:<br>her gün resmi kaynaklardan.</div></div></div>`,
  // 1 site
  `<div class="sc">${cap(1, "<span class='y'>wattkac.com</span>'a gir")}${tel(`${adres('<span id="yaz"></span>')}<div class="ic" id="kl" style="opacity:0">${KAMPANYALAR}</div>`)}</div>`,
  // 2 istasyon seç
  `<div class="sc">${cap(2, "Profilim'den şarj ettiğin <span class='y'>istasyonları</span> seç")}${tel(`${adres("wattkac.com/profil")}<div class="ic"><div class="ph1">Profilim</div>
    <div class="sec"><div class="pr"><div class="ik">${KART}</div><div><div class="ad">Kartlarım</div><div class="pv">Garanti Bonus</div></div><span class="ok">›</span></div>
    <div class="pr" id="uygsat"><div class="ik">${UYG}</div><div><div class="ad">Şarj uygulamalarım</div><div class="pv" id="secli">Seçilmedi</div></div><span class="pn" id="pnag" style="opacity:0">18 ağ</span><span class="ok">›</span></div></div>
    <div class="sec"><div class="rowsec"><div class="ik" style="width:60px;height:60px;border-radius:18px;background:#fff3cf;display:grid;place-items:center">${ZIL}</div><p>Kampanya bildirimleri</p><button class="btn pri">Aç</button></div></div></div>
    <div class="alt" id="alt"><div class="tut"></div><h4>Şarj uygulamalarım</h4><p>Seçtiğin uygulamanın ağlarındaki kampanyaları gösteririz.</p>
      ${[["ZES", "1 ağ"], ["Trugo", "4 ağ"], ["Rotawatt", "25 ağ"], ["Otopriz", "1 ağ"], ["Eşarj", "1 ağ"]].map(([a, g], i) => `<div class="sat"><span class="kut" id="k${i}">${TIK}</span>${a}<span class="ag">${g}</span></div>`).join("")}
    </div><div class="tik" id="t2"></div>`)}</div>`,
  // 3 bildirim
  `<div class="sc">${cap(3, "<span class='y'>Kampanya bildirimlerini</span> aç")}${tel(`${adres("wattkac.com/profil")}<div class="ic"><div class="ph1">Profilim</div>
    <div class="sec"><div class="pr"><div class="ik">${KART}</div><div><div class="ad">Kartlarım</div><div class="pv">Garanti Bonus</div></div><span class="ok">›</span></div>
    <div class="pr"><div class="ik">${UYG}</div><div><div class="ad">Şarj uygulamalarım</div><div class="pv">ZES, Trugo, Rotawatt</div></div><span class="pn">18 ağ</span><span class="ok">›</span></div></div>
    <div class="sec"><div class="rowsec" id="bil"><div class="ik" style="width:60px;height:60px;border-radius:18px;background:#fff3cf;display:grid;place-items:center;flex:none">${ZIL}</div><p><span id="bilt">Kampanya bildirimleri</span><small>Sana uyan yeni kampanya çıkınca bildirim gelsin. Günde en fazla bir bildirim.</small></p><button class="btn pri" id="bilb">Aç</button></div></div></div>
    <div class="bnr" id="bnr"><div class="bi">⚡</div><div><div class="b1">WattKaç · şimdi</div><div class="b2">Sana uyan yeni kampanya: Rotawatt'ta her salı %20 indirim</div></div></div>
    <div class="tik" id="t3"></div>`)}</div>`,
  // 4 e-posta
  `<div class="sc">${cap("✓", "E-postayla almak için <span class='y'>giriş yap</span>")}${tel(`${adres("wattkac.com/profil")}<div class="ic"><div class="ph1">Profilim</div>
    <div class="sec" id="hs1"><div style="padding:26px 26px 14px;font-size:34px;font-weight:800">WattKaç hesabın</div><div class="hs-d"><div class="gbtn">${G} Google ile giriş yap</div><div class="pbtn" id="pbtn">${POSTA} E-posta ile kayıt ol</div></div></div>
    <div class="sec" id="hs2" style="display:none"><div style="padding:26px 26px 14px;font-size:34px;font-weight:800">Hesabım</div><div style="padding:0 26px 18px;font-size:26px;font-weight:700;color:#77716a">ornek@eposta.com</div>
      <div class="mrk"><span class="kut" id="ek">${TIK}</span>Kampanyaları e-posta ile almak istiyorum</div></div></div>
    <div class="alt" id="alt4" style="height:640px"><div class="tut"></div><h4>E-posta ile kayıt ol</h4><p>Şifre gerekmez, adresine kod göndeririz.</p>
      <div style="font-size:24px;font-weight:800;color:#77716a">E-posta adresin</div><div class="inp" id="einp"></div><button class="btn pri" style="width:100%">Kod gönder</button></div>
    <div class="tik" id="t4"></div>`)}</div>`,
  // 5 kapanış
  `<div class="sc"><div class="mid"><div class="h1" style="font-size:84px">Kampanyaları<br><span class="y">biz takip edelim</span><br>sen şarj et.</div><div style="margin-top:60px;font-size:64px;font-weight:800;letter-spacing:-1px">wattkac.com</div><div class="p" style="margin-top:18px">Bildirimi aç, hiçbir indirimi kaçırma ⚡</div></div></div>`,
]

const JS = `
const D=${JSON.stringify(SAHNE.map(s => s.d))};
const sc=[...document.querySelectorAll('.sc')];
const cl=x=>Math.max(0,Math.min(1,x)), eo=x=>1-Math.pow(1-cl(x),3), q=(t,a,d)=>eo((t-a)/d);
const $=id=>document.getElementById(id);
function tik(el,t,a,x,y){ if(!el)return; const k=(t-a)/0.5; el.style.left=x+'px'; el.style.top=y+'px';
  if(k<0||k>1){el.style.opacity=0;return} el.style.opacity=(1-k)*0.9; el.style.transform='scale('+(0.5+0.7*k)+')'; }
function giris(el,t,ilk){ const o=q(t,0,0.45), c=t>D[el.i]-0.35?1-cl((t-(D[el.i]-0.35))/0.35):1; return Math.min(o,c); }
window.setT=(i,t)=>{
  sc.forEach((s,j)=>{s.style.opacity=j===i?1:0});
  const s=sc[i]; const fade=Math.min(q(t,0,0.4), t>D[i]-0.3?1-cl((t-(D[i]-0.3))/0.3):1);
  s.style.opacity=fade;
  const cp=s.querySelector('.cap'); if(cp){cp.style.transform='translateY('+(30*(1-q(t,0.05,0.5)))+'px)';}
  const tl=s.querySelector('.tel'); if(tl){tl.style.transform='translateY('+(80*(1-q(t,0.1,0.6)))+'px)';}
  if(i===0){ s.querySelectorAll('.mid>*').forEach((e,k)=>{const a=q(t,0.2+k*0.5,0.5);e.style.opacity=a;e.style.transform='translateY('+(40*(1-a))+'px)'}); }
  if(i===1){ const url='wattkac.com'; const n=Math.round(url.length*cl((t-0.7)/1.1)); $('yaz').textContent=url.slice(0,n);
    const a=q(t,2.1,0.5); $('kl').style.opacity=a; $('kl').style.transform='translateY('+(40*(1-a))+'px)';
    s.querySelectorAll('.kk').forEach((e,k)=>{const b=q(t,2.2+k*0.18,0.4);e.style.opacity=b;e.style.transform='translateY('+(30*(1-b))+'px)'}); }
  if(i===2){ tik($('t2'),t,0.9,560,438);
    const up=q(t,1.2,0.5)-q(t,5.2,0.5); $('alt').style.transform='translateY('+(105*(1-up))+'%)';
    const sec=[0,1,2]; sec.forEach((k,j)=>{ $('k'+k).classList.toggle('on', t>2.0+j*0.7); });
    [0,1,2].forEach(j=>tik(s.querySelectorAll('.tik')[0],t,99,0,0));
    const tt=[2.0,2.7,3.4]; const ys=[352,452,552]; let a=-1; tt.forEach((x,j)=>{if(t>=x&&t<x+0.5)a=j});
    if(a>=0) tik($('t2'),t,tt[a],100,ys[a]+800-180); else if(!(t>=0.9&&t<1.4)) $('t2').style.opacity=0;
    const done=t>5.4; $('secli').textContent=done?'ZES, Trugo, Rotawatt':'Seçilmedi'; $('secli').style.color=done?'#211e19':'#77716a';
    $('pnag').style.opacity=q(t,5.5,0.4); }
  if(i===3){ const on=t>1.6; tik($('t3'),t,1.1,600,628);
    $('bil').classList.toggle('on',on); $('bilt').textContent=on?'Bildirimler açık':'Kampanya bildirimleri';
    $('bilb').textContent=on?'Kapat':'Aç'; $('bilb').className=on?'btn':'btn pri';
    const b=q(t,2.8,0.55); $('bnr').style.transform='translateY('+(-220*(1-b))+'%)'; }
  if(i===4){ tik($('t4'),t,0.9,350,540);
    const up=q(t,1.2,0.45)-q(t,3.9,0.45); $('alt4').style.transform='translateY('+(105*(1-up))+'%)';
    const m='ornek@eposta.com'; $('einp').textContent=m.slice(0,Math.round(m.length*cl((t-1.8)/1.3)));
    const ic=t>4.0; $('hs1').style.display=ic?'none':''; $('hs2').style.display=ic?'':'none';
    if(t>=3.4&&t<3.9) tik($('t4'),t,3.4,350,1020); if(t>=4.6) tik($('t4'),t,4.6,90,476);
    $('ek').classList.toggle('on',t>5.0); }
  if(i===5){ s.querySelectorAll('.mid>*').forEach((e,k)=>{const a=q(t,0.15+k*0.45,0.5);e.style.opacity=a;e.style.transform='translateY('+(40*(1-a))+'px)'}); }
};`
const HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="top"><img src="${LOGO}"></div>${S.join("")}<script>${JS}</script></body></html>`

const FPS = 30
const b = await chromium.launch()
fs.mkdirSync(cikti, { recursive: true })
async function sayfa() {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } })
  await p.setContent(HTML, { waitUntil: "load" })
  await p.evaluate(() => document.fonts.ready)
  return p
}

if (mod === "kare") {
  const p = await sayfa()
  const anlar = { kanca: [3], site: [1.4, 4.2], istasyon: [1.0, 3.8, 6.2], bildirim: [1.2, 4.5], eposta: [2.6, 5.6], kapanis: [3.2] }
  for (const [i, s] of SAHNE.entries())
    for (const t of anlar[s.ad]) {
      await p.evaluate(([i, t]) => setT(i, t), [i, t])
      await p.screenshot({ path: path.join(cikti, `kare_${i}_${s.ad}_${t}.png`) })
    }
  await b.close()
  process.exit(0)
}

async function sahne(i) {
  const p = await sayfa(),
    s = SAHNE[i],
    n = Math.round(s.d * FPS)
  const gec = path.join(cikti, `.s${i}.tmp.mp4`),
    son = path.join(cikti, `s${i}.mp4`)
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FPS), gec], { stdio: ["pipe", "inherit", "inherit"] })
  for (let f = 0; f < n; f++) {
    await p.evaluate(([i, t]) => setT(i, t), [i, f / FPS])
    const buf = await p.screenshot({ type: "jpeg", quality: 92 })
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r))
  }
  ff.stdin.end()
  await new Promise((r, j) => ff.on("close", c => (c === 0 ? r() : j(new Error("ffmpeg " + c)))))
  fs.renameSync(gec, son)
  await p.close()
  console.log("sahne", i, s.ad, "tamam")
}
const sira = SAHNE.map((_, i) => i)
await Promise.all(Array.from({ length: 2 }, async () => { while (sira.length) await sahne(sira.shift()) }))
await b.close()
fs.writeFileSync(path.join(cikti, "liste.txt"), SAHNE.map((_, i) => `file 's${i}.mp4'`).join("\n"))
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(cikti, "liste.txt"), "-c", "copy", path.join(cikti, "site_takip.mp4")])
console.log("bitti", path.join(cikti, "site_takip.mp4"))
