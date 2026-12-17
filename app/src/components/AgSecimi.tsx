import { useId } from "react"
import type { Ayar } from "@/motor/plan"

export type AgOzet = { bos: boolean; adlar: string[]; ek: number }

// "Yalnızca kullandığım şarj ağları ve uygulamalar": profilde (ana sitedeki Profilim) seçilen ağlar ve uygulamalarla şarj edilebilen istasyonlar
export function AgSecimi({ ay, set, ozet }: { ay: Ayar; set: (p: Partial<Ayar>) => void; ozet: AgOzet }) {
  const id = useId(),
    ip = useId()
  return (
    <div className="rounded-xl bg-secondary px-3 py-2">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <label htmlFor={id} className="text-[13.5px] leading-snug">
          Yalnızca kullandığım şarj ağları ve uygulamalar
        </label>
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="wk-anahtar"
          {...({ switch: "" } as object)}
          aria-describedby={ip}
          checked={ay.ag && !ozet.bos}
          disabled={ozet.bos}
          onChange={e => set({ ag: e.target.checked })}
        />
      </div>
      <p id={ip} className="pb-1 text-xs leading-snug text-muted-foreground">
        {ozet.bos ? (
          <>
            Profilinde şarj ağı ya da uygulama seçili değil.{" "}
            <a className="font-semibold text-gold underline" href="/profil/">
              Profilini güncelle
            </a>
          </>
        ) : (
          <>
            Profilinde: {ozet.adlar.join(", ")}
            {ozet.ek ? ` · uygulamalarınla ${ozet.ek} ağ daha` : ""}.{" "}
            <a className="font-semibold text-gold underline" href="/profil/">
              Profilini güncelle
            </a>
          </>
        )}
      </p>
    </div>
  )
}
