// Konum izninin durumu (Permissions API). iPhone'da Safari'nin konum ayarı "Sor" iken izin yalnızca açık sayfa için
// geçerlidir: her yeni istekte yeniden sorulmasın diye konum yalnızca gerektiğinde istenir.

type Durum = PermissionState | "bilinmiyor"
let durum: Durum = "bilinmiyor"

/** İzin durumu bir kez sorulur, sonra değişiklikler izlenir (ayarlardan izin verilince ya da kaldırılınca). */
const hazir: Promise<Durum> = (async () => {
  try {
    const p = await navigator.permissions?.query({ name: "geolocation" })
    if (!p) return durum
    durum = p.state
    p.addEventListener("change", () => {
      durum = p.state
    })
  } catch {
    /* tarayıcı bu izni sorgulamaya izin vermiyor */
  }
  return durum
})()

/** İzin kalıcı olarak verilmiş mi (yeniden istemek soru çıkarmaz). */
export const izinKalici = () => durum === "granted"
/** İzin durumu (ilk sorgu bitince). */
export const izinDurumu = () => hazir.then(() => durum)
