// Testler için Cloudflare D1'in kullanılan kısmı: node:sqlite üzerinde bellekte veritabanı.
import { DatabaseSync } from "node:sqlite"

/** Worker'ın kendisi oluşturmadığı (Cloudflare panelinde kurulan) tablolar. */
const TABLOLAR = [
  "CREATE TABLE geri_bildirim (id INTEGER PRIMARY KEY AUTOINCREMENT, zaman TEXT, tur TEXT, mesaj TEXT, iletisim TEXT, istasyon TEXT, sayfa TEXT, durum TEXT NOT NULL DEFAULT 'yeni')",
  "CREATE TABLE analiz (gun TEXT, olay TEXT, deger TEXT, sayi INTEGER, PRIMARY KEY (gun, olay, deger))",
  "CREATE TABLE giris_deneme (dakika TEXT PRIMARY KEY, sayi INTEGER)",
]

const duz = o => (o ? { ...o } : null)

class Ifade {
  constructor(db, sql, degerler = []) {
    this.db = db
    this.sql = sql
    this.degerler = degerler
  }
  bind(...degerler) {
    return new Ifade(this.db, this.sql, degerler)
  }
  async first() {
    return duz(this.db.prepare(this.sql).get(...this.degerler))
  }
  async all() {
    return {
      results: this.db
        .prepare(this.sql)
        .all(...this.degerler)
        .map(duz),
    }
  }
  async run() {
    const r = this.db.prepare(this.sql).run(...this.degerler)
    return { meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }
  }
  calistir() {
    return /^\s*(SELECT|WITH)|RETURNING/i.test(this.sql) ? this.all() : this.run()
  }
}

/** Bellekte D1: prepare / bind / first / all / run / batch. */
export function d1() {
  const db = new DatabaseSync(":memory:")
  for (const t of TABLOLAR) db.exec(t)
  return {
    db,
    prepare: sql => new Ifade(db, sql),
    batch: async l => Promise.all(l.map(s => s.calistir())),
  }
}
