'use client'

import { useAuth } from '@clerk/nextjs'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiFetch } from './client'
import { useMeKey } from './keys'

/* ─────────────────────────────────────────────────────────────────────────────
   Les notifications de la cloche (module Recettes §12) — `GET /me/notifications`.

   Une notification n'est qu'un `type` et ce qu'elle concerne (`subjectType`,
   `subjectId`) : c'est l'écran qui la formule. Jamais d'allergie ni de donnée
   personnelle dedans. Dans l'application seulement : aucun e-mail.
   ───────────────────────────────────────────────────────────────────────────── */

export interface AppNotification {
  id: string
  type: string
  subjectType: string
  subjectId: string
  readAt: string | null
  createdAt: string
}

interface NotificationPage {
  data: AppNotification[]
  unreadCount: number
}

/**
 * Le titre d'une notification d'après son `type`. Chaque lot Recettes ajoute
 * les siens ici (conflit d'allergie, liste de courses…).
 */
const TITRES: Record<string, string> = {
  'shopping_list.sent': 'Votre liste de courses est prête à vérifier',
  'shopping_list.updated': 'Votre liste de courses a été mise à jour',
  'shopping_list.final_received': 'Un client a renvoyé sa liste de courses',
  'shopping_list.marks_updated': 'Votre client a avancé sur la liste de courses',
  'shopping_list.reply': 'Votre batch cooker a répondu à vos commentaires',
  'allergy.conflict': 'Un plat de votre commande est à remplacer (allergie)',
  'mission.allergy_conflict': 'Un plat d’une prestation est à remplacer (allergie du client)',
  recipe_allergens_changed:
    'Les allergènes de ce plat ont changé (liste commune mise à jour) : confirmez-les à nouveau.',
  ingredient_validated: 'Votre ingrédient a rejoint la liste commune.',
  ingredient_merged: 'Votre ingrédient a été remplacé par un ingrédient de la liste commune.',
  recipes_migrated:
    'Vos recettes sont passées au nouveau format : quelques lignes sont à vérifier.',
  // Le client fait ses courses (29/11) : sa liste ne lui est pas envoyée, elle l'attend.
  'shopping_list.ready': 'Votre liste de courses est prête',
  // La version finale : figée par le batch cooker, la même des deux côtés.
  'shopping_list.final_sent': 'Votre batch cooker a envoyé la version finale de votre liste de courses',
  // MajorD 17/12 : le batch cooker a changé les plats, le client est prévenu.
  'booking.meals_changed': 'Votre batch cooker a changé les plats de votre session.',
  // Recettes lot 3 (LF-0272) : la session est réalisée.
  'conservation.ready': 'Votre session est réalisée : voici jusqu’à quand manger vos plats.',
  // Le menu qui se souvient (22/12) : dans l'application seulement, jamais par e-mail.
  'meal_plan.ready': 'Votre menu de la semaine est prêt, d’après ce que vous avez aimé.',
  'allergy.to_declare':
    'Un de vos messages parle d’une allergie absente de votre profil : vérifiez vos allergies.',
  // Recettes lot 4 (LF-0285) : les rappels de la liste de courses.
  'shopping_list.reminder_send':
    'Une prestation approche : envoyez la liste de courses à votre client.',
  'shopping_list.reminder_answer':
    'Vérifiez votre liste de courses et renvoyez-la avant demain midi.',
  'shopping_list.frozen': 'Votre liste de courses est figée : votre batch cooker fait les courses.',
  'groceries.reminder':
    'La liste est figée : faites les courses et validez-les avant la prestation.',
  // Recettes lot 6 : les courses payées à part.
  'groceries.card_needed': 'Votre batch cooker fera vos courses : enregistrez la carte qui les paiera.',
  'groceries.chef_account_needed':
    'Un client attend son Budget Courses : finalisez votre compte de paiement Stripe.',
  'groceries.hold_placed': 'Votre Budget Courses est réservé sur votre carte (empreinte).',
  'groceries.budget_guaranteed': 'Le client a réservé son Budget Courses sur sa carte.',
  'groceries.hold_failed': 'Votre carte a refusé l’empreinte : authentifiez-vous ou changez de carte.',
  'groceries.notice': 'Vos courses vont être faites : confirmez-les ou annulez-les avant l’heure limite.',
  'groceries.confirm_needed': 'Votre batch cooker attend votre réponse pour faire les courses.',
  'groceries.confirmed': 'Le client a confirmé les courses : vous pouvez les faire.',
  'groceries.awaiting_client': 'En attente du client : ne faites pas encore les courses.',
  'groceries.cancelled': 'Les courses sont annulées : la session est maintenue.',
  'groceries.receipts_submitted': 'Les tickets de vos courses sont déposés : 48 h pour contester une ligne.',
  'groceries.line_contested': 'Le client conteste une ligne de vos tickets.',
  'groceries.contest_decided': 'Lab’s Food a tranché une contestation de courses.',
  'groceries.captured': 'Les courses sont prélevées au centime près.',
  // Sur-mesure (15/11) : les plats express d'une prestation réalisée.
  'express_dish.decide':
    'Prestation réalisée : gardez ou retirez les plats express écrits pour cette demande.',
  // Avis clients : l'invitation (le lendemain), le dernier jour, l'avis reçu, la décision.
  'review.invite': 'Comment s’est passée votre session ? Donnez votre avis.',
  'review.last_day': 'Dernier jour pour noter votre session.',
  'review.received': 'Un client a laissé un avis sur votre prestation.',
  'review.decision': 'Lab’s Food a examiné un avis signalé.',
  // Les alertes critiques (06/12) : elles partent aussi par e-mail.
  'booking.cancelled': 'Une session est annulée.',
  // Carte refusée ou jamais enregistrée à la réservation (23/12) : aussi par e-mail.
  'booking.card_failed':
    'Votre banque n’a pas validé votre carte : réessayez pour envoyer votre demande.',
  'booking.card_abandoned': 'Votre demande n’est pas partie : aucune carte n’a été enregistrée.',
  'booking.withdrawn': 'Votre client s’est rétracté : la prestation est annulée.',
  'booking.meal_replaced': 'Votre client a remplacé un plat (allergie) : revoyez la liste de courses.',
  // Propositions d'un batch cooker (15/12) : le client répond sous 72 h.
  'booking.proposed': 'Votre batch cooker vous propose une session : acceptez-la ou refusez-la.',
  'booking.proposal_accepted': 'Votre client a accepté la session proposée.',
  'booking.proposal_declined': 'Votre client a refusé la session proposée.',
  'booking.proposal_expired': 'Une session proposée est restée sans réponse : elle est annulée.',
  // Reports (17/12) : l'un propose, l'autre répond ; l'équipe peut déplacer elle-même.
  'booking.reschedule_proposed': 'Une autre date est proposée pour votre session : acceptez-la ou refusez-la.',
  'booking.reschedule_proposed_late':
    'Report de dernière minute proposé : répondez dans les 12 h, sinon la session garde sa date.',
  'booking.reschedule_accepted': 'La nouvelle date est acceptée : la session est déplacée.',
  'booking.reschedule_declined': 'La nouvelle date est refusée : la session garde sa date.',
  'booking.reschedule_expired': 'Le report proposé est resté sans réponse : la session garde sa date.',
  'booking.rescheduled_by_team': 'L’équipe Lab’s Food a déplacé votre session.',
  'groceries.moved': 'La session est déplacée : l’empreinte des courses sera reposée avant la nouvelle date.',
  // Frais d'annulation tardive (CGV art. 16, 17/12).
  'booking.cancellation_fee_on_hold':
    'Motif grave noté : envoyez votre justificatif sous 5 jours, rien n’est débité d’ici là.',
  'booking.cancellation_fee_due': 'Des frais d’annulation sont à régler.',
  // Sessions régulières (27/12) : le client confirme chaque session.
  'booking_series.to_confirm': 'Votre prochaine session est à confirmer : le créneau vous est gardé.',
  'booking_series.confirm_reminder':
    'Dernier rappel : confirmez votre prochaine session, sinon le créneau est libéré.',
  'booking_series.date_proposed': 'Votre batch cooker vous propose une autre date : confirmez-la si elle vous va.',
  'booking_series.date_unavailable':
    'Votre batch cooker n’est plus disponible à une de vos dates : choisissez un autre jour.',
  'booking_series.date_released': 'Un créneau non confirmé a été libéré, sans frais.',
  'booking_series.ended': 'Des sessions régulières sont arrêtées : leurs créneaux sont libérés.',
  'booking_series.paused': 'Un client régulier a mis ses sessions en pause.',
  'booking_series.resumed': 'Un client régulier reprend ses sessions.',
  // Formules et tarifs (08/12) : l'équipe a ajouté, modifié ou retiré une formule.
  'service_offer.admin_changed': 'L’équipe Lab’s Food a modifié vos formules et tarifs.',
  // Codes, parrainage et cartes cadeaux (23/12).
  'referral.rewarded':
    'Votre filleul a réglé sa session : votre réduction vous attend pour la prochaine.',
  'referral.rewarded_chef':
    'Votre parrainage est validé : une réduction sur votre commission vous attend.',
  'code.applied_by_team': 'L’équipe Lab’s Food vous a accordé une réduction.',
  'gift_card.added_by_team': 'Une carte cadeau a été ajoutée à votre compte.',
  'payout.adjusted':
    'Un client a été remboursé : votre part sur cette prestation baisse dans la même proportion.',
  // Avance immédiate (28/12) : ce que l'équipe attend du client, ou a corrigé pour lui.
  'urssaf_dossier.form': 'Remplissez votre formulaire pour ne payer que la moitié de vos sessions.',
  'urssaf_dossier.correction': 'Une information de votre formulaire d’avance immédiate est à corriger.',
  'urssaf_dossier.acceptance': 'Validez l’e-mail de l’URSSAF pour activer votre avance immédiate.',
  'urssaf_dossier.corrected': 'Notre équipe a corrigé votre formulaire d’avance immédiate.',
  'chef_statement.ready': 'Votre relevé du mois est disponible',
  'chef_subscription.invoice_ready': 'Votre facture d’abonnement est disponible',
  'chef_subscription.payment_failed':
    'Votre abonnement n’a pas pu être prélevé : réglez le mois dans Mode de rémunération.',
}

