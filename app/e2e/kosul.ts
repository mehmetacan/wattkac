// Ortama bağlı test atlamanın tek yolu. Kalite kapısı Playwright atlama çağrısını yalnızca bu dosyada kabul eder;
// koşulsuz atlama (atla = true) yasaktır. Yeni gerekçe eklemek bu dosyayı değiştirmek, yani kod incelemesi ister.
import { test } from "@playwright/test"

/** Bir testin yalnızca belli tarayıcı ya da cihazda anlamlı olduğu durumlar. */
export const GEREKCE = {
  masaustuYanPanel: "masaüstünde detay yan panelde",
  masaustuSabitPanel: "masaüstünde panel solda sabit",
  yalnizcaDokunmatik: "yalnızca dokunmatik",
  telefondaAltPanel: "telefonda duraklar alt panelin altında; masaüstü ve tablette sınanır",
  mobilWebkitKaydirma: "Mobil WebKit'te fare tekerleği yok; Playwright dokunmatik kaydırmayı orada taklit edemiyor",
  webPushYok: "bu tarayıcıda web push yok",
  istasyonVerisindeYok: "istasyon verisinde yok",
  yalnizcaChromium: "işlemci yavaşlatma, LoAF ve gerçek dokunma olayları (CDP) yalnızca Chromium'da",
  yalnizcaTelefon: "alt pencere sürüklemesi telefonda",
} as const

/** atla doğruysa testi gerekçesiyle atlar (Playwright raporunda "skipped" görünür). */
export function yalnizcaBurada(atla: boolean, gerekce: keyof typeof GEREKCE) {
  test.skip(atla, GEREKCE[gerekce])
}
