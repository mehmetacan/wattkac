// Takipte duyulan uyarı: Türkçe okunur; tarayıcıda okuma yoksa iki kısa bip. Telefon destekliyorsa titrer.
const BIP_HZ = 880
const BIP_SN = 0.18

function bip() {
  const c = new AudioContext()
  for (const i of [0, 1]) {
    const o = c.createOscillator()
    const g = c.createGain()
    o.frequency.value = BIP_HZ
    g.gain.value = 0.2
    o.connect(g).connect(c.destination)
    o.start(c.currentTime + i * BIP_SN * 2)
    o.stop(c.currentTime + i * BIP_SN * 2 + BIP_SN)
  }
  setTimeout(() => void c.close(), 2000)
}

export function duyur(metin: string) {
  navigator.vibrate?.([200, 100, 200])
  if (!("speechSynthesis" in window)) return bip()
  const s = new SpeechSynthesisUtterance(metin)
  s.lang = "tr-TR"
  speechSynthesis.cancel()
  speechSynthesis.speak(s)
}
export const sustur = () => {
  if ("speechSynthesis" in window) speechSynthesis.cancel()
}
