// Beklenmeyen bir hata bütün sayfayı boşaltmasın: ne olduğu ve yenileme düğmesi görünür.
import { Component, type ReactNode } from "react"
import { Button } from "@/components/ui/button"

export class HataSiniri extends Component<{ children: ReactNode }, { hata: boolean }> {
  override state = { hata: false }
  static getDerivedStateFromError() {
    return { hata: true }
  }
  override render() {
    if (!this.state.hata) return this.props.children
    return (
      <main role="alert" className="mx-auto flex h-full max-w-sm flex-col items-center justify-center gap-4 p-6">
        <h1 className="text-lg font-bold">Sayfa açılamadı</h1>
        <p className="text-center text-sm text-muted-foreground">
          Beklenmeyen bir sorun oldu. Sayfayı yenilemek çoğunlukla düzeltir.
        </p>
        <Button onClick={() => location.reload()}>Sayfayı yenile</Button>
        <a href="/kampanya/" className="text-sm font-semibold underline">
          Kampanyalara git
        </a>
      </main>
    )
  }
}
