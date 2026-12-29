// Hareketli Faz: faz-parca.webp içindeki 12 parça üst üste durur (4 sütun, 3 satır), hareketleri faz.css'tedir.
import "./faz.css"

const Parca = ({ ad }: { ad: string }) => <i className={`w-${ad}`} />

/** dusun: yanıt hazırlanırken kuyruğunu sallar. Süstür, ekran okuyucuya okunmaz. */
export const FazCanli = ({ dusun }: { dusun: boolean }) => (
  <div className="faz" data-dusun={dusun || undefined} aria-hidden="true">
    <Parca ad="kuyruk" />
    <Parca ad="govde" />
    <div className="w-bas">
      <Parca ad="kulak-sol" />
      <Parca ad="kulak-sag" />
      <Parca ad="yuz" />
      <Parca ad="goz-sol" />
      <Parca ad="kapak-sol" />
      <Parca ad="kirpik-sag" />
      <Parca ad="goz-sag" />
      <Parca ad="agiz" />
      <Parca ad="konus" />
    </div>
    <Parca ad="eller" />
  </div>
)
