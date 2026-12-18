// Şarj ağlarının harita işaretlerindeki renkleri ve kısa adları (logo yerine).
import { tarKey } from "./metin"

/** Ağ adı → [zemin, yazı, baş harfler]. */
const MARKA: Record<string, [string, string, string]> = {
  Trugo: ["#1D4ED8", "#fff", "T"],
  ZES: ["#E11D2E", "#fff", "Z"],
  "Shell Recharge": ["#FFD500", "#DD1D21", "S"],
  Eşarj: ["#4F2EDB", "#fff", "E"],
  Voltrun: ["#111827", "#A3E635", "V"],
  "WAT Mobilite": ["#F97316", "#fff", "W"],
  Ovolt: ["#0EA5E9", "#fff", "O"],
  Otopriz: ["#16A34A", "#fff", "Op"],
  "ASTOR Şarj": ["#0B3B60", "#fff", "A"],
  Tesla: ["#CC0000", "#fff", "T"],
  Beefull: ["#FACC15", "#111827", "B"],
  Enyakıt: ["#0F766E", "#fff", "EY"],
  "Aksa Şarj": ["#005BAC", "#fff", "Ak"],
  Zeplin: ["#7C3AED", "#fff", "Ze"],
  "Zeplin Enerji": ["#7C3AED", "#fff", "Ze"],
  Otojet: ["#B91C1C", "#fff", "Oj"],
  otojet: ["#B91C1C", "#fff", "Oj"],
  TOGG: ["#111827", "#fff", "Tg"],
  "Petrol Ofisi": ["#E30613", "#fff", "PO"],
  "Petrol Ofisi e-POWER": ["#E30613", "#fff", "PO"],
  Opet: ["#0057A8", "#fff", "Op"],
  BP: ["#009B3A", "#FFE600", "bp"],
  Powerşarj: ["#2563EB", "#fff", "P"],
  Tunçmatik: ["#DC2626", "#fff", "Tm"],
  "D-Charge": ["#0F172A", "#fff", "D"],
  Oncharge: ["#0891B2", "#fff", "On"],
  VoltUp: ["#FF5714", "#fff", "VU"],
  "RST Charge Point": ["#0B213E", "#00D26A", "R"],
  "BIG Station": ["#2E7D32", "#fff", "BS"],
  "CV Charging": ["#96C94F", "#211E19", "CV"],
  "Acropol Şarj": ["#E26827", "#fff", "Ac"],
  "K-Şarj": ["#0972A9", "#fff", "K"],
  Lumicle: ["#0E9F6E", "#fff", "L"],
}
const PALET = [
  "#2563EB",
  "#DB2777",
  "#059669",
  "#D97706",
  "#7C3AED",
  "#0891B2",
  "#B45309",
  "#4338CA",
  "#BE123C",
  "#0D9488",
]

/** Ağın rengi; tabloda yoksa adından türetilen sabit bir palet rengi ve baş harfleri. */
export function markaStili(marka: string): [string, string, string] {
  const bilinen = MARKA[marka]
  if (bilinen) return bilinen
  let h = 0
  for (const ch of marka) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const kelime = marka
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .trim()
    .split(/\s+/)
  const bas = kelime.length > 1 ? kelime[0][0] + kelime[1][0] : kelime[0].slice(0, 2)
  return [PALET[h % PALET.length], "#fff", bas.toLocaleUpperCase("tr")]
}

/** Markası tanınan istasyonun stili; tanınmayan istasyon gri çizilir (null). */
export const brandStyle = (s: { known: boolean; brand: string }) => (s.known ? markaStili(s.brand) : null)

