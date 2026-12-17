/*
 * Où renvoyer quelqu'un après sa connexion ou son inscription.
 *
 * La page de connexion reçoit sa destination dans `?next=` (nos liens) ou
 * `?redirect_url=` (le middleware Clerk). Mais Clerk change d'adresse à chaque
 * étape (`/auth/login/factor-one`, `/factor-two`, `/auth/register/verify-…`) et
 * ne garde pas ce paramètre : arrivée à la dernière étape, la page ne savait
 * plus où aller et renvoyait sur le tableau de bord. Une cliente y a perdu les
 * plats qu'elle venait de choisir (LF-2026-0002, 17/12).
 *
 * La destination est donc gardée dans l'onglet (`sessionStorage`) dès l'entrée
 * et relue aux étapes suivantes. Ce n'est qu'un chemin du site, rien de
 * sensible ; elle expire au bout d'une heure et s'efface une fois utilisée.
 *
 * Sécurité : seul un chemin de ce site est accepté (« redirection ouverte »).
 * `?next=https://autre-site…` ou `//autre-site` est ignoré : sans cela, un lien
 * piégé renverrait la personne hors de Lab’s Food juste après sa connexion.
 */

const CLE = 'lf:retour-connexion'
const DUREE_MS = 60 * 60 * 1000

/**
 * Le chemin interne que désigne `valeur`, ou `null`.
 *
 * Accepte `/chemin?requete#ancre`, et une adresse absolue seulement si elle est
 * sur ce site (c'est ce que le middleware Clerk envoie) : elle est ramenée à
 * son chemin. Refuse tout le reste, `//hote`, `/\hote`, les schémas
 * (`javascript:`…) et les caractères de contrôle.
 */
export function cheminInterne(valeur: string | null | undefined): string | null {
  if (!valeur) return null
  const brut = valeur.trim()
  if (!brut || brut.length > 2000) return null
  if (/[\u0000-\u001f\u007f\\]/.test(brut)) return null
  if (typeof window === 'undefined') {
    return brut.startsWith('/') && !brut.startsWith('//') ? brut : null
  }
  let url: URL
  try {
    url = new URL(brut, window.location.origin)
  } catch {
    return null
  }
  if (url.origin !== window.location.origin) return null
  const chemin = `${url.pathname}${url.search}${url.hash}`
  // Revenir sur la connexion elle-même tournerait en rond.
  if (chemin.startsWith('/auth/')) return null
  return chemin
}

type Garde = { chemin: string; at: number }

function lire(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const garde = JSON.parse(window.sessionStorage.getItem(CLE) ?? 'null') as Garde | null
    if (!garde || typeof garde.at !== 'number' || Date.now() - garde.at > DUREE_MS) return null
    return cheminInterne(garde.chemin)
  } catch {
    return null
  }
}

function garder(chemin: string) {
  try {
    window.sessionStorage.setItem(CLE, JSON.stringify({ chemin, at: Date.now() } satisfies Garde))
  } catch {
    // Navigation privée stricte : on garde au moins le paramètre de l'adresse.
  }
}

/** Efface la destination gardée. */
export function oublierRetour() {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(CLE)
  } catch {
    // rien à effacer
  }
}

/**
 * La destination de la page de connexion ou d'inscription, à donner à Clerk.
 *
 * - Un `?next=` ou `?redirect_url=` valide l'emporte, et il est gardé pour les
 *   étapes suivantes.
 * - Sur une étape de Clerk (`/auth/login/…`), on relit celle gardée.
 * - Sur la page d'entrée sans destination, on efface l'ancienne : une connexion
 *   ordinaire ne doit pas renvoyer vers une réservation commencée plus tôt.
 */
export function destinationConnexion(
  params: URLSearchParams,
  pageEntree: string,
  parDefaut: string,
): string {
  if (typeof window === 'undefined') return parDefaut
  const demandee = cheminInterne(params.get('next')) ?? cheminInterne(params.get('redirect_url'))
  if (demandee) {
    garder(demandee)
    return demandee
  }
  if (window.location.pathname.replace(/\/$/, '') === pageEntree) {
    oublierRetour()
    return parDefaut
  }
  return lire() ?? parDefaut
}

/**
 * Pour `/apres-connexion` : la destination gardée, consommée. `null` s'il n'y en
 * a pas.
 */
export function prendreRetour(): string | null {
  const chemin = lire()
  oublierRetour()
  return chemin
}

/** Un lien vers la connexion ou l'inscription qui garde la destination. */
export function avecRetour(page: string, chemin: string | null): string {
  return chemin ? `${page}?next=${encodeURIComponent(chemin)}` : page
}
