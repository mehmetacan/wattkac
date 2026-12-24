// Bütün sayfalarda ortak üst çubuk ve alttaki bölüm çubuğu (Harita, Kampanyalar); Profilim sağ üstteki profil resmindedir.
import { U } from "@/components/simge"
import { acan } from "@/components/yerli"
import { asistanPencere, useAsistanAcik } from "@/lib/asistanAc"
import { git } from "@/uygulama/yol"

const BOLUM = [
  { id: "harita", ad: "Harita", ikon: "c-harita" },
  { id: "kampanya", ad: "Kampanyalar", ikon: "c-etiket" },
]

/** Marka simgesi: üst çubukta ve (telefonda üst çubuk olmadığı için) haritanın arama kutusunda. */
export const Simsek = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path
      d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z"
      fill="#FFC800"
      stroke="#E0A100"
      strokeWidth={1}
      strokeLinejoin="round"
    />
  </svg>
)

export function UstCubuk({ sag }: { sag?: React.ReactNode } = {}) {
  return (
    <header className="flex h-[54px] shrink-0 items-center border-b border-border bg-card/95 px-2.5 pt-[var(--ust-bosluk)] box-content">
      <a
        href="/harita/"
        onClick={e => {
          if (location.pathname.startsWith("/harita")) e.preventDefault()
        }}
        className="flex min-h-11 items-center gap-1.5 px-0.5 text-[21px] font-extrabold tracking-tight text-foreground no-underline"
      >
        <Simsek />
        <span>
          Watt<b className="text-fill-strong">Kaç</b>
        </span>
        <span className="sr-only"> · Harita</span>
      </a>
      {sag}
    </header>
  )
}

/** Telefonda alt çubuğun ortasındaki asistan düğmesi: başka bölümdeyken önce haritaya geçilir. */
function AsistanOrta() {
  if (!useAsistanAcik()) return null
  return (
    <button
      type="button"
      className="wk-as"
      aria-label="Asistan: ne istediğini söyle"
      aria-haspopup="dialog"
      onClick={acan(() => {
        git("/harita/")
        asistanPencere(true)
      })}
    >
      <U id="s-asistan" />
    </button>
  )
}

function BolumBagi({ b: { id, ad, ikon }, secili }: { b: (typeof BOLUM)[number]; secili: string }) {
  const burada = id === secili
  return (
    <a
      href={`/${id}/`}
      aria-label={ad}
      title={ad}
      aria-current={burada ? "page" : undefined}
      onClick={burada ? e => e.preventDefault() : undefined}
    >
      <U id={ikon} />
    </a>
  )
}

export function BolumCubugu({ secili }: { secili: string }) {
  const [harita, kampanya] = BOLUM
  return (
    <nav className="wk-nav" aria-label="Bölümler">
      <BolumBagi b={harita} secili={secili} />
      <AsistanOrta />
      <BolumBagi b={kampanya} secili={secili} />
    </nav>
  )
}
