// Google kimlik jetonu (ID token) doğrulaması: Google'ın açık anahtarıyla RS256 imzası ve iddialar.
import { b64uCoz, enc } from "./ortak.js"

const ISS = new Set(["accounts.google.com", "https://accounts.google.com"])
const CERTS = "https://www.googleapis.com/oauth2/v3/certs"
let JWKS = null

const YENILE_ARASI_MS = 60_000

/** Google'ın imza anahtarı; bir saat önbellekte tutulur, tanınmayan kid gelirse en çok dakikada bir yenilenir. */
async function googleAnahtar(kid) {
  const simdi = Date.now()
  const eksik = JWKS && !JWKS.keys.some(k => k.kid === kid) && simdi - JWKS.t > YENILE_ARASI_MS
  if (!JWKS || simdi - JWKS.t > 3600e3 || eksik) {
    const r = await fetch(CERTS)
    if (!r.ok) throw new Error("jwks")
    JWKS = { t: simdi, keys: (await r.json()).keys || [] }
  }
  return JWKS.keys.find(k => k.kid === kid) || null
}

const jsonParca = p => JSON.parse(new TextDecoder().decode(b64uCoz(p)))

/** JWT'nin başlık ve gövdesi; bozuksa null. */
function coz(parca) {
  try {
    return { bas: jsonParca(parca[0]), y: jsonParca(parca[1]) }
  } catch {
    return null
  }
}

async function imzaGecerli(jwk, parca) {
  const k = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  )
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5", k, b64uCoz(parca[2]), enc.encode(parca[0] + "." + parca[1]))
}

/** Bu istemci için verilmiş, süresi geçmemiş, e-postası doğrulanmış Google jetonu mu. */
function iddialarGecerli(y, aud) {
  const simdi = Date.now() / 1000
  return (
    y.aud === aud &&
    ISS.has(y.iss) &&
    y.exp > simdi &&
    y.iat < simdi + 300 &&
    Boolean(y.sub) &&
    Boolean(y.email) &&
    y.email_verified === true
  )
}

/** Jeton geçerliyse iddiaları (sub, email…), değilse null. */
export async function googleDogrula(jeton, aud) {
  const parca = String(jeton || "").split(".")
  if (parca.length !== 3 || jeton.length > 4096) return null
  const j = coz(parca)
  if (j?.bas.alg !== "RS256" || !j.bas.kid) return null
  const jwk = await googleAnahtar(j.bas.kid)
  if (!jwk || !(await imzaGecerli(jwk, parca))) return null
  return iddialarGecerli(j.y, aud) ? j.y : null
}
