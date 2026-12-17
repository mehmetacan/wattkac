// Photon (OpenStreetMap) yer türlerinin Türkçe adları ve genel yer sözcüklerinin OSM türleri.

const TURLER = {
  hospital: "Hastane",
  clinic: "Klinik",
  doctors: "Sağlık",
  pharmacy: "Eczane",
  school: "Okul",
  kindergarten: "Anaokulu",
  university: "Üniversite",
  college: "Okul",
  fuel: "Akaryakıt",
  charging_station: "Şarj istasyonu",
  restaurant: "Restoran",
  cafe: "Kafe",
  fast_food: "Restoran",
  mall: "AVM",
  supermarket: "Market",
  hotel: "Otel",
  mosque: "Cami",
  place_of_worship: "İbadet yeri",
  park: "Park",
  stadium: "Stadyum",
  airport: "Havalimanı",
  aerodrome: "Havalimanı",
  bus_station: "Otogar",
  station: "İstasyon",
  townhall: "Belediye",
  bus_stop: "Durak",
  tram_stop: "Durak",
  police: "Polis",
  parking: "Otopark",
  museum: "Müze",
  attraction: "Gezi yeri",
  industrial: "Sanayi",
  city: "Şehir",
  town: "İlçe",
  village: "Köy",
  hamlet: "Köy",
  suburb: "Mahalle",
  quarter: "Mahalle",
  neighbourhood: "Mahalle",
  district: "İlçe",
  province: "İl",
  state: "İl",
  county: "İlçe",
}

/** Photon özelliklerinden sitede gösterilen tür adı. */
export function yerTur(p) {
  if (Object.hasOwn(TURLER, p.osm_value)) return TURLER[p.osm_value]
  if (p.type === "street" || p.osm_key === "highway") return "Yol"
  if (p.type === "house") return p.name ? "Yer" : "Adres"
  return p.osm_key === "place" ? "Yerleşim" : "Yer"
}

/** [katlanmış sorgu deseni, OSM etiketi, yakın çevrede aranacak yaygın adlar] */
export const YER_KAT = [
  [/havaliman|havaalan|airport/, "aeroway:aerodrome", ["havalimanı"]],
  [/otogar|terminal/, "amenity:bus_station", ["otogar", "terminal"]],
  [/hastane/, "amenity:hospital", ["hastane"]],
  [/universite/, "amenity:university", ["üniversite"]],
  [/\bavm\b|alisveris merkez/, "shop:mall", ["avm"]],
  [/\bgar\b|tren istasyon/, "railway:station", ["gar"]],
  [/iskele|feribot/, "amenity:ferry_terminal", ["iskele"]],
  [/\botel\b|hotel/, "tourism:hotel", ["otel"]],
  [/stadyum|stadi\b/, "leisure:stadium", ["stadyum"]],
]
