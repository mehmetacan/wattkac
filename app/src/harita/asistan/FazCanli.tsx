// Karşılamadaki tam boy Faz: el sallar, göz kırpar; yanıt hazırlanırken gözlüğünü takar. Hareketleri faz.css'tedir.
import { FazKafa } from "@/components/FazSimge"
import "./faz.css"

const GOVDE = "M32 44c12 0 19 8.500 19 19C51 73 43.500 77 32 77s-19-4-19-14C13 52.500 20 44 32 44z"

const Kol = ({ d, ad }: { d: string; ad?: string }) => (
  <path d={d} className={ad} fill="none" stroke="#FFC72C" strokeWidth={7} strokeLinecap="round" />
)

/** Süstür, ekran okuyucuya okunmaz. */
export const FazCanli = ({ dusun }: { dusun: boolean }) => (
  <svg viewBox="-3 -1 70 83" className="fz faz" data-hal={dusun ? "is" : "bos"} aria-hidden="true">
    <ellipse cx="23.5" cy="77" rx="7.5" ry="4" fill="#0F5B57" />
    <ellipse cx="40.5" cy="77" rx="7.5" ry="4" fill="#0F5B57" />
    <Kol d="M16 60C9 59.500 5 55.500 4 49.500" ad="fz-el" />
    <Kol d="M48 60C54.500 62 56 65.500 55 70" />
    <path d={GOVDE} fill="#FFC72C" />
    <ellipse cx="32" cy="64" rx="11.5" ry="10.5" fill="#FFF6DD" />
    <clipPath id="faz-govde">
      <path d={GOVDE} />
    </clipPath>
    <ellipse cx="32" cy="38" rx="21" ry="18.2" fill="#F2B200" opacity="0.55" clipPath="url(#faz-govde)" />
    <g className="fz-kafa">
      <FazKafa />
    </g>
  </svg>
)
