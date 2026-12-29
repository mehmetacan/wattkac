// Instagram izlemeyi (.github/workflows/ig-izle.yml) zamanında başlatır. GitHub'ın kendi zamanlayıcısı "saatte bir"i
// 4–8 saate kadar geciktiriyor; Cloudflare zamanlayıcısı iş akışını workflow_dispatch ile tetikler.
// Gizli anahtar: GH_IG_TETIK_TOKEN (yalnızca bu depo, Actions: Read and write). Yoksa hiçbir şey yapmaz.
export const IG_CRON = "7,37 * * * *"
const UC = "https://api.github.com/repos/mehmetacan/wattkac/actions/workflows/ig-izle.yml/dispatches"

/** İş akışını başlatır; başlatıldıysa true. Hata yalnızca durum koduyla günlüğe yazılır (anahtar yazılmaz). */
export async function igTetikle(env) {
  if (!env.GH_IG_TETIK_TOKEN) return false
  const r = await fetch(UC, {
    method: "POST",
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${env.GH_IG_TETIK_TOKEN}`,
      "content-type": "application/json",
      "user-agent": "wattkac-worker",
      "x-github-api-version": "2022-11-28",
    },
    body: JSON.stringify({ ref: "main" }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) console.error("ig-izle başlatılamadı:", r.status)
  return r.ok
}
