// Asistanın sözlüğü: şarj ağları (tarifeler.json), bankalar, yakındaki yerler ve dolgu sözcükleri. Hepsi sadeleştirilmiş
// yazımla ("Eşarj" → "esarj") tutulur; ağ adı listesi site verisinden gelir, elle yalnızca söyleyiş farkları yazılır.
import tarifeler from "../../site/tarifeler.json" with { type: "json" }

const HARF = { ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" }
/** Küçük harf, Türkçe harfler ASCII karşılığıyla (dil verisi yüklenmesin diye toLocaleLowerCase kullanılmaz). */
export const sade = s =>
  String(s)
    .replaceAll("İ", "i")
    .replaceAll("I", "ı")
    .toLowerCase()
    .replace(/[ışğüöçâîû]/g, h => HARF[h])

/** Harf ve rakam dışındakiler atılmış anahtar. */
export const anahtar = s => sade(s).replace(/[^a-z0-9]/g, "")

/** Ağ adı → söyleyiş ve yazım farkları. */
const AG_EK = {
  Eşarj: ["e sarj", "esarj"],
  Trugo: ["turgo", "tru go", "truggo"],
  ZES: ["zes", "zess"],
  "Shell Recharge": ["shell", "sel recharge"],
  "ASTOR Şarj": ["astor"],
  Enyakıt: ["en yakit", "enyakit"],
  "WAT Mobilite": ["wat", "watt mobilite"],
  "Petrol Ofisi e-POwer": ["petrol ofisi", "epower"],
  "Aksa Şarj": ["aksa"],
  "Neva Şarj": ["neva"],
  "EKA Enerji": ["eka"],
  Voltrun: ["volt run"],
  Otopriz: ["oto priz"],
  Ovolt: ["o volt", "sharz", "sharz net"],
  Beefull: ["bifull", "bee full"],
  Oncharge: ["on charge"],
  Tesla: ["supercharger", "tesla supercharger"],
}
/** Günlük konuşmada başka anlama gelen ağ adları: yanlış süzgeç uygulanmasın diye yerelde tanınmaz. */
const AG_BELIRSIZ = new Set([
  "tamsarj",
  "tam",
  "5sarj",
  "bessarj",
  "3a",
  "3asarj",
  "kes",
  "econ",
  "royal",
  "acrobat",
  "kofteciyusuf",
  "kofteciyusufsarj",
])
const AG_KISA = new Set(["zes", "wat", "eka", "rst", "bsx"])
const agGecerli = k => !AG_BELIRSIZ.has(k) && (k.length >= 4 || AG_KISA.has(k))

/** Ağ anahtarı → sitedeki adı. */
export const AGLAR = new Map(
  Object.entries(tarifeler.aglar)
    .flatMap(([ad, t]) => [ad, ...(t.adlar ?? []), ...(AG_EK[ad] ?? [])].map(x => [anahtar(x), ad]))
    .filter(([k]) => agGecerli(k)),
)

/** Banka kimliği (kampanyalar.json) → söyleyişler. Kampanyası olmayan bankalar da tanınır: site bunu söyler. */
const BANKA = {
  ziraatkatilim: ["ziraat katilim"],
  ziraatdinamik: ["ziraat dinamik"],
  vakifkatilim: ["vakif katilim"],
  garanti: ["garanti bbva", "garanti", "bonus kart"],
  yapikredi: ["yapi kredi", "yapikredi", "worldcard", "world kart", "world"],
  halkbank: ["halkbank", "halk bankasi", "paraf"],
  ziraat: ["ziraat bankasi", "ziraat", "bankkart"],
  vakifbank: ["vakifbank", "vakiflar bankasi", "vakif bank", "vakif"],
  on: ["on dijital"],
  qnb: ["qnb finansbank", "qnb", "finansbank", "cardfinans"],
  isbank: ["is bankasi", "isbankasi", "isbank", "maximum kart", "maximum"],
  akbank: ["akbank", "ak bank", "axess"],
  denizbank: ["denizbank", "deniz bank"],
  enpara: ["enpara"],
  teb: ["teb"],
  ing: ["ing bank", "ing"],
  kuveytturk: ["kuveyt turk", "kuveytturk"],
  papara: ["papara"],
  albaraka: ["albaraka"],
  alternatifbank: ["alternatif bank", "alternatifbank"],
  anadolubank: ["anadolubank", "anadolu bank"],
  burgan: ["burgan"],
  colendi: ["colendi"],
  dunyakatilim: ["dunya katilim"],
  emlakkatilim: ["emlak katilim"],
  fibabanka: ["fibabanka", "fiba banka"],
  freedom: ["freedom bank"],
  fups: ["fups"],
  hadi: ["hadi katilim", "tom bank", "tombank"],
  hayatfinans: ["hayat finans"],
  hepsibank: ["hepsi bank", "hepsibank"],
  hsbc: ["hsbc"],
  icbc: ["icbc"],
  nkolay: ["n kolay", "nkolay", "aktif bank"],
  odeabank: ["odeabank", "odea bank", "odea"],
  sekerbank: ["sekerbank", "seker bank"],
  tbank: ["turkland"],
  turkticaret: ["turk ticaret bankasi"],
  turkiyefinans: ["turkiye finans"],
}
export const BANKALAR = Object.keys(BANKA)

/** Tesisler ve kısayolu olan zincirler (app/src/lib/cevre.ts → CEVRE_AD ile aynı). */
const YERLER = ["market", "restoran", "kafe", "starbucks", "kofteciyusuf", "akaryakit", "avm", "mescit"]
/** Öbür zincirler (cevre.ts → ZINCIR): söyleyişleri. */
const ZINCIR = {
  burgerking: ["burger king", "burgerking"],
  mcdonalds: ["mc donalds", "mcdonalds", "mcdonald", "mekdonalds"],
  kahvedunyasi: ["kahve dunyasi"],
  kfc: ["kfc"],
  popeyes: ["popeyes"],
  simitsarayi: ["simit sarayi"],
  tavukdunyasi: ["tavuk dunyasi"],
  espressolab: ["espressolab", "espresso lab"],
  gloriajeans: ["gloria jeans"],
  caribou: ["caribou"],
  mado: ["mado"],
  bigchefs: ["big chefs"],
  dominos: ["dominos", "domino s"],
  pizzahut: ["pizza hut"],
  littlecaesars: ["little caesars", "littlecaesars"],
  sbarro: ["sbarro"],
  komagene: ["komagene"],
  ustadonerci: ["usta donerci"],
  bereketdoner: ["bereket doner"],
  dunkin: ["dunkin donuts", "dunkin"],
  coffy: ["coffy"],
  subway: ["subway"],
  arbys: ["arbys"],
  baydoner: ["baydoner", "bay doner"],
  hdiskender: ["hd iskender"],
  tchibo: ["tchibo"],
  midpoint: ["midpoint"],
}
const YER = {
  kofteciyusuf: ["kofteci yusuf", "kofteciyusuf"],
  starbucks: ["starbucks", "starbaks", "sitarbaks"],
  avm: ["alisveris merkezi", "avm"],
  market: ["market", "bakkal", "supermarket"],
  restoran: ["yemek yiyecegim", "yemek yemek", "yemek yiyebilecegim", "restoran", "restorant", "restaurant", "lokanta"],
  kafe: ["kahve icmek", "kahve icebilecegim", "kahve", "kafe", "cafe"],
  mescit: ["namaz kilmak", "namaz kilacak", "namaz", "mescit", "cami"],
  akaryakit: ["akaryakit", "benzinlik", "benzin istasyonu", "petrol"],
}
const YER_EK = { restoran: ["yemek", "acikdim", "aciktim"] }
export const CEVRE = [...YERLER, ...Object.keys(ZINCIR)]

/** [söyleyiş, kimlik] çiftleri, uzun söyleyiş önce ("kahve dunyasi", "kahve"den önce). */
const ciftler = (...l) =>
  l
    .flatMap(o => Object.entries(o).flatMap(([id, s]) => s.map(x => [x, id])))
    .toSorted((a, b) => b[0].length - a[0].length)
export const BANKA_SOZ = ciftler(BANKA)
export const YER_SOZ = ciftler(ZINCIR, YER, YER_EK)

/** Anlamı değiştirmeyen sözcükler; geriye kalan her sözcük "anlaşılmadı" sayılır. */
export const DOLGU = new Set(
  `ve ile de da ki ne bir bi bana beni ben benim bende bizim biz sana sen lutfen acaba hemen simdi su an suan
  yaninda yanindaki ikisini ikisi ucunu olsun olan olanlar olanlari olanlardan olarak olacak olursa olur oluyor var varmi varsa vardi goster gosterir gosterin
  gostersene bul bulur bulsana bulun getir getirir listele liste sirala siralar ara arar arat ariyorum istiyorum isterim
  istiyom lazim gerek gerekiyor istasyon istasyonu istasyonlar istasyonlari istasyonlarin istasyonlarini istasyonunu
  istasyondan istasyonda istasyonlara istasyonlarda istasyonlardan sarj sarji sarjlari sarjlar sarjli etmek etmeliyim
  edebilirim edeyim edebilecegim edecegim edilebilir yer yeri yerler yerleri yerde yere yerlerde neresi nerede nerde
  nereler nereye hangi hangisi hangileri sadece yalniz yalnizca tek harita haritada haritayi uzerinde uzerindeki
  icin gibi ama fakat o bu bunu bunlar onlar sonuc sonuclar sonuclari sonuclardan cihaz cihazlar cihazi unite priz
  selam merhaba tamam peki evet simdilik mevcut yap yapar yapalim yapsana misin musun miyim olabilir kalsin
  uygula ayarla sec secer hic veren verenler bunlari sarjim sarjimi sarjima batarya bataryam bataryami pil pilim doldur doldurmak kalan kac giderim gideyim hepsi hepsini tum tumu butun butunu liklerden gelsin cikar olmak icinde icinden arasinda arasindan bakar bakalim bak soyle
  sekil sekilde islettigi isletmesi isletmesindeki ait
  soyler hey wattkac asistan arac aracim araba arabam arabami elektrikli almak alayim alabilirim alacagim olayim
  fiyat fiyati fiyata fiyatli gore guc gucu gucunde siralasana kadar daha cok en bul onume onumde onumdeki kart karti
  kartim kartimla kartla kartlarim kartlari kartli ederim ettir durak duragi duraklar yolda yolum yolumu yolumun
  yol yolu yolun yoldan kullanmaliyim kullanayim kullansam konumuna konumunu konumu beni detayac acar gonder gonderir baslat tanesine tanesini noktasi noktasina noktasini hadi haydi yiyeyim yiyelim sectigim secili actigim kaydettigim kayitli kullanabildigim kullandigim kullanabilecegim yerine molasi molam mola ver verelim vereyim verip vermek verecegim oraya karta kartta kartin kartimin kartimda kartimdaki kartimi bankam bankama bankamin bankaya profil profilim profilime profilimdeki profildeki profilimde kayitli gelir etsem uygulamasi uygulamasinda uygulamasindaki uygulamasiyla uygulama uygulamada uygulamayla uygulamam uygulamalarim uygulamalarima uygulamalarimla oner onerir onerin onerisi oneri tavsiye karli avantajli kazandiran uygun durmak durayim duralim yiyebilirim yiyebiliriz icebilirim gecerli gecen direk direkt dogrudan birine`.split(
    /\s+/,
  ),
)
