import { afterEach, describe, expect, it, vi } from "vitest"

describe("istasyonlariAl", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it("işçi dosyası yüklenemezse sonsuza dek beklemez, hatayla biter", async () => {
    const dinleyiciler: Array<(e: Event) => void> = []
    class BozukIsci {
      addEventListener(tur: string, f: (e: Event) => void) {
        if (tur === "error") dinleyiciler.push(f)
      }
      removeEventListener() {}
      postMessage() {
        queueMicrotask(() => {
          for (const f of dinleyiciler) f(new Event("error"))
        })
      }
      terminate() {}
    }
    vi.stubGlobal("Worker", BozukIsci)
    const { istasyonlariAl } = await import("./istasyonAl")
    const sonuc = await Promise.race([
      istasyonlariAl().then(
        () => "tamam",
        () => "hata",
      ),
      new Promise(r => setTimeout(r, 150, "asili")),
    ])
    expect(sonuc).toBe("hata")
  })
})
