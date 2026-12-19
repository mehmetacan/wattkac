// İstasyonları ayrı iş parçacığından (istasyonIsci.ts) alır: büyük dosyanın çözülmesi ve okunması sayfayı dondurmaz.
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
  isci ??= new Worker(new URL("./istasyonIsci.ts", import.meta.url), {
    type: "module",
  })
  const { port1, port2 } = new MessageChannel()
  isci.postMessage({ yenile } satisfies IsciIstegi, [port2])
  const st: Istasyon[] = []
  return new Promise((tamam, hata) => {
    port1.addEventListener("message", ({ data }: MessageEvent<IsciYaniti>) => {
      if (data.tur === "parca") st.push(...data.st)
      else {
        port1.close()
        if (data.tur === "bitti") tamam({ st, bilgi: data.bilgi })
        else hata(new Error(data.neden))
      }
    })
    port1.start()
  })
}