export const notificationTitle = (type: string) => TITRES[type] ?? 'Nouvelle notification'

/** Où mène une notification : la page où l'on agit. */
const LIENS: Record<string, (subjectId: string) => string> = {
  'shopping_list.sent': () => '/espace-client/courses',
  'shopping_list.ready': () => '/espace-client/courses',
  'shopping_list.final_sent': () => '/espace-client/courses',
  'shopping_list.updated': () => '/espace-client/courses',
  'shopping_list.final_received': () => '/espace-chef/prestations',
  'shopping_list.marks_updated': () => '/espace-chef/prestations',
  'shopping_list.reply': () => '/espace-client/courses',
  'allergy.conflict': (id) => `/espace-client/commandes/${id}`,
  'mission.allergy_conflict': () => '/espace-chef/prestations',
  // Le sujet est le plat : sa fiche, où l'on confirme de nouveau les allergènes.
  recipe_allergens_changed: (id) => (id ? `/espace-chef/recettes/${id}` : '/espace-chef/recettes'),
  ingredient_validated: () => '/espace-chef/ingredients',
  ingredient_merged: () => '/espace-chef/ingredients',
  recipes_migrated: () => '/espace-chef/recettes',
  'booking.meals_changed': (id) => `/espace-client/commandes/${id}`,
  'conservation.ready': () => '/espace-client/frigo',
  // Artemis : le menu du dimanche, et une allergie dite dans un message.
  'meal_plan.ready': () => '/espace-client/ma-semaine/assistant',
  'allergy.to_declare': () => '/espace-client/profil#allergies',
  'shopping_list.reminder_send': () => '/espace-chef/prestations',
  'shopping_list.reminder_answer': () => '/espace-client/courses',
  'shopping_list.frozen': () => '/espace-client/courses',
  'groceries.reminder': () => '/espace-chef/prestations',
  'groceries.card_needed': (id) => `/espace-client/commandes/${id}`,
  'groceries.chef_account_needed': () => '/espace-chef/remuneration',
  'groceries.hold_placed': (id) => `/espace-client/commandes/${id}`,
  'groceries.hold_failed': (id) => `/espace-client/commandes/${id}`,
  'groceries.notice': (id) => `/espace-client/commandes/${id}`,
  'groceries.confirm_needed': (id) => `/espace-client/commandes/${id}`,
  'groceries.receipts_submitted': (id) => `/espace-client/commandes/${id}`,
  'groceries.budget_guaranteed': () => '/espace-chef/prestations',
  'groceries.confirmed': () => '/espace-chef/prestations',
  'groceries.awaiting_client': () => '/espace-chef/prestations',
  'groceries.line_contested': () => '/espace-chef/prestations',
  'express_dish.decide': () => '/espace-chef/recettes#plats-express',
  'review.invite': (id) => `/espace-client/commandes/${id}#avis`,
  'review.last_day': (id) => `/espace-client/commandes/${id}#avis`,
  'review.received': () => '/espace-chef/avis',
  'booking_series.to_confirm': (id) => `/espace-client/commandes/confirmer/${id}`,
  'booking_series.confirm_reminder': (id) => `/espace-client/commandes/confirmer/${id}`,
  'booking_series.date_proposed': (id) => `/espace-client/commandes/confirmer/${id}`,
  'booking_series.date_unavailable': () => '/espace-client/commandes',
  'booking_series.date_released': () => '/espace-client/commandes',
  'booking_series.paused': () => '/espace-chef/agenda',
  'booking_series.resumed': () => '/espace-chef/agenda',
  'booking.card_failed': (id) => `/espace-client/commandes/${id}`,
  'booking.card_abandoned': (id) => `/espace-client/commandes/${id}`,
  'booking.withdrawn': (id) => `/espace-chef/prestations?prestation=${id}`,
  'booking.meal_replaced': (id) => `/espace-chef/prestations?prestation=${id}`,
  'service_offer.admin_changed': () => '/espace-chef/tarifs',
  'referral.rewarded': () => '/espace-client/compte?onglet=codes',
  'referral.rewarded_chef': () => '/espace-chef/vitrine',
  'code.applied_by_team': () => '/espace-client/compte?onglet=codes',
  'gift_card.added_by_team': () => '/espace-client/compte?onglet=codes',
  'payout.adjusted': (id) => `/espace-chef/prestations?prestation=${id}`,
  'urssaf_dossier.form': () => '/espace-client/compte/avance-immediate',
  'urssaf_dossier.correction': () => '/espace-client/compte/avance-immediate',
  'urssaf_dossier.acceptance': () => '/espace-client/compte/avance-immediate',
  'urssaf_dossier.corrected': () => '/espace-client/compte/avance-immediate',
  'chef_statement.ready': () => '/espace-chef/revenus',
  'chef_subscription.invoice_ready': () => '/espace-chef/revenus',
  'chef_subscription.payment_failed': () => '/espace-chef/remuneration',
  'booking.cancellation_fee_on_hold': (id) => `/espace-client/commandes/${id}`,
  'booking.cancellation_fee_due': (id) => `/espace-client/commandes/${id}`,
  'booking.proposed': (id) => `/espace-client/commandes/${id}`,
  'booking.proposal_accepted': (id) => `/espace-chef/prestations?prestation=${id}`,
  'booking.proposal_declined': (id) => `/espace-chef/prestations?prestation=${id}`,
}