// İşaretçideki kısa ad en çok 7 harf; yaygın ağlar elle kısaltılır (anahtar: tarKey).
const KISA: Record<string, string> = {
  shellrecharge: "Shell",
  shell: "Shell",
  watmobilite: "WAT",
  astorsarj: "Astor",
  astor: "Astor",
  aksasarj: "Aksa",
  petrolofisi: "PO",
  petrolofisiepower: "PO",
  powersarj: "Power",
  tuncmatik: "Tunç",
  dcharge: "D-Chg",
  oncharge: "OnChg",
  cvsarj: "CV",
  cvcharging: "CV",
  zeplin: "Zeplin",
  zeplinenerji: "Zeplin",
  nevasarj: "Neva",
  ekaenerji: "EKA",
  magicline: "Magic",
  dogusdijitalenerji: "Doğuş",
  togg: "Togg",
  enyakit: "Enyakıt",
  otopriz: "Otopriz",
  voltrun: "Voltrun",
  beefull: "Beefull",
  otowatt: "otoWATT",
  "5sarj": "5Şarj",
  ksarj: "K-Şarj",
  aostechnology: "AOS",
  mkssarj: "MKS",
  greenscience: "Green",
  sarjmatik: "ŞMatik",
  isarj: "i-Şarj",
  acropol: "Acropol",
  acropolsarj: "Acropol",
  lumicle: "Lumicle",
  epower: "ePower",
  onizsarj: "Öniz",
  solarsarj: "Solar",
  mycharge: "MyChg",
  rstchargepoint: "RST",
  hizzlanchargendrive: "Hızz",
  getacharge: "GetChg",
  fixcharge: "FixChg",
  checkpoint: "ChkPt",
  tuvturk: "TÜV",
  qcquiksarj: "Quik",
  plugdrive: "P&D",
  biogreen: "BioGr",
  monokonelektrik: "Mono",
  fastgo: "FastGo",
  bp: "BP",
  opet: "Opet",
  aytemiz: "Aytemiz",
  zes: "ZES",
  trugo: "Trugo",
  esarj: "Eşarj",
  ovolt: "Ovolt",
  otojet: "Otojet",
  tesla: "Tesla",
  varr: "Varr",
  voltla: "Voltla",
  voltup: "VoltUp",
  efish: "Efish",
  epsis: "Epsis",
  "360enerji": "360°",
  sarjtak: "Şarjtak",
  gioev: "GioEV",
  e4sarj: "E4",
  bcharge: "B-Chg",
  qcharge: "Q-Chg",
  gsmcharge: "GSM",
  evccharge: "EVC",
  usarj: "U-Şarj",
  onlife: "onLife",
  tora: "Tora",
  adze: "Adze",
  ekos: "Ekos",
  kes: "KES",
}
const GENEL_KELIME = /^(şarj|sarj|charge|charging|enerji|energy|elektrik|mobilite|tm|car|rental|solar|akıllı|ve)$/i
const kisaOnbellek = new Map<string, string>()

/** Genel kelimeler (şarj, enerji…) atlanarak ilk ayırt edici kelimeden en çok 7 harflik ad türetir. */
function kisaTuret(marka: string) {
  const kelimeler = marka
    .replace(/plus/gi, "+")
    .replace(/[^\p{L}\p{N}+&°\- ]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  let n = kelimeler.find(x => !GENEL_KELIME.test(x)) || kelimeler[0] || marka
  const dil = /[İıŞşĞğÇçÖöÜü]/.test(n) ? "tr" : "en"
  const tumuBuyuk = n === n.toLocaleUpperCase(dil) && [...n].length > 4
  if (tumuBuyuk || n === n.toLocaleLowerCase(dil))
    n = n.charAt(0).toLocaleUpperCase(dil) + n.slice(1).toLocaleLowerCase(dil)
  return [...n].length > 7 ? [...n].slice(0, 6).join("") + "." : n
}

/** Harita işaretinin üzerindeki kısa ağ adı. */
export function shortName(marka: string) {
  let n = kisaOnbellek.get(marka)
  if (n === undefined) {
    n = KISA[tarKey(marka)] ?? kisaTuret(marka)
    kisaOnbellek.set(marka, n)
  }
  return n
}
