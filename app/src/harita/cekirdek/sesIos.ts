// iPhone / iPad'de sesle söyleme. iOS 27'de Safari'nin ses tanıması uygulama açıldıktan sonra bir kez çalışıyor, sonraki
// dinlemeler hiçbir şey duymuyor (WebKit hatası 321436). Aynı kayıtta iki geliştiricinin cihazda doğruladığı yol burada
// uygulanır: her dinlemeden önce telefon kısa bir söz söyler, dinleme hiç yarıda kesilmez, kendi biter.
// WebKit düzelince bu dosya kaldırılır.
import type { Tanima, TanimaSinifi } from "./ses"

/** Telefonun sözü bu sürede bitmezse beklenmeden dinlemeye geçilir. */
export const SOZ_MS = 3000
/** Bu kadar süre hiç söz duyulmazsa dinleme biter. */
export const SESSIZ_MS = 8000
/** Bırakılan dinleme bu sürede kendi bitmezse kesilir: mikrofon açık kalmasın. */
export const KES_MS = 10_000

type Dinleyici = Parameters<Tanima["addEventListener"]>[1]
type Olay = Parameters<Dinleyici>[0]

/** iOS 27 ve sonrası; sürümü okunamayan iOS tarayıcıları (ör. Chrome) da aynı motoru kullanır. */
export function sagirKalir(ua: string, ios: boolean) {
  const surum = /Version\/(\d+)/.exec(ua)?.[1]
  return ios && (!surum || Number(surum) >= 27)
}

/** Telefon "Dinliyorum" der; bitince (ya da süre dolunca) haber verir. Dokunuşla aynı anda çağrılmalıdır. */
function dinliyorumDe(bitince: () => void) {
  const soz = new SpeechSynthesisUtterance("Dinliyorum")
  soz.lang = "tr-TR"
  const son = new AbortController()
  const bitir = () => {
    son.abort()
    clearTimeout(zaman)
    bitince()
  }
  const zaman = setTimeout(() => {
    bitir()
    // Takılan söz sıradakileri de bekletir
    speechSynthesis.cancel()
  }, SOZ_MS)
  for (const tur of ["end", "error"]) soz.addEventListener(tur, bitir, son)
  speechSynthesis.speak(soz)
}

/** Gerçek dinleme sürüyor mu: üst üste açılan dinleme öncekini keser, bu yüzden bitmesi beklenir. */
let suruyor = false
let sirada: (() => void) | null = null

/** Tarayıcının ses tanıması aynı arayüzle. `stop` ve `abort` yalnızca haber vermeyi bitirir, dinlemeyi kesmez. */
class IosTanima implements Tanima {
  readonly tek = true
  lang = ""
  interimResults = false
  private readonly asil: Tanima
  /** Olay türü başına tek dinleyici. */
  private readonly dinleyen = new Map<string, Dinleyici>()
  private birakildi = false
  private acik = false
  private zaman: ReturnType<typeof setTimeout> | undefined
  constructor(asil: Tanima) {
    this.asil = asil
  }
  addEventListener(tur: string, f: Dinleyici) {
    this.dinleyen.set(tur, f)
  }
  start() {
    const hazirla = () => this.birakildi || dinliyorumDe(() => this.birakildi || this.dinle())
    if (suruyor) sirada = hazirla
    else hazirla()
  }
  stop() {
    this.birak("")
  }
  abort() {
    this.birak("")
  }

  private ver(tur: string, e: Olay) {
    if (!this.birakildi) this.dinleyen.get(tur)?.(e)
  }
  /** Haber verme biter; süren dinleme kendi biter, uzarsa kesilir. */
  private birak(error: string) {
    if (this.birakildi) return
    if (error) this.ver("error", { results: [], error })
    this.ver("end", { results: [], error })
    this.birakildi = true
    this.kur(KES_MS, () => {
      this.asil.abort()
      this.bitti()
    })
  }
  private kur(ms: number, f: () => void) {
    clearTimeout(this.zaman)
    if (this.acik) this.zaman = setTimeout(f, ms)
  }
  /** Yeni söz gelmezse dinleme bırakılır. */
  private bekle(hata: string) {
    if (!this.birakildi) this.kur(SESSIZ_MS, () => this.birak(hata))
  }
  private bitti() {
    this.acik = suruyor = false
    this.birak("")
    this.kur(0, () => {})
    sirada?.()
    sirada = null
  }
  private dinle() {
    const s = this.asil
    s.lang = this.lang
    s.interimResults = this.interimResults
    for (const tur of ["start", "speechstart", "result", "error"] as const)
      s.addEventListener(tur, e => {
        this.ver(tur, e)
        this.bekle(tur === "start" ? "no-speech" : "")
      })
    s.addEventListener("end", () => this.bitti())
    this.acik = suruyor = true
    try {
      s.start()
    } catch {
      this.ver("error", { results: [], error: "audio-capture" })
      this.bitti()
    }
  }
}

export const iosTanima = (Asil: TanimaSinifi): TanimaSinifi =>
  class extends IosTanima {
    static readonly hazirlik = true
    constructor() {
      super(new Asil())
    }
  }
