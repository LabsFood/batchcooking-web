'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from '@/lib/api/client'
import { useMeKey } from '@/lib/api/keys'
import { abonnementAJour, abonner } from './abonnement'

/* ─────────────────────────────────────────────────────────────────────────────
   Les notifications sur ce téléphone (`/me/push`). Le réglage vaut pour l'appareil, pas
   pour le compte : chacun accepte dans la fenêtre de son navigateur.
   ───────────────────────────────────────────────────────────────────────────── */

export type EtatNotifications =
  | 'actives'
  | 'inactives'
  /** Refusées dans le navigateur : lui seul peut revenir dessus. */
  | 'bloquees'
  /** iPhone : seule l'application installée peut en recevoir. */
  | 'a-installer'
  | 'impossibles'

type Appel = <T>(chemin: string, options?: { method?: 'PUT' | 'DELETE'; body?: unknown }) => Promise<T>

const surIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent)

const notificationsPossibles = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window

export const notificationsAcceptees = () =>
  notificationsPossibles() && Notification.permission === 'granted'

async function abonnement(): Promise<PushSubscription | null> {
  const sw = await navigator.serviceWorker.getRegistration()
  return (await sw?.pushManager.getSubscription()) ?? null
}

async function envoyer(apiFetch: Appel, abo: PushSubscription) {
  const { endpoint, keys } = abo.toJSON()
  await apiFetch('/me/push/subscriptions', {
    method: 'PUT',
    body: { endpoint, p256dh: keys?.p256dh, auth: keys?.auth },
  })
}

/** `null` tant que l'API n'a pas de clé : l'écran ne propose rien. */
export function useNotificationsTelephone(actif = true) {
  const apiFetch = useApiFetch() as Appel
  const qc = useQueryClient()
  const { isSignedIn } = useAuth()
  const cle = [...useMeKey(), 'notifications-telephone']

  const lecture = useQuery({
    queryKey: cle,
    enabled: actif && !!isSignedIn,
    retry: false,
    queryFn: async (): Promise<{ publicKey: string | null; etat: EtatNotifications }> => {
      const { publicKey } = await apiFetch<{ publicKey: string | null }>('/me/push')
      if (!notificationsPossibles()) {
        return { publicKey, etat: surIphone() ? 'a-installer' : 'impossibles' }
      }
      if (Notification.permission === 'denied') return { publicKey, etat: 'bloquees' }
      const sw = await navigator.serviceWorker.getRegistration()
      const abo = publicKey && sw ? await abonnementAJour(sw, publicKey) : null
      if (!abo) return { publicKey, etat: 'inactives' }
      // Le navigateur renouvelle parfois son adresse : l'API garde la dernière.
      await envoyer(apiFetch, abo)
      return { publicKey, etat: 'actives' }
    },
  })

  const changer = useMutation({
    mutationFn: async (oui: boolean) => {
      if (!oui) return retirerCeTelephone(apiFetch)
      // Avant toute attente réseau : la fenêtre du navigateur exige un geste tout juste fait.
      if ((await Notification.requestPermission()) !== 'granted') return
      const publicKey = lecture.data?.publicKey
      if (!publicKey) return
      const sw = await navigator.serviceWorker.ready
      const abo = await abonner(sw, publicKey)
      try {
        await envoyer(apiFetch, abo)
      } catch (erreur) {
        await abo.unsubscribe()
        throw erreur
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: cle }),
  })

  return { lecture: lecture.data?.publicKey ? lecture.data : null, changer }
}

/** Au réglage et à la déconnexion : le prochain compte ne reçoit pas les avis du précédent. */
export async function retirerCeTelephone(apiFetch: Appel): Promise<void> {
  if (!notificationsPossibles()) return
  const abo = await abonnement()
  if (!abo) return
  // D'abord le téléphone : même si l'API ne répond pas, il ne reçoit plus rien.
  await abo.unsubscribe()
  await apiFetch('/me/push/subscriptions', { method: 'DELETE', body: { endpoint: abo.endpoint } })
}