/**
 * Lot 6 : le client et le batch cooker reçoivent ces types-là ; chacun va à sa page,
 * selon l'espace où il lit la cloche.
 */
const PARTAGES = new Set([
  'groceries.cancelled',
  'groceries.contest_decided',
  'groceries.captured',
  'booking.cancelled',
  'booking.proposal_expired',
  // Reports (17/12) : envoyés à l'un ou l'autre, chacun va à sa fiche.
  'booking.reschedule_proposed',
  'booking.reschedule_proposed_late',
  'booking.reschedule_accepted',
  'booking.reschedule_declined',
  'booking.reschedule_expired',
  'booking.rescheduled_by_team',
  'groceries.moved',
])

export const notificationHref = (
  type: string,
  subjectId = '',
  pathname = '',
): string | undefined =>
  PARTAGES.has(type)
    ? pathname.startsWith('/espace-chef')
      ? `/espace-chef/prestations${subjectId ? `?prestation=${subjectId}` : ''}`
      : `/espace-client/commandes/${subjectId}`
    : type === 'review.decision'
      ? // Le sujet est l'avis : chacun le retrouve dans son espace.
        pathname.startsWith('/espace-chef')
        ? '/espace-chef/avis'
        : '/espace-client/commandes'
      : type === 'booking_series.ended'
        ? // Le sujet est la série : chacun retrouve ses dates dans son espace.
          pathname.startsWith('/espace-chef')
          ? '/espace-chef/agenda'
          : '/espace-client/commandes'
        : LIENS[type]?.(subjectId)

export function useNotifications() {
  const apiFetch = useApiFetch()
  const { isLoaded, isSignedIn } = useAuth()
  const meKey = useMeKey()

  return useQuery({
    queryKey: [...meKey, 'notifications'],
    queryFn: () => apiFetch<NotificationPage>('/me/notifications?limit=20'),
    enabled: isLoaded && !!isSignedIn,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  })
}

/** `POST /me/notifications/{id}/read` — une fois : une notification lue le reste. */
export function useMarkNotificationRead() {
  const apiFetch = useApiFetch()
  const qc = useQueryClient()
  const meKey = useMeKey()

  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<AppNotification>(`/me/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...meKey, 'notifications'] })
    },
  })
}
