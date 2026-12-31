import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { Kamp } from "@/motor/kampanya"
import { yeniMi } from "./durum"

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-24T09:00:00Z") }))
afterEach(() => vi.useRealTimers())

const yeni = (eklendi: string) => yeniMi({ kid: "k", kurum: "K", tip: "banka", st: [], eklendi } satisfies Kamp)

test("'Yeni' etiketi eklendiği gün dahil 7 gün görünür", () => {
  expect(["2026-12-25", "2026-12-24", "2026-12-18", "2026-12-17"].map(yeni)).toEqual([false, true, true, false])
})
