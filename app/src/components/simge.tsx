// Simge setinden (harita/semboller.ts, sayfada bir kez çizilir) <use> ile simge.

export const U = ({ id }: { id: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <use href={"#" + id} />
  </svg>
)

/** Sık kullanılan simgeler. */
export const IC = {
  banka: <U id="c-kart" />,
  ag: <U id="c-uyg" />,
  uygulama: <U id="c-uyg" />,
  saat: <U id="c-saat" />,
  geri: <U id="c-geri" />,
  x: <U id="c-x" />,
  mesaj: <U id="c-mesaj" />,
  bilgi: <U id="c-bilgi" />,
} as const
