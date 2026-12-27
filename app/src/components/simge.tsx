// Simge setinden (harita/semboller.ts, sayfada bir kez çizilir) <use> ile simge.

export const U = ({ id, className }: { id: string; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <use href={"#" + id} />
  </svg>
)

/** Sık kullanılan simgeler. */
export const IC = {
  banka: <U id="c-kart" />,
  uygulama: <U id="c-uyg" />,
  saat: <U id="c-saat" />,
  geri: <U id="c-geri" />,
  x: <U id="c-x" />,
  mesaj: <U id="c-mesaj" />,
  bilgi: <U id="c-bilgi" />,
} as const
