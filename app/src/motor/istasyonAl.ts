// İstasyonları ayrı iş parçacığından (istasyonIsci.ts) alır: büyük dosyanın çözülmesi ve okunması sayfayı dondurmaz.
import { motorDosyalari } from "@/lib/veri"
import type { Istasyon, IstasyonDosyasi } from "./istasyon"

/** Dosyanın istasyon listesi dışındaki bilgileri (resmi kaynakların çekildiği tarih, seçili istasyonlu ağlar). */
export type IstasyonBilgisi = Omit<IstasyonDosyasi, "istasyonlar">
export type IsciIstegi = { yenile: boolean }
export type IsciYaniti =
  { tur: "parca"; st: Istasyon[] } | { tur: "bitti"; bilgi: IstasyonBilgisi } | { tur: "hata"; neden: string }

let isci: Worker | null = null

/**
 * Okunmuş istasyonlar; her çağrıda yeni nesneler gelir (bölümler istasyona kendi alanlarını yazar). İş parçacığı
 * sonucu saklar: ikinci çağrıda dosya yeniden indirilip okunmaz. yenile: tarayıcı önbelleği atlanır (yeniden deneme).
 */
export function istasyonlariAl(yenile = false): Promise<{ st: Istasyon[]; bilgi: IstasyonBilgisi }> {
  const w = (isci ??= new Worker(new URL("./istasyonIsci.ts", import.meta.url), {
    type: "module",
  }))
  const { port1, port2 } = new MessageChannel()
  const st: Istasyon[] = []
  return new Promise((tamam, hata) => {
    const bitir = () => {
      port1.close()
      w.removeEventListener("error", onErr)
    }
    const onErr = (e: ErrorEvent) => {
      bitir()
      if (isci === w) {
        w.terminate()
        isci = null
      }
      hata(new Error(e.message || "isci"))
    }
    w.addEventListener("error", onErr)
    port1.addEventListener("message", ({ data }: MessageEvent<IsciYaniti>) => {
      if (data.tur === "parca") st.push(...data.st)
      else {
        bitir()
        if (data.tur === "bitti") tamam({ st, bilgi: data.bilgi })
        else hata(new Error(data.neden))
      }
    })
    port1.start()
    w.postMessage({ yenile } satisfies IsciIstegi, [port2])
    // Kampanya dosyası sayfada zaten iner; iş parçacığı yeniden indirmez, buradan alır
    void motorDosyalari().then(d => port1.postMessage(d.kamp))
  })
}
