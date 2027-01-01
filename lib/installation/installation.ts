'use client'

import { useSyncExternalStore } from 'react'

/* ─────────────────────────────────────────────────────────────────────────────
   Le site sur l'écran d'accueil du téléphone.

   - Android (Chrome) prévient que le site est installable (`beforeinstallprompt`)
     et ouvre sa propre fenêtre à notre demande.
   - iPhone n'a ni évènement ni bouton : seul le menu « Partager » installe.
   - Sur ordinateur, on ne propose rien.
   ───────────────────────────────────────────────────────────────────────────── */

/** `null` : rien à proposer (ordinateur, navigateur qui n'installe pas). */
export type EtatInstallation = 'installee' | 'android' | 'iphone' | null

interface InvitationChrome extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const CLE = 'labsfood:invitation-installation'
const EVENEMENT = 'labsfood:installation'
const JOUR_MS = 86_400_000

let invitation: InvitationChrome | null = null
/** Repli quand le stockage est refusé (navigation privée) : vaut pour cette visite. */
let reporteeMemoire = 0

const prevenir = () => window.dispatchEvent(new Event(EVENEMENT))

// Au chargement du fichier et non dans un effet : Chrome n'envoie l'évènement qu'une fois.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Pas de bandeau de Chrome sur le site public : l'invitation est dans l'espace.
    e.preventDefault()
    invitation = e as InvitationChrome
    prevenir()
  })
  window.addEventListener('appinstalled', () => {
    invitation = null
    prevenir()
  })
}

function lireEtat(): EtatInstallation {
  const ua = navigator.userAgent
  // Un iPad se présente comme un Mac, l'écran tactile le trahit.
  const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const android = /Android/.test(ua)
  if (!iphone && !android) return null
  if (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  ) {
    return 'installee'
  }
  if (iphone) return 'iphone'
  return invitation ? 'android' : null
}

function lireReportee(): boolean {
  if (Date.now() < reporteeMemoire) return true
  try {
    return Date.now() < Number(localStorage.getItem(CLE) ?? 0)
  } catch {
    return false
  }
}

function abonner(changement: () => void) {
  window.addEventListener(EVENEMENT, changement)
  return () => window.removeEventListener(EVENEMENT, changement)
}

export function useInstallation(): EtatInstallation {
  return useSyncExternalStore(abonner, lireEtat, () => null)
}

/** L'invitation de l'accueil a-t-elle été écartée ? « Oui » tant que le navigateur n'a pas répondu. */
export function useInvitationReportee(): boolean {
  return useSyncExternalStore(abonner, lireReportee, () => true)
}

/** N'invite plus pendant `jours`. L'installation reste dans les paramètres. */
export function reporterInvitation(jours: number) {
  reporteeMemoire = Date.now() + jours * JOUR_MS
  try {
    localStorage.setItem(CLE, String(reporteeMemoire))
  } catch {
    // Stockage refusé : la mémoire suffit pour cette visite.
  }
  prevenir()
}

/** Ouvre la fenêtre d'installation d'Android. Chrome ne la laisse servir qu'une fois. */
export async function installerSurAndroid() {
  const demande = invitation
  if (!demande) return
  await demande.prompt()
  const { outcome } = await demande.userChoice
  invitation = null
  if (outcome === 'dismissed') reporterInvitation(30)
  else prevenir()
}
