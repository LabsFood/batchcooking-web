'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from '@/lib/api/client'
import { useMeKey } from '@/lib/api/keys'
import { abonnementAJour, abonner } from './abonnement'

/* ─────────────────────────────────────────────────────────────────────────────
   Les notifications sur ce téléphone (`/me/push`). Les recevoir se règle par appareil :
   chacun accepte dans la fenêtre de son navigateur. Les sujets se règlent pour le compte.
   ───────────────────────────────────────────────────────────────────────────── */

export type EtatNotifications =
  | 'actives'
  | 'inactives'
  /** Refusées dans le navigateur : lui seul peut revenir dessus. */
  | 'bloquees'
  /** iPhone : seule l'application installée peut en recevoir. */
  | 'a-installer'
  | 'impossibles'

/** Les sujets de l'API ; ceux de l'équipe (`todo`) ne concernent que la console. */
export type SujetNotifications = 'messages' | 'requests' | 'bookings' | 'groceries' | 'money'

interface Lecture {
  publicKey: string | null
  /** Les sujets coupés. */
  coupes: string[]
  etat: EtatNotifications
}

type Appel = <T>(chemin: string, options?: { method?: 'PUT' | 'PATCH' | 'DELETE'; body?: unknown }) => Promise<T>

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
    queryFn: async (): Promise<Lecture> => {
      const { publicKey, mutedTopics: coupes = [] } = await apiFetch<{
        publicKey: string | null
        mutedTopics?: string[]
      }>('/me/push')
      if (!notificationsPossibles()) {
        return { publicKey, coupes, etat: surIphone() ? 'a-installer' : 'impossibles' }
      }
      if (Notification.permission === 'denied') return { publicKey, coupes, etat: 'bloquees' }
      const sw = await navigator.serviceWorker.getRegistration()
      const abo = publicKey && sw ? await abonnementAJour(sw, publicKey) : null
      if (!abo) return { publicKey, coupes, etat: 'inactives' }
      // Le navigateur renouvelle parfois son adresse : l'API garde la dernière.
      await envoyer(apiFetch, abo)
      return { publicKey, coupes, etat: 'actives' }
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

  const choisir = useMutation({
    mutationFn: ({ sujet, oui }: { sujet: SujetNotifications; oui: boolean }) =>
      apiFetch('/me/push/topics', { method: 'PATCH', body: { topic: sujet, enabled: oui } }),
    // L'interrupteur bouge tout de suite ; un refus le remet où il était.
    onMutate: async ({ sujet, oui }) => {
      await qc.cancelQueries({ queryKey: cle })
      basculer(sujet, oui)
    },
    onError: (_erreur, { sujet, oui }) => basculer(sujet, !oui),
  })

  function basculer(sujet: SujetNotifications, oui: boolean) {
    qc.setQueryData<Lecture>(
      cle,
      (l) =>
        l && {
          ...l,
          coupes: oui ? l.coupes.filter((c) => c !== sujet) : [...l.coupes, sujet],
        },
    )
  }

  return { lecture: lecture.data?.publicKey ? lecture.data : null, changer, choisir }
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
