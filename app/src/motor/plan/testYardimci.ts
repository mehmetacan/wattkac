// Plan ve asistan testleri için ortak yol ve istasyon kurucuları.
import type { Istasyon } from "../veri"
import { ADIM } from "./profil"
import type { Aday, Yol } from "./tipler"

export function testYol(km: number, nok: Yol["nok"] = []): Yol {
  const n = Math.max(1, km)
  const pos = Array.from({ length: n + 1 }, (_, i) => (i * km * ADIM) / n)
  return {
    p: [
      [36.889, 30.705],
      [36.889, 30.705 + km / 85],
    ],
    km,
    dk: km * 0.6,
    t: null,
    nok,
    ara: [],
    kum: [0, km * 1000],
    m: new Map(),
    L: km * 1000,
    pr: { pos, h: pos.map(() => 0), ts: pos.map(m => m * 0.036), yk: true },
  }
}

export function testIstasyon(id: string, ek: Partial<Istasyon> = {}): Istasyon {
  return {
    id,
    lat: 38.5,
    lon: 31.2,
    brand: "Trugo",
    known: true,
    epdk: false,
    named: true,
    name: `İstasyon ${id}`,
    kw: 180,
    types: ["CCS"],
    hasAc: false,
    hasDc: true,
    tags: {},
    addr: "",
    approx: false,
    official: true,
    rl: false,
    rk: false,
    pr: null,
    tesis: "",
    pasif: false,
    ariza: 0,
    prn: "",
    cih: null,
    sk: [],
    tz: [],
    ts: null,
    camp: [],
    count: null,
    eid: null,
    y: 0,
    z: null,
    ...ek,
  }
}

export function testAday(id: string, km: number, ek: Partial<Istasyon> = {}, tl = 13): Aday {
  const s = testIstasyon(id, ek)
  return {
    s,
    pos: km * 1000,
    off: 0,
    f: { v: tl, liste: tl, c: null },
    kw: s.kw || 180,
    kwYok: false,
    det: 0,
    detDk: 0,
    v: tl,
    gercek: true,
  }
}
