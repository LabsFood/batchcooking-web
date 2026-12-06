'use client'

import { Suspense, use, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { fade } from '@/lib/motion'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeEuro,
  CalendarClock,
  CalendarPlus,
  Camera,
  CheckCircle2,
  ChefHat,
  Circle,
  Clock,
  FileText,
  Info,
  MapPin,
  MessageCircle,
  Receipt,
  RotateCw,
  ShieldCheck,
  ShoppingBasket,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { PaymentInvoiceList, PaymentInvoicesInfo } from '@/components/shared/PaymentInvoiceList'
import { useToast } from '@/components/shared/Toaster'
import {
  bookingCardUrls,
  bookingLabel,
  euros,
  hour,
  PAYMENT_METHOD_LABEL,
  useConfirmBookingCard,
  useStartBookingCard,
  useAnswerReschedule,
  useBookingIcs,
  useMissionShoppingList,
  useMyBooking,
  useUpdateMyBooking,
  type Booking,
  type BookingPhoto,
} from '@/lib/api/bookings'
import { aisleLabel } from '@/lib/recipe-fields'
import OptionalBadge from '@/components/shared/OptionalBadge'
import GroceriesClient from '@/components/client/GroceriesClient'
import { useGroceries } from '@/lib/api/groceries'
import { useAisles } from '@/lib/api/referentials'
import { AllergyBadge, AllergyConflicts } from '@/components/shared/AllergyStatus'
import { Prix } from '@/components/shared/Prix'
import { useChefPublic } from '@/lib/api/menus'
import { BookingReview } from '@/components/reviews/BookingReview'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { ApiError } from '@/lib/api/client'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { DOCUMENT_LABEL, useBookingDocument } from '@/lib/api/contract'
import { usePaymentOptions, usePaymentStatus } from '@/lib/api/payments'

/* ─────────────────────────────────────────────────────────────────────────────
   Le détail d'une commande — `GET /me/bookings/{id}`.

   La route a changé le 16/10 ; l'ancienne (`/bookings/me/bookings/{id}`, au
   segment doublé) est dépréciée. La nouvelle rend tout ce qui manquait :
   l'adresse, les consignes, le nom du batch cooker, ce qui a été payé, le
   reste à charge après crédit d'impôt — et la demande de report en cours, s'il
   y en a une.

   Trois règles de l'API tiennent cet écran :

   - **le paiement confirme.** Une commande `pending` tient son créneau 72 h ;
   - **les détails ne se changent que sur un `pending`**, et l'annulation n'est
     possible que si rien n'est payé, ou avant le début une fois confirmée ;
   - **un report se propose et se confirme**, et rien ne bouge dans les 48
     dernières heures.
   ───────────────────────────────────────────────────────────────────────────── */

/** Le parcours d'une prestation, tel que les statuts de l'API le décrivent. */
const FLOW = ['pending', 'confirmed', 'shopping', 'cooking', 'delivered'] as const

const STEP_LABEL: Record<string, string> = {
  pending: 'À régler',
  confirmed: 'Confirmée',
  shopping: 'Courses',
  cooking: 'En cuisine',
  delivered: 'Réalisée',
}

const longDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const query = useMyBooking(id)

  if (query.isPending) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-2xl bg-paper" />
        <div className="h-24 animate-pulse rounded-2xl bg-paper" />
        <div className="h-64 animate-pulse rounded-2xl bg-paper" />
      </div>
    )
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <UtensilsCrossed className="mx-auto h-8 w-8 text-ink-soft" aria-hidden />
        <h2 className="mt-4 font-display text-2xl font-bold text-navy">
          Session introuvable
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-mid">
          Elle n’existe plus, ou elle n’est pas rattachée à votre compte.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={() => query.refetch()} className="btn btn-outline text-xs">
            <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
          </button>
          <Link href="/espace-client/commandes" className="btn btn-primary text-xs">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Toutes mes sessions
          </Link>
        </div>
      </div>
    )
  }

  return <OrderDetail booking={query.data} />
}

