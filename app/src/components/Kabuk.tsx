// Ana siteyle (site/index.html) aynı üst çubuk ve bölüm çubuğu. Diğer bölümler henüz ana sitede olduğu için bağlantılar oraya gider.
const Ikon = ({ d }: { d: React.ReactNode }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
const BOLUM: { id: string; ad: string; href: string; ikon: React.ReactNode }[] = [
  { id: "harita", ad: "Harita", href: "/harita/", ikon: <Ikon d={<><path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5z" /><path d="M9 4v13.5M15 6.5V20" /></>} /> },
  { id: "rota", ad: "Rota planla", href: "/rota/", ikon: <Ikon d={<><path d="M1.5 22 6.5 3" /><path d="M14 22 10 3" /><path d="M7.8 21.5v-2.4M8 15.6v-2.2M8.2 10.2V8.4M8.3 5.6v-1" strokeWidth={1.7} /><path d="M19 14.6s-3.8-3.3-3.8-6.4a3.8 3.8 0 0 1 7.6 0c0 3.1-3.8 6.4-3.8 6.4z" /><path d="m19.6 6.2-1.4 2.1H20l-1.4 2.1" strokeWidth={1.4} /></>} /> },
  { id: "kamp", ad: "Kampanyalar", href: "/kampanya/", ikon: <Ikon d={<><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><path d="M7.5 7.5h.01" /></>} /> },
  { id: "profil", ad: "Profilim", href: "/#g=profil", ikon: <Ikon d={<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></>} /> },
]

export function UstCubuk({ sag }: { sag?: React.ReactNode } = {}) {
  return (
    <header className="flex h-[54px] shrink-0 items-center border-b border-border bg-card/95 px-2.5 pt-[var(--ust-bosluk)] box-content">
      <a href="/harita/" className="flex min-h-11 items-center gap-1.5 px-0.5 text-[21px] font-extrabold tracking-tight text-foreground no-underline">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M13.5 2 4 13.5h6.2L9.5 22 20 9.8h-6.4z" fill="#FFC800" stroke="#E0A100" strokeWidth={1} strokeLinejoin="round" /></svg>
        <span>Watt<b className="text-fill-strong">Kaç</b></span><span className="sr-only"> · Harita</span>
      </a>
      {sag}
    </header>
  )
}

export function BolumCubugu({ secili }: { secili: string }) {
  return (
    <nav className="wk-nav" aria-label="Bölümler">
      {BOLUM.map(b => <a key={b.id} href={b.href} aria-label={b.ad} title={b.ad} aria-current={b.id === secili ? "page" : undefined}>{b.ikon}</a>)}
    </nav>
  )
}
