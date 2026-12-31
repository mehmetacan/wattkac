// Kişi başına günlük asistan kullanımı: kaç söz söylendi, kaçında yapay zekâ çalıştı ve kaç nöron harcandı. Sözün kendisi
// yazılmaz. Üyelere sınır ve paket tanımlanırsa bu sayılara bakılır; hesap silinince kullanım kaydı da silinir (hesap.js).
import { gunTR } from "../ortak.js"

export const KULLANIM_TABLO =
  "CREATE TABLE IF NOT EXISTS asistan_kullanim (sub TEXT NOT NULL, gun TEXT NOT NULL, soz INTEGER NOT NULL DEFAULT 0, yz INTEGER NOT NULL DEFAULT 0, noron INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sub, gun)) WITHOUT ROWID"

/** Kişinin bugünkü (Türkiye saati) sayılarına ekler; yazılamazsa asistan yine yanıt verir. */
export async function kullanimYaz(env, sub, { soz = 0, yz = 0, noron = 0 }) {
  await env.DB.prepare(
    "INSERT INTO asistan_kullanim (sub, gun, soz, yz, noron) VALUES (?, ?, ?, ?, ?) ON CONFLICT (sub, gun) DO UPDATE SET soz = soz + excluded.soz, yz = yz + excluded.yz, noron = noron + excluded.noron",
  )
    .bind(sub, gunTR(), soz, yz, noron)
    .run()
    .catch(() => undefined)
}
