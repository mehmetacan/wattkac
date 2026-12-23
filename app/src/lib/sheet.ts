// Alt pencere sürüklemesi (harita ve rota sayfası): bırakınca hangi konuma geçileceği.

/** Bu kadar pikselden az kayan dokunuş sürükleme değil dokunmadır. */
const ESIK_PX = 6
/** Fırlatma hızı, piksel / ms: daha hızlı bırakılırsa hareket yönündeki sıradaki konuma geçilir. */
const FIRLAT = 0.5

/** Konumlar alçaktan yükseğe sıralı; st her konumun yüksekliği, h bırakılan yükseklik, hiz aşağı doğru pozitif. */
export function hedefKonum<K extends string>(sira: readonly K[], st: Record<K, number>, h: number, hiz: number): K {
  if (hiz < -FIRLAT) return sira.find(k => st[k] > h + 1) ?? sira[sira.length - 1]
  if (hiz > FIRLAT) return sira.toReversed().find(k => st[k] < h - 1) ?? sira[0]
  return sira.reduce((a, k) => (Math.abs(st[k] - h) < Math.abs(st[a] - h) ? k : a), sira[0])
}

/** Fare, kalem ya da parmağın bir andaki yeri. */
export type Nokta = { clientY: number; timeStamp: number }

/** Sürüklenen yükseklik ve hız takibi. */
export type Surukleme = { y0: number; h0: number; h: number; son: number; sonT: number; hiz: number; oynadi: boolean }

export const surBasla = (e: Nokta, h0: number): Surukleme => ({
  y0: e.clientY,
  h0,
  h: h0,
  son: e.clientY,
  sonT: e.timeStamp,
  hiz: 0,
  oynadi: false,
})

/** İşaretçi hareketi: eşiği geçtiyse yeni yükseklik (alt–üst arasında) ve hız; ilk geçişte true döner. */
export function surIlerle(x: Surukleme, e: Nokta, alt: number, ust: number) {
  const dy = e.clientY - x.y0
  if (!x.oynadi && Math.abs(dy) < ESIK_PX) return false
  const ilk = !x.oynadi
  x.oynadi = true
  x.hiz = (e.clientY - x.son) / Math.max(1, e.timeStamp - x.sonT)
  x.son = e.clientY
  x.sonT = e.timeStamp
  x.h = Math.min(ust, Math.max(alt, x.h0 - dy))
  return ilk
}
