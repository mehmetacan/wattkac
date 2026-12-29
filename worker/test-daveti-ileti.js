// Test daveti iletileri: aynı içerikten hem düz metin hem logolu HTML üretilir.
// E-posta programları (Gmail, Outlook) stil dosyası ve flex/grid desteklemez: düzen tabloyla, stiller satır içinde yazılır.
const KATIL = "https://play.google.com/apps/testing/com.wattkac.app"
const MAGAZA = "https://play.google.com/store/apps/details?id=com.wattkac.app"
const LOGO = "https://wattkac.com/logo.png"
const SON = "Bu iletiyi, WattKaç testine katılmak için adresini verdiğin için aldın."
const YAZI = "font-family:'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,Arial,sans-serif"

const ADIMLAR = [
  {
    ad: "Teste katıl",
    acik: "Açılan sayfada “Become a tester” (Test kullanıcısı ol) düğmesine bas.",
    dugme: "Teste katıl",
    url: KATIL,
    uyari:
      "Katıldıktan sonra çıkan “Leave the program” (Programdan çık) düğmesine basma. O düğme geri dönmek için değildir, seni testten çıkarır. Sayfayı kapatıp 2. adıma geç.",
  },
  {
    ad: "Uygulamayı kur",
    acik: "Katıldıktan sonra WattKaç'ı Google Play'den yükle.",
    dugme: "Google Play'de aç",
    url: MAGAZA,
  },
]
const HESAP = "Bağlantıları Android telefonunda, bu iletinin geldiği Google hesabıyla aç."
const SORUN = "Bir sorun görürsen uygulamadaki geri bildirimden yaz."

const ICERIK = {
  davet: {
    konu: "WattKaç Android testine davetlisin",
    baslik: "Android testimize davetlisin",
    giris: "Merhaba, WattKaç'ın Android uygulamasını denemeye gönüllü olduğun için teşekkürler! İki kısa adım kaldı.",
    notlar: [
      "14 gün testte kal",
      `Uygulamayı herkese açabilmemiz için testten en az 14 gün ayrılmaman gerekiyor. Bu sürede arada bir açıp kullan. ${SORUN}`,
    ],
  },
  hatirlatma: {
    konu: "WattKaç testi: küçük bir hatırlatma",
    baslik: "Küçük bir hatırlatma",
    giris:
      "Merhaba, WattKaç testine katıldıysan teşekkürler! Henüz katılmadıysan aşağıdaki iki adımla hemen katılabilirsin.",
    notlar: [
      "Katıldıysan testten ayrılma",
      `Lütfen 14 gün dolana kadar testte kal ve uygulamayı arada bir kullan. ${SORUN}`,
    ],
  },
}

const metinYap = i =>
  [
    i.giris,
    HESAP,
    ...ADIMLAR.map((a, n) => `${n + 1}. ${a.ad}: ${a.acik}\n${a.url}${a.uyari ? `\nDikkat: ${a.uyari}` : ""}`),
    `${i.notlar[0]}: ${i.notlar[1]}`,
    `${SON}\nwattkac.com`,
  ].join("\n\n")

const uyariYap = u =>
  `<p style="margin:14px 0 0;padding:12px 14px;background:#fef2f2;border-radius:10px;font-size:14px;line-height:21px;color:#991b1b"><strong>Dikkat:</strong> ${u}</p>`

const adimYap = (a, n) => `<tr><td style="padding:0 28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:14px"><tr><td style="padding:18px;${YAZI}">
<p style="margin:0 0 4px;font-size:17px;line-height:24px;font-weight:700;color:#0b1220">${n + 1}. ${a.ad}</p>
<p style="margin:0 0 14px;font-size:15px;line-height:22px;color:#475569">${a.acik}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#ffd60a" style="border-radius:10px"><a href="${a.url}" style="display:inline-block;padding:13px 24px;${YAZI};font-size:16px;line-height:20px;font-weight:700;color:#0b1220;text-decoration:none">${a.dugme}</a></td></tr></table>${a.uyari ? uyariYap(a.uyari) : ""}
</td></tr></table></td></tr>`

const htmlYap = i => `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${i.konu}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:520px;border-radius:20px">
<tr><td align="center" style="padding:32px 28px 0;${YAZI}">
<img src="${LOGO}" width="72" height="72" alt="WattKaç" style="display:block;border:0;border-radius:18px">
<p style="margin:12px 0 0;font-size:18px;line-height:24px;font-weight:800;color:#0b1220">WattKaç</p></td></tr>
<tr><td align="center" style="padding:16px 28px 22px;${YAZI}">
<h1 style="margin:0 0 10px;font-size:25px;line-height:32px;font-weight:800;color:#0b1220">${i.baslik}</h1>
<p style="margin:0 0 10px;font-size:16px;line-height:25px;color:#334155">${i.giris}</p>
<p style="margin:0;font-size:15px;line-height:23px;font-weight:700;color:#0b1220">${HESAP}</p></td></tr>
${ADIMLAR.map(adimYap).join("\n")}
<tr><td style="padding:4px 28px 28px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#e6f7f5" style="border-radius:14px"><tr><td style="padding:16px 18px;${YAZI};font-size:15px;line-height:23px;color:#134e4a"><strong>${i.notlar[0]}</strong><br>${i.notlar[1]}</td></tr></table></td></tr>
</table>
<p style="margin:18px 0 0;max-width:460px;${YAZI};font-size:13px;line-height:20px;color:#64748b">${SON}<br><a href="https://wattkac.com" style="color:#475569">wattkac.com</a></p>
</td></tr></table></body></html>`

export const ILETI = Object.fromEntries(
  Object.entries(ICERIK).map(([tur, i]) => [tur, { konu: i.konu, metin: metinYap(i), html: htmlYap(i) }]),
)
