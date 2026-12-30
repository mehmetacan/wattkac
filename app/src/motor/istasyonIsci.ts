// İstasyon dosyası ana iş parçacığı dışında okunur (Web Worker): indirme, JSON çözme, kayıtların okunması ve
// birleştirilmesi. Sonuç saklanır; her istek kendi kanalından (MessagePort) parça parça yanıtlanır.
import { istasyonlariOku, type Etiketler, type IstasyonDosyasi } from "./istasyon"
import { agDesenleri, markaBul } from "./kampanya/eslestirme"
import { kampanyalariDuzlestir } from "./kampanya/kural"
import type { KampanyaDosyasi } from "./kampanya/tipler"
import type { IsciIstegi, IsciYaniti, IstasyonBilgisi } from "./istasyonAl"

/** Ana iş parçacığına bir iletide gönderilen istasyon sayısı: her ileti kısa bir görevde açılır. */
const PARCA = 1000

/** Marka eşleştirmesi (kampanya motorundaki brandOf ile aynı desenler): yalnızca kampanyalar.json'a bağlıdır. */
async function markaBulucu(kamp: Promise<KampanyaDosyasi | null>) {
  const veri = (await kamp) || {
    bankalar: [],
    istasyonlar: [],
    uygulamalar: [],
  }
  const desenler = agDesenleri(
    (veri.istasyonlar || []).map(s => s.name),
    kampanyalariDuzlestir(veri),
  )
  return (t: Etiketler) => markaBul(desenler, t)
}

async function oku(yenile: boolean, kamp: Promise<KampanyaDosyasi | null>) {
  const [r, marka] = await Promise.all([
    fetch("/istasyonlar.json", { cache: yenile ? "reload" : "default" }),
    markaBulucu(kamp),
  ])
  if (!r.ok) throw new Error("HTTP " + r.status)
  const dosya = (await r.json()) as IstasyonDosyasi | null
  if (!dosya?.istasyonlar?.length) throw new Error("boş dosya")
  const { istasyonlar: _, ...bilgi } = dosya
  return { st: istasyonlariOku(dosya, marka), bilgi: bilgi satisfies IstasyonBilgisi }
}

let sonuc: ReturnType<typeof oku> | null = null

const neden = (e: unknown) =>
  e instanceof Error && e.message.startsWith("HTTP") ? e.message : (e as Error)?.name || "hata"

async function yanitla(istek: IsciIstegi, kanal: MessagePort) {
  // Kanal (MessagePort) aynı sayfaya bağlıdır: hedef köken yoktur, aktarılacak nesne de yoktur
  const gonder = (y: IsciYaniti) => kanal.postMessage(y, { transfer: [] })
  const kamp = new Promise<KampanyaDosyasi | null>(ok => {
    kanal.addEventListener("message", (e: MessageEvent<KampanyaDosyasi | null>) => ok(e.data), { once: true })
    kanal.start()
  })
  if (istek.yenile) sonuc = null
  sonuc ??= oku(istek.yenile, kamp)
  try {
    const { st, bilgi } = await sonuc
    for (let i = 0; i < st.length; i += PARCA) gonder({ tur: "parca", st: st.slice(i, i + PARCA) })
    gonder({ tur: "bitti", bilgi })
  } catch (e) {
    sonuc = null
    gonder({ tur: "hata", neden: neden(e) })
  }
}

addEventListener("message", (e: MessageEvent<IsciIstegi>) => {
  const kanal = e.ports[0]
  if (kanal) void yanitla(e.data, kanal)
})
