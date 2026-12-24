// Alt pencere sürüklemesi (harita ve rota sayfası): bırakınca hangi konuma geçileceği.

/** Bu kadar pikselden az kayan dokunuş sürükleme değil dokunmadır. */
const ESIK_PX = 6
/** Fırlatma hızı, piksel / ms: daha hızlı bırakılırsa hareket yönündeki sıradaki konuma geçilir. */
const FIRLAT = 0.25
/** Hız bu kadar süreden ölçülür: parmak kalkarken yavaşlar, yalnızca son ana bakılırsa hızlı çekiş yavaş sanılır. */
const HIZ_MS = 80
/** Yavaş da olsa bu kadar piksel çekilen pencere başladığı konuma geri dönmez. */
const CEKIS_PX = 40

/** Fare, kalem ya da parmağın bir andaki yeri. */
export type Nokta = { clientY: number; timeStamp: number }

/** Sürüklenen yükseklik (h; başta h0) ve hızın ölçüldüğü son noktalar. */
export type Surukleme = { y0: number; h0: number; h: number; iz: Nokta[]; oynadi: boolean }

export const surBasla = ({ clientY, timeStamp }: Nokta, h0: number): Surukleme => ({
  y0: clientY,
  h0,
  h: h0,
  iz: [{ clientY, timeStamp }],
  oynadi: false,
})

/** İşaretçi hareketi: eşiği geçtiyse yeni yükseklik (alt–üst arasında); ilk geçişte true döner. */
export function surIlerle(x: Surukleme, { clientY, timeStamp }: Nokta, alt: number, ust: number) {
  // En az bir eski nokta kalır: duran parmağın hızı sıfıra yakın çıkar
  x.iz = [...x.iz.filter((n, i) => i === x.iz.length - 1 || timeStamp - n.timeStamp <= HIZ_MS), { clientY, timeStamp }]
  const dy = clientY - x.y0
  if (!x.oynadi && Math.abs(dy) < ESIK_PX) return false
  const ilk = !x.oynadi
  x.oynadi = true
  x.h = Math.min(ust, Math.max(alt, x.h0 - dy))
  return ilk
}

/** Bırakıldığı andaki hız, piksel / ms (yukarı doğru pozitif). */
function hiz({ iz }: Surukleme) {
  const [a, b] = [iz[0], iz[iz.length - 1]]
  return (a.clientY - b.clientY) / Math.max(1, b.timeStamp - a.timeStamp)
}

/**
 * Bırakılan pencerenin geçeceği konum: hızlı bırakıldıysa hareket yönündeki sıradaki, değilse en yakın konum. Belirgin
 * çekilmiş pencere başladığı yere dönmez, çekildiği yöndeki sıradaki konuma geçer. Konumlar alçaktan yükseğe sıralıdır.
 */
export function hedefKonum<K extends string>(sira: readonly K[], st: Record<K, number>, x: Surukleme): K {
  const { h, h0 } = x
  const yukari = () => sira.find(k => st[k] > h + 1) ?? sira[sira.length - 1]
  const asagi = () => sira.toReversed().find(k => st[k] < h - 1) ?? sira[0]
  const v = hiz(x)
  if (Math.abs(v) > FIRLAT) return v > 0 ? yukari() : asagi()
  const yakin = sira.reduce((a, k) => (Math.abs(st[k] - h) < Math.abs(st[a] - h) ? k : a), sira[0])
  const dondu = Math.abs(st[yakin] - h0) < 2 && Math.abs(h - h0) >= CEKIS_PX
  if (!dondu) return yakin
  return h > h0 ? yukari() : asagi()
}