function OrderDetail({ booking: b }: { booking: Booking }) {
  const toast = useToast()
  const courses = useMissionShoppingList(b.id)
  const groceries = useGroceries(b.id, 'client')
  const update = useUpdateMyBooking()
  const repondre = useAnswerReschedule('client')
  const ics = useBookingIcs()
  const [aAnnuler, setAAnnuler] = useState(false)
  const document = useBookingDocument()
  const retractation = b.withdrawal ?? null
  // La rétractation vit dans les paramètres du compte, plus ici.
  const documents = (b.documents ?? []).filter((d) => d.kind !== 'withdrawal-form')

  const ttc = euros(b.amountTtc ?? b.priceCents)
  /* Les courses ont leur ligne : l'API les facture à part depuis le 17/10, et
     elles disparaîtraient dans un total. */
  const prestation = euros(b.priceCents)
  const forfaitCourses = b.shoppingFeeCents ? euros(b.shoppingFeeCents) : null
  // Recettes lot 4 (LF-0293) : chaque ligne du récapitulatif à part, expliquée.
  const lignesEnPlus = [
    {
      label: 'Personnes en plus',
      cents: b.extraPersonsCents ?? 0,
      info: 'Les personnes au-delà de celles que la formule comprend.',
    },
    {
      // Réservations d'avant le 01/12 seulement : les portions ne se facturent plus.
      label: 'Portions en plus',
      cents: b.extraPortionsCents ?? 0,
      info: 'Les portions de chaque plat au-delà de celles que la formule comprend.',
    },
    {
      label: 'Plats en plus',
      cents: b.extraMealsCents ?? 0,
      info: 'Les plats au-delà de ceux que la formule comprend.',
    },
  ].filter((l) => l.cents > 0)
  /* Sous mandat de débours, le total des courses est ce que la carte paie (ou a payé) :
     pas le total déposé, qui compte les lignes sans ticket non acceptées et les
     contestations fondées. */
  const mandat = groceries.data?.applies && groceries.data.receiptsSubmittedAt
  const totalCoursesCents = mandat
    ? (groceries.data!.capture?.cents ?? groceries.data!.dueCents ?? b.groceriesAmountCents)
    : b.groceriesAmountCents
  const totalCourses = totalCoursesCents != null ? euros(totalCoursesCents) : null
  const reste = euros(b.amountAfterTax)
  const credit =
    b.amountTtc != null && b.amountAfterTax != null
      ? euros(b.amountTtc - b.amountAfterTax)
      : null
  const paye = euros(b.paidCents)
  /**
   * Quand le crédit d'impôt tombe, et donc ce que le client doit réellement
   * sortir.
   *
   * `amountAfterTax` est une projection : le total moins 50 %. Elle ne vaut
   * comme « reste à charge » qu'avec l'avance immédiate, où l'URSSAF déduit le
   * crédit au moment du paiement. En carte comme en titres CESU, le client
   * débourse le TTC et ne récupère les 50 % que l'année suivante, sur son
   * attestation fiscale. L'afficher comme un reste à charge lui annonçait la
   * moitié de ce qu'il allait payer, quel que soit le moyen choisi.
   *
   * La page de règlement fait déjà cette distinction, pas celle-ci : les deux
   * écrans se contredisaient.
   *
   * Sans `request`, c'est une réservation de l'ancien modèle, où l'on payait
   * pour confirmer, donc par carte : le cas se range avec elle.
   */
  const creditImmediat = b.request?.paymentMethod === 'avance_immediate'
  const resteAPayer =
    b.amountTtc != null ? euros(Math.max(0, b.amountTtc - (b.paidCents ?? 0))) : null

  // CGV V1 : une demande ne se règle pas avant la session ; seul l'ancien modèle « paie pour confirmer ».
  const aRegler = b.status === 'pending' && !b.request
  const arretee = b.status === 'cancelled' || b.status === 'disputed'
  // Le client fait ses courses : l'étape « Courses » du batch cooker n'existe pas.
  const parcours = FLOW.filter(
    (s) => s !== 'shopping' || !b.shoppingByClient || b.status === 'shopping',
  )
  const etape = parcours.indexOf(b.status as (typeof FLOW)[number])

  /**
   * Annuler : tant que rien n'est payé, ou avant le début si c'est confirmé.
   *
   * On ne compare pas l'heure ici : c'est l'API qui tient la vérité, et un
   * `Date.now()` pendant le rendu donnerait une réponse qui change d'un rendu
   * à l'autre. Le bouton reste donc offert sur une prestation confirmée, et
   * l'API répond `409` si elle a commencé — le message est affiché tel quel.
   */
  const annulable =
    ((b.status === 'pending' && !b.paidCents) || b.status === 'confirmed') &&
    // CGV V1 : pendant le délai, la rétractation (gratuite) passe devant l'annulation.
    !retractation?.open

  /** Un report proposé par le batch cooker attend une réponse. */
  const report =
    b.reschedule?.status === 'pending' && b.reschedule.proposedBy === 'chef'
      ? b.reschedule
      : null

  const groupes = courses.data?.groups ?? []
  // Les rayons en vigueur (l'API), dans l'ordre du magasin, à défaut la liste fixe.
  const aisles = useAisles()

  return (
    <div className="space-y-6">
      <Link
        href="/espace-client/commandes"
        className="inline-flex items-center gap-2 text-xs text-ink-mid hover:text-navy"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Toutes mes sessions
      </Link>

      <Suspense fallback={null}>
        <CheckoutOutcome />
        <CardReturn bookingId={b.id} />
      </Suspense>

      {b.request && <Demande booking={b} />}

      {/* ── Une demande de report attend votre réponse ──────────────────── */}
      {report && (
        <section className="rounded-2xl border border-amber/40 bg-amber-soft/60 p-5">
          <p className="flex items-start gap-2 font-display text-base font-bold text-navy">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-deep" aria-hidden />
            Votre batch cooker propose un autre horaire
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-mid">
            Au lieu du {longDate(report.from)} à {hour(report.from)}, il propose le{' '}
            <strong className="font-semibold text-navy">
              {longDate(report.to)} à {hour(report.to)}
            </strong>
            . La durée, le prix et ce qui est payé ne changent pas.
          </p>
          {report.expiresAt && (
            <p className="mt-1 text-[12px] text-ink-soft">
              Sans réponse avant le {longDate(report.expiresAt)}, la prestation garde
              son heure.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() =>
                repondre.mutate(
                  { id: b.id, decision: 'accepted' },
                  {
                    onSuccess: () => toast.success('Nouvel horaire accepté'),
                    onError: (e) =>
                      toast.error(
                        'La réponse n’a pas été enregistrée',
                        apiMessage(e),
                      ),
                  },
                )
              }
              disabled={repondre.isPending}
              className="btn btn-primary text-xs"
            >
              Accepter ce nouvel horaire
            </button>
            <button
              onClick={() =>
                repondre.mutate(
                  { id: b.id, decision: 'declined' },
                  {
                    onSuccess: () =>
                      toast.info('Horaire refusé', 'La prestation garde son heure.'),
                    onError: () => toast.error('La réponse n’a pas été enregistrée'),
                  },
                )
              }
              disabled={repondre.isPending}
              className="btn btn-outline text-xs"
            >
              Garder l’horaire prévu
            </button>
          </div>
        </section>
      )}

      {/* ── L'essentiel ──────────────────────────────────────────────────── */}
      <motion.div
        // fondu : le bandeau apparaît en 180 ms
        {...fade}
        className="overflow-hidden rounded-3xl bg-navy p-6 text-white lg:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            {b.reference && <p className="font-mono text-xs text-white/60">{b.reference}</p>}
            <h2 className="mt-2 font-display text-3xl font-bold cap-first leading-tight lg:text-4xl">
              {longDate(b.startsAt) ?? 'Date à confirmer'}
            </h2>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums text-white/75">
              {hour(b.startsAt) && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-white/55" aria-hidden />
                  {hour(b.startsAt)}
                  {hour(b.endsAt) ? ` → ${hour(b.endsAt)}` : ''}
                </span>
              )}
              {b.chef?.displayName && (
                <span className="inline-flex items-center gap-1.5">
                  <ChefHat className="h-4 w-4 text-white/55" aria-hidden />
                  {b.chef.displayName}
                </span>
              )}
              {(b.persons ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <UtensilsCrossed className="h-4 w-4 text-white/55" aria-hidden />
                  {b.persons} personne{(b.persons ?? 0) > 1 ? 's' : ''}
                </span>
              )}
              <span className="status status-on-dark">{bookingLabel(b)}</span>
            </p>

            {/* Le fichier exige le jeton : on le télécharge, on ne le lie pas. */}
            {b.startsAt && !arretee && (
              <button
                onClick={() =>
                  ics.mutate(
                    { id: b.id, reference: b.reference },
                    {
                      onSuccess: () =>
                        toast.success(
                          'Prestation ajoutée à votre agenda',
                          'Ouvrez le fichier téléchargé : il crée l’événement, et le met à jour si l’horaire change.',
                        ),
                      onError: (e) =>
                        toast.error(
                          'Le calendrier n’a pas pu être préparé',
                          apiMessage(e),
                        ),
                    },
                  )
                }
                disabled={ics.isPending}
                className="btn btn-outline-light mt-5"
              >
                {ics.isPending ? (
                  <RotateCw className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
                ) : (
                  <CalendarPlus className="h-4 w-4" aria-hidden />
                )}
                Ajouter à mon agenda
              </button>
            )}
          </div>
          {(ttc || reste) && (
            <Prix
              apresCredit={reste}
              total={ttc}
              tone="dark"
              taille="lg"
              className="shrink-0 lg:text-right"
            />
          )}
        </div>
      </motion.div>

      {/* ── À régler ─────────────────────────────────────────────────────── */}
      {aRegler && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber/40 bg-amber-soft/60 p-5">
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-navy">
              Cette session attend son règlement
            </p>
            <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-ink-mid">
              C’est le paiement qui la confirme auprès de votre batch cooker. Le
              créneau est tenu 72 heures, puis la réservation est annulée.
            </p>
            <ResteAPayer bookingId={b.id} />
          </div>
          <Link
            href={`/espace-client/commandes/${b.id}/paiement`}
            className="btn btn-primary shrink-0 text-xs"
          >
            Régler maintenant
            <ArrowRight className="icon-arrow h-3.5 w-3.5" aria-hidden />
          </Link>
        </section>
      )}

      {/* ── Suivi ────────────────────────────────────────────────────────── */}
      <section className="rounded-2xl card-shell p-6 lg:p-7">
        <h3 className="mb-5 font-display text-lg font-bold text-navy">
          Suivi de la session
        </h3>
        {arretee ? (
          <p className="text-sm font-semibold text-red-700">
            {b.status === 'disputed'
              ? 'Cette session fait l’objet d’un litige. Notre équipe vous répond par la messagerie.'
              : 'Cette session a été annulée.'}
          </p>
        ) : b.status === 'completed' ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-mint-ink">
            <CheckCircle2 className="h-4 w-4" aria-hidden />
            Prestation terminée. Merci !
          </p>
        ) : (
          <div
            className={`relative grid gap-2 ${parcours.length === 4 ? 'grid-cols-4' : 'grid-cols-5'}`}
          >
            <div
              aria-hidden
              className="absolute left-0 right-0 top-4 h-px bg-[rgba(31,42,55,0.08)]"
            />
            <div
              aria-hidden
              className="absolute left-0 top-4 h-px bg-amber transition-all"
              style={{ width: `${(Math.max(etape, 0) / (parcours.length - 1)) * 100}%` }}
            />
            {parcours.map((step, i) => {
              const atteinte = i <= etape
              return (
                <div key={step} className="relative flex flex-col items-center text-center">
                  <span
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                      atteinte ? 'bg-amber text-navy' : 'bg-cream-deep text-ink-soft'
                    }`}
                  >
                    {atteinte ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden />
                    ) : (
                      <Circle className="h-3.5 w-3.5" aria-hidden />
                    )}
                  </span>
                  <p
                    className={`mt-2 text-xs font-semibold ${
                      atteinte ? 'text-navy' : 'text-ink-soft'
                    }`}
                  >
                    {/* Une demande (CGV V1) n'est pas « à régler » : elle attend le batch cooker. */}
                    {step === 'pending' && b.request ? 'Demandée' : STEP_LABEL[step]}
                  </p>
                </div>
              )
            })}
          </div>
        )}
        {b.arrivedAt && (
          <p className="mt-4 flex items-center gap-2 text-[13px] text-ink-mid">
            <Clock className="h-3.5 w-3.5 text-amber" aria-hidden />
            Votre batch cooker est arrivé à {hour(b.arrivedAt)}.
          </p>
        )}
        {/* Avis clients : une prestation réalisée se note, une fois, dans les 30 jours. */}
        {(b.status === 'completed' || b.status === 'delivered') && (
          <BookingReview bookingId={b.id} />
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-6 lg:col-span-2">
          {/* ── Plats ──────────────────────────────────────────────────── */}
          <div className="rounded-2xl card-shell p-6">
            {/* Même en-tête que « Liste de courses » plus bas : le titre et le
                groupe de badges sont deux enfants d'un conteneur `flex-wrap`.
                Tenus sur une seule ligne, sur un écran de téléphone le titre se
                coupait en « Plats » / « prévus » et la pilule « Menu figé » en
                deux lignes. Les badges sortent aussi du `h3`, dont ils
                polluaient le nom accessible. */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-navy">
                <ChefHat className="h-4 w-4 shrink-0 text-amber" aria-hidden /> Plats prévus
              </h3>
              <span className="flex flex-wrap items-center gap-2">
                {b.menuFrozen && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-navy/10 px-2.5 py-1 text-[11px] font-semibold text-navy">
                    Menu figé
                    <InfoPopover label="Pourquoi le menu est-il figé ?">
                      À 3 jours de la prestation, le menu est figé : vos plats ne changent
                      plus, et votre batch cooker les cuisine tels que vous les avez choisis.
                      Seul un plat devenu incompatible avec une allergie déclarée peut être
                      remplacé.
                    </InfoPopover>
                  </span>
                )}
                <AllergyBadge check={b.allergyCheck} reasons={b.allergyCheckReasons} />
              </span>
            </div>
            {(b.meals?.length ?? 0) === 0 ? (
              <p className="text-sm text-ink-soft">
                Aucun plat rattaché à cette session.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {b.meals!.map((m) => (
                  <li
                    key={m.mealId}
                    className="flex items-center gap-3 rounded-2xl border border-[rgba(31,42,55,0.04)] bg-cream-soft px-4 py-3"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-soft text-amber-deep">
                      <UtensilsCrossed className="h-4 w-4" aria-hidden />
                    </span>
                    <p className="min-w-0 text-sm font-semibold text-navy">
                      {m.name ?? 'Plat retiré du catalogue'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 empty:hidden">
              <ClientConflicts booking={b} />
            </div>
          </div>

          {/* ── Les photos de la session ───────────────────────────────── */}
          {(b.photos?.length ?? 0) > 0 && <PhotosSession photos={b.photos!} />}

          {/* ── Liste de courses ───────────────────────────────────────── */}
          <div className="rounded-2xl card-shell p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-navy">
                <ShoppingBasket className="h-4 w-4 text-amber" aria-hidden /> Liste de
                courses
              </h3>
              <span className="rounded-lg bg-cream-soft px-2.5 py-1 text-xs font-semibold text-ink-mid">
                {b.shoppingByClient ? 'À votre charge' : 'Faites par le batch cooker'}
              </span>
            </div>

            {courses.isPending ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-9 animate-pulse rounded-xl bg-cream-soft" />
                ))}
              </div>
            ) : groupes.length === 0 ? (
              <p className="text-sm leading-relaxed text-ink-soft">
                {b.shoppingByClient
                  ? 'Pas encore de liste. Elle se calcule depuis les recettes de vos plats, une fois qu’ils sont choisis.'
                  : 'Pas encore de liste. Votre batch cooker vous l’envoie à vérifier avant de faire les courses.'}
              </p>
            ) : (
              <div className="space-y-4">
                {groupes.map((g, gi) => (
                  <div key={g.aisle || gi}>
                    {g.aisle && (
                      <p className="mb-2 text-sm font-semibold text-navy">
                        {aisleLabel(g.aisle, aisles)}
                      </p>
                    )}
                    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {g.lines.map((l, li) => (
                        <li
                          key={`${l.name}-${li}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-cream-soft px-3 py-2 text-sm"
                        >
                          <span className="min-w-0 text-navy">
                            {l.name}
                            {l.optional && <OptionalBadge />}
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-ink-soft">
                            {l.qty > 0
                              ? `${l.qty.toLocaleString('fr-FR')} ${l.unit}`.trim()
                              : l.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Les courses payées à part (lot 6) ──────────────────────── */}
          {!b.shoppingByClient && (
            <Suspense fallback={null}>
              <GroceriesClient bookingId={b.id} forfaitPaid={(b.paidCents ?? 0) > 0} />
            </Suspense>
          )}

          {/* ── Vos consignes ──────────────────────────────────────────── */}
          {b.notes && (
            <div className="rounded-2xl border border-amber/30 bg-amber-soft/50 p-5 text-sm text-navy">
              <p className="mb-1.5 font-semibold">Vos consignes</p>
              {b.notes}
            </div>
          )}
        </section>

        {/* ── Colonne de droite ─────────────────────────────────────────── */}
        <aside className="space-y-4">
          <div className="rounded-2xl card-shell p-5">
            <h4 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-navy">
              <Receipt className="h-4 w-4 text-amber" aria-hidden /> Récapitulatif
            </h4>
            {ttc ? (
              <>
              <ul className="space-y-2 text-sm text-ink-mid">
                {(forfaitCourses || lignesEnPlus.length > 0) && prestation ? (
                  <>
                    <Row
                      label="Formule de prestation"
                      value={prestation}
                      info="Le prix du service du batch cooker, selon la formule choisie."
                    />
                    {forfaitCourses && (
                      <Row
                        label="Forfait courses"
                        value={forfaitCourses}
                        info="Rémunère le temps que votre batch cooker passe à faire vos courses. Il fait partie de la prestation : il figure sur la facture et ouvre droit au crédit d’impôt. Le prix des produits n’y est pas compris."
                      />
                    )}
                    {lignesEnPlus.map((l) => (
                      <Row key={l.label} label={l.label} value={euros(l.cents) ?? ''} info={l.info} />
                    ))}
                    <Row label="Total TTC" value={ttc} />
                  </>
                ) : (
                  <Row label="Prestation TTC" value={ttc} />
                )}
                {creditImmediat && credit && (
                  <Row
                    label="Crédit d’impôt immédiat"
                    value={`− ${credit}`}
                    accent
                    info="Avec l’avance immédiate, l’URSSAF retire les 50 % au moment du paiement : vous ne réglez que le reste."
                  />
                )}
                {/* Rien de réglé : pas de « Déjà réglé 0,00 € », le client croirait avoir payé (06/12). */}
                {(b.paidCents ?? 0) > 0 && paye && <Row label="Déjà réglé" value={paye} />}
                {creditImmediat
                  ? reste && <Row label="Reste à charge" value={reste} bold />
                  : resteAPayer && <Row label="Reste à payer" value={resteAPayer} bold />}
              </ul>
              {/* HT, TVA et TTC (règle de MajorD) : le régime vient de l'identité légale du
                  batch cooker, jamais d'un taux codé ici. */}
              {ttc && b.chef?.legalIdentity?.vat && (
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  {b.chef.legalIdentity.vat.startsWith('TVA non applicable')
                    ? `Dont ${ttc} HT et 0,00 € de TVA (TVA non applicable, article 293 B du CGI).`
                    : `${b.chef.legalIdentity.vat} : le détail HT, taux de TVA et TTC figure sur la facture.`}
                </p>
              )}
              {!creditImmediat && credit && (
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  Votre attestation fiscale annuelle vous ouvrira {credit} de crédit
                  d’impôt sur cette prestation.
                </p>
              )}
              {b.shoppingByClient && (
                <p className="mt-2 text-[11px] leading-relaxed text-ink-soft">
                  Vous faites les courses vous-même : aucun forfait n’est facturé.
                </p>
              )}
              {!b.shoppingByClient && (b.groceriesValidatedAt || totalCourses) && (
                <ul className="mt-3 space-y-2 border-t border-[rgba(31,42,55,0.07)] pt-3 text-sm text-ink-mid">
                  <Row
                    label="Total des courses"
                    value={totalCourses ?? 'Courses faites'}
                    info="Le prix des ingrédients achetés pour vous, d’après le ticket de votre batch cooker. Il n’est pas compris dans le total ci-dessus : hors facture et hors crédit d’impôt. Affiché à titre d’information."
                  />
                </ul>
              )}
              </>
            ) : (
              <p className="text-sm text-ink-soft">Montant non communiqué.</p>
            )}
          </div>

          {b.addressLine && (
            <div className="rounded-2xl card-shell p-5">
              <h4 className="mb-2 flex items-center gap-2 font-display text-base font-bold text-navy">
                <MapPin className="h-4 w-4 text-amber" aria-hidden /> Où
              </h4>
              <p className="text-[13px] leading-relaxed text-ink-mid">
                {b.addressLine}
                {b.city ? `, ${b.city}` : ''}
              </p>
            </div>
          )}

          {!aRegler && b.status !== 'cancelled' && (
            <div className="rounded-2xl card-shell p-5">
              <h4 className="flex items-center gap-2 font-display text-base font-bold text-navy">
                <BadgeEuro className="h-4 w-4 text-amber" aria-hidden /> Règlement
              </h4>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-mid">
                <EtatReglement
                  bookingId={b.id}
                  reglee={!!b.paidCents && !!b.amountTtc && b.paidCents >= b.amountTtc}
                />
              </p>
              <Link
                href={`/espace-client/commandes/${b.id}/paiement`}
                className="btn btn-outline mt-3 w-full justify-center text-xs"
              >
                Voir le règlement
                <ArrowRight className="icon-arrow h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          )}

          {/* Les documents de la réservation : la facture de chaque paiement par
              carte, demain le mandat de débours. Hors de « Règlement » : une
              commande partagée CESU + carte reste `pending`, et sa part carte a
              déjà sa facture. */}
          <div className="rounded-2xl card-shell p-5">
            <h4 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-navy">
              <FileText className="h-4 w-4 text-amber" aria-hidden /> Documents
              <PaymentInvoicesInfo side="client" />
            </h4>
            {documents.length > 0 && (
              <ul className="mb-3 space-y-1.5">
                {documents.map((d) =>
                  d.revokedAt ? (
                    // Courses annulées (06/12) : plus de mandat à télécharger, il est révoqué.
                    <li key={d.kind} className="text-[13px] text-ink-mid">
                      <span className="font-semibold text-navy">Mandat de débours révoqué</span> le{' '}
                      {new Date(d.revokedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} :
                      aucune course ne vous sera débitée.
                    </li>
                  ) : (
                  <li key={d.kind}>
                    <button
                      onClick={() =>
                        document.mutate(
                          { id: b.id, kind: d.kind, filename: d.filename },
                          {
                            onError: (e) =>
                              toast.error(
                                'Le document n’a pas pu être téléchargé',
                                reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
                              ),
                          },
                        )
                      }
                      className="text-left text-[13px] font-semibold text-navy underline underline-offset-2"
                    >
                      {DOCUMENT_LABEL[d.kind]}
                    </button>
                  </li>
                  ),
                )}
              </ul>
            )}
            <PaymentInvoiceList
              side="client"
              bookingId={b.id}
              emptyText="Aucun document pour l’instant. La facture s’ajoute ici dès qu’elle est émise."
            />
          </div>

          <Link
            href={`/espace-client/messages?booking=${b.id}`}
            className="flex items-center gap-3 rounded-2xl border border-mint-deep/40 bg-mint/40 p-4 transition-colors hover:bg-mint/60"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint-deep/20 text-mint-ink">
              <MessageCircle className="h-4 w-4" aria-hidden />
            </span>
            <div className="text-sm">
              <p className="font-semibold text-navy">Une question ?</p>
              <p className="text-xs text-ink-mid">Écrivez à votre batch cooker.</p>
            </div>
          </Link>

          {annulable ? (
            <button
              onClick={() => setAAnnuler(true)}
              className="w-full text-center text-xs text-ink-soft transition-colors hover:text-red-700"
            >
              Annuler cette prestation
            </button>
          ) : (
            !arretee &&
            b.status !== 'completed' && (
              <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-ink-soft">
                <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                Une prestation déjà réglée ne s’annule plus depuis cet écran, et
                plus du tout une fois commencée. Passez par la messagerie.
              </p>
            )
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={aAnnuler}
        onClose={() => setAAnnuler(false)}
        onConfirm={() =>
          update.mutate(
            { id: b.id, patch: { status: 'cancelled' } },
            {
              onSuccess: () => {
                setAAnnuler(false)
                toast.success('Prestation annulée', 'Votre batch cooker est prévenu.')
              },
              onError: (e) =>
                toast.error(
                  'L’annulation a été refusée',
                  apiMessage(e),
                ),
            },
          )
        }
        pending={update.isPending}
        tone="danger"
        title="Annuler cette prestation ?"
        lead={`Le créneau du ${longDate(b.startsAt)} est libéré, et votre batch cooker est prévenu.`}
        detail={
          b.status === 'pending'
            ? 'Rien n’a été réglé : il n’y a rien à rembourser.'
            : 'Une prestation déjà commencée ne peut plus être annulée — celle-ci ne l’est pas encore.'
        }
        confirmLabel="Annuler la prestation"
      />
    </div>
  )
}

/**
 * Retour de la page carte (CGV 7.2) : on confirme la carte une fois, ce qui
 * envoie la demande au batch cooker. Le webhook fait de même si le client ne
 * revient pas.
 */
function CardReturn({ bookingId }: { bookingId: string }) {
  const params = useSearchParams()
  const confirmer = useConfirmBookingCard()
  const fait = useRef(false)
  const sessionId = params.get('carte') === 'ok' ? params.get('session_id') : null
  useEffect(() => {
    if (!sessionId || fait.current) return
    fait.current = true
    confirmer.mutate({ id: bookingId, sessionId })
  }, [sessionId, bookingId, confirmer])
  if (params.get('carte') === 'annulee') {
    return (
      <p
        role="status"
        className="rounded-2xl border border-amber/50 bg-[var(--warn-soft)] px-5 py-3.5 text-sm leading-relaxed text-navy"
      >
        <strong className="font-semibold">Carte non enregistrée.</strong> Rien n’a été
        prélevé. Sans carte dans l’heure, la demande est abandonnée.
      </p>
    )
  }
  if (confirmer.isError) {
    return (
      <p
        role="alert"
        className="rounded-2xl border border-[var(--bad-ink)]/30 bg-[var(--bad-soft)] px-5 py-3.5 text-sm leading-relaxed text-[var(--bad-ink)]"
      >
        {apiMessage(confirmer.error, 'La carte n’a pas pu être confirmée.')}
      </p>
    )
  }
  return null
}

/**
 * La demande de réservation (CGV V1, décision du 19/11) : le moyen choisi, la
 * carte enregistrée, et la réponse du batch cooker sous 48 h. Rien n'est
 * prélevé avant la fin de la session.
 */
function Demande({ booking: b }: { booking: Booking }) {
  const r = b.request!
  const carte = useStartBookingCard()
  const chef = b.chef?.displayName ?? 'Votre batch cooker'
  const quand = (iso: string | null) => (iso ? `${longDate(iso)} à ${hour(iso)}` : '')
  const moyen = PAYMENT_METHOD_LABEL[r.paymentMethod]
  const ligneCarte = r.card ? ` · carte ${r.card.brand ?? ''} •••• ${r.card.last4}` : ''

  let titre: string
  let texte: string
  if (r.state === 'awaiting_card') {
    titre = 'Enregistrez votre carte pour envoyer la demande'
    /* Une carte est demandée même quand le moyen choisi n'en est pas une. Sans
       un mot là-dessus, choisir les titres CESU puis se retrouver sur Stripe
       donne l'impression qu'on va les prélever. */
    texte =
      r.paymentMethod === 'cesu'
        ? 'Une carte est demandée même en réglant en titres CESU : rien n’est prélevé dessus, elle couvre un éventuel solde et sert de secours. Sans carte dans l’heure, la demande est abandonnée.'
        : r.paymentMethod === 'avance_immediate'
          ? 'Une carte est demandée même avec l’avance immédiate : rien n’est prélevé dessus, elle sert de secours si la prise en charge URSSAF n’aboutit pas. Sans carte dans l’heure, la demande est abandonnée.'
          : 'Rien n’est prélevé maintenant : la carte sert au paiement après la session. Sans carte dans l’heure, la demande est abandonnée.'
  } else if (r.state === 'awaiting_chef') {
    titre = `En attente de la réponse de ${chef}`
    texte = `${chef} a jusqu’au ${quand(r.acceptBy)} pour accepter. Sans réponse, la demande est annulée et rien n’est prélevé.`
  } else if (r.state === 'refused') {
    titre = `${chef} ne peut pas assurer cette session`
    texte = `Rien n’a été prélevé.${r.refusalReason ? ` Son message : « ${r.refusalReason} »` : ''}`
  } else if (r.state === 'expired') {
    titre = 'Demande restée sans réponse'
    texte = 'Le délai de 48 heures est passé : la demande est annulée et rien n’a été prélevé.'
  } else {
    titre = 'Session confirmée'
    texte = r.chargedAt
      ? 'Le paiement a été lancé avec le moyen choisi.'
      : `Paiement prévu ${r.chargeAt ? `le ${quand(r.chargeAt)}` : 'après la session'}, avec le moyen choisi.`
  }

  // La couleur dit l'état : à faire ou en attente (ambre), confirmée (vert), refusée ou expirée (rouge).
  const ton =
    r.state === 'accepted'
      ? 'border-[var(--ok-ink)]/25 bg-[var(--ok-soft)]'
      : r.state === 'refused' || r.state === 'expired'
        ? 'border-[var(--bad-ink)]/25 bg-[var(--bad-soft)]'
        : 'border-amber/50 bg-[var(--warn-soft)]'

  return (
    <section className={`rounded-2xl border p-5 lg:p-6 ${ton}`}>
      <h2 className="font-display text-lg font-bold text-navy">{titre}</h2>
      <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-mid">{texte}</p>
      <p className="mt-2 text-xs tabular-nums text-ink-soft">
        Moyen choisi : {moyen}
        {ligneCarte}
      </p>
      {r.state === 'awaiting_card' && (
        <button
          type="button"
          onClick={() =>
            carte.mutate(
              { id: b.id, ...bookingCardUrls(b.id) },
              { onSuccess: ({ url }) => (window.location.href = url) },
            )
          }
          disabled={carte.isPending}
          className="btn btn-amber mt-4"
        >
          {carte.isPending ? 'Ouverture…' : 'Enregistrer ma carte'}
          <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />
        </button>
      )}
      {carte.isError && (
        <p role="alert" className="mt-2 text-sm text-[var(--bad-ink)]">
          {apiMessage(carte.error, 'La page carte n’a pas pu s’ouvrir.')}
        </p>
      )}
    </section>
  )
}

/**
 * Retour de Stripe. Le paramètre est posé par `successUrl` / `cancelUrl` de la
 * session : c'est la seule chose que le navigateur rapporte du paiement.
 */
function CheckoutOutcome() {
  const outcome = useSearchParams().get('paiement')
  if (outcome !== 'succes' && outcome !== 'annule') return null

  const ok = outcome === 'succes'
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl p-4 text-sm leading-relaxed ${
        ok ? 'bg-mint/50 text-navy' : 'bg-amber-soft/70 text-navy'
      }`}
    >
      <span aria-hidden className="mt-0.5 shrink-0">
        {ok ? (
          <ShieldCheck className="h-4 w-4 text-mint-ink" />
        ) : (
          <XCircle className="h-4 w-4 text-amber-deep" />
        )}
      </span>
      <span>
        {ok ? (
          <>
            <strong className="font-semibold">Paiement enregistré.</strong> Sa
            facture s’ajoute aux documents de la réservation dès que la banque
            l’a confirmé.
          </>
        ) : (
          <>
            <strong className="font-semibold">Paiement interrompu.</strong> Rien
            n’a été débité — vous pouvez reprendre quand vous voulez.
          </>
        )}
      </span>
    </div>
  )
}

/* ── Les photos de la session ──────────────────────────────────────────────── */

/**
 * Ce que le batch cooker a photographié chez vous : les bocaux alignés, les
 * parts filmées, l'étiquette sur le couvercle. L'API les rendait déjà sur la
 * commande, l'écran ne les montrait qu'au batch cooker — alors que c'est au
 * client qu'elles servent, le soir où il ouvre le frigo.
 *
 * Pas de visionneuse : chaque photo s'ouvre en grand dans un onglet. Une
 * légende, quand il en a laissé une, dit de quel plat il s'agit.
 */
function PhotosSession({ photos }: { photos: BookingPhoto[] }) {
  return (
    <div className="rounded-2xl card-shell p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-navy">
        <Camera className="h-4 w-4 text-amber" aria-hidden /> Photos de la session
      </h3>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p) => (
          <li key={p.id}>
            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="group block overflow-hidden rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-terra focus-visible:ring-offset-2"
            >
              <span className="block aspect-[4/3] overflow-hidden rounded-2xl bg-cream-deep">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.url}
                  alt={p.caption ?? ''}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
              </span>
              {p.caption && (
                <span className="mt-1.5 block text-[12px] leading-snug text-ink-mid">
                  {p.caption}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Row({
  label,
  value,
  bold,
  accent,
  info,
}: {
  label: string
  value: string
  bold?: boolean
  accent?: boolean
  /** L'explication de la ligne, dans un popover (lot 4). */
  info?: string
}) {
  return (
    <li className="flex items-baseline justify-between gap-3">
      <span className="inline-flex items-center gap-1 text-ink-soft">
        {label}
        {info && <InfoPopover label={`Qu’est-ce que « ${label} » ?`}>{info}</InfoPopover>}
      </span>
      <span
        className={`whitespace-nowrap text-right tabular-nums ${
          accent ? 'text-amber-deep' : bold ? 'font-bold text-navy' : 'text-navy'
        }`}
      >
        {value}
      </span>
    </li>
  )
}

/* ── Ce qu'il reste à payer ────────────────────────────────────────────────── */

/**
 * `GET /me/bookings/{id}/payment-status` ne compte que les paiements
 * **soldés**. Un règlement en titres CESU que le batch cooker n'a pas encore
 * confirmé ne couvre donc rien — et c'est précisément ce qu'il faut dire : le
 * client qui a remis ses titres croit avoir payé, et verra sa commande
 * attendre sans comprendre pourquoi.
 */
function ResteAPayer({ bookingId }: { bookingId: string }) {
  const etat = usePaymentStatus(bookingId)
  if (!etat.data) return null

  const { amountTtcCents, coveredAmountCents, remainingAmountCents } = etat.data
  if (coveredAmountCents <= 0) return null

  return (
    <p className="mt-3 text-[13px] text-ink-mid">
      <span className="font-semibold text-navy">
        {euros(remainingAmountCents)}
      </span>{' '}
      à régler, sur {euros(amountTtcCents)} — {euros(coveredAmountCents)} déjà
      couverts.
      <span className="mt-1 block text-[12px] text-ink-soft">
        Un règlement en titres CESU ne compte qu’une fois votre batch cooker
        l’a confirmé.
      </span>
    </p>
  )
}

/** Les plats de remplacement : la carte publiée du batch cooker, lue seulement s'il en faut. */
function ClientConflicts({ booking }: { booking: Booking }) {
  const chef = useChefPublic(booking.allergyConflicts?.length ? booking.chef?.id : undefined)
  return (
    <AllergyConflicts booking={booking} side="client" candidates={chef.data?.dishes ?? []} />
  )
}

/**
 * Où en est le règlement, comme la page de règlement le dit : une demande qui attend
 * le batch cooker (CESU) ou l'URSSAF (avance immédiate) n'est pas « une part à régler ».
 */
function EtatReglement({ bookingId, reglee }: { bookingId: string; reglee: boolean }) {
  const options = usePaymentOptions(bookingId)
  const etat = options.data?.status
  if (reglee || etat === 'paid') return <>Réglée.</>
  if (etat === 'processing')
    return <>Règlement en cours : votre demande est enregistrée, rien d’autre à faire.</>
  return <>Il reste une part à régler sur cette prestation.</>
}
