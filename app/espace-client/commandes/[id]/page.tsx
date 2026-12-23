'use client'

import { Suspense, use, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { fade } from '@/lib/motion'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  FileText,
  Info,
  MessageCircle,
  Receipt,
  RotateCw,
  ShieldCheck,
  ShoppingBasket,
  Utensils,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react'
import { PaymentInvoiceList, PaymentInvoicesInfo } from '@/components/shared/PaymentInvoiceList'
import { useToast } from '@/components/shared/Toaster'
import {
  euros,
  useConfirmBookingCard,
  useMissionShoppingList,
  useMyBooking,
  type Booking,
  type BookingPhoto,
} from '@/lib/api/bookings'
import { aisleLabel, REGULATED_ALLERGENS } from '@/lib/recipe-fields'
import { allergiesDeclarees } from '@/lib/allergenes'
import { useMeProfile } from '@/lib/api/me-profile'
import type { ClientProfile } from '@/lib/api/types'
import OptionalBadge from '@/components/shared/OptionalBadge'
import GroceriesClient from '@/components/client/GroceriesClient'
import { EnTeteCommande } from '@/components/client/commande/EnTeteCommande'
import { EtMaintenant } from '@/components/client/commande/EtMaintenant'
import { TicketSession } from '@/components/client/commande/TicketSession'
import { TitreCarte } from '@/components/client/commande/TitreCarte'
import { PropositionChef } from '@/components/client/commande/PropositionChef'
import { AnnulerPrestation } from '@/components/client/commande/AnnulerPrestation'
import { FraisAnnulation } from '@/components/client/commande/FraisAnnulation'
import { ProposerReport } from '@/components/shared/report/ProposerReport'
import { ReponseReport } from '@/components/shared/report/ReponseReport'
import { useGroceries } from '@/lib/api/groceries'
import { useAisles, useAllergens } from '@/lib/api/referentials'
import { AllergyBadge, AllergyConflicts } from '@/components/shared/AllergyStatus'
import { useChefPublic } from '@/lib/api/menus'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { ApiError } from '@/lib/api/client'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { DOCUMENT_LABEL, useBookingDocument } from '@/lib/api/contract'
import { usePaymentStatus } from '@/lib/api/payments'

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

/** Une carte de la page : la même coque partout, plus aérée sur grand écran. */
const CARTE = 'card-shell rounded-2xl p-5 sm:px-6 sm:py-[22px]'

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
  const [aAnnuler, setAAnnuler] = useState(false)
  const document = useBookingDocument()
  const retractation = b.withdrawal ?? null
  // La rétractation vit dans les paramètres du compte, plus ici.
  const documents = (b.documents ?? []).filter((d) => d.kind !== 'withdrawal-form')

  const ttc = euros(b.amountTtc ?? b.priceCents)
  /* Régime de TVA du batch cooker, lu dans son identité légale. En franchise en base
     (art. 293 B du CGI), aucune TVA n'est facturée : ni « TTC », ni « 0,00 € de TVA ». */
  const vatMention = b.chef?.legalIdentity?.vat ?? null
  const franchiseTva = !!vatMention?.startsWith('TVA non applicable')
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
  // Une proposition du batch cooker s'accepte d'abord, et se règle après la séance.
  const aRegler = b.status === 'pending' && !b.request && !b.proposal
  const arretee = b.status === 'cancelled' || b.status === 'disputed'
  /* Annulée : plus rien n'est à payer pour la session, et elle n'ouvre droit à rien. Les
     frais d'annulation, s'il y en a, ont leur propre carte (cahier du 23/12). */
  const annulee = b.status === 'cancelled'
  /* Rétractée une fois les courses commencées, une part reste due ; `null` : l'équipe la fixe. */
  const resteDu = retractation?.submittedAt ? retractation.amountDueCents : 0
  /* Une demande (CGV V1) se paie après la session : tant que rien n'est prélevé,
     le reste à payer se dit comme tel. */
  const apresSession =
    !!b.request && !b.request.chargedAt && !(b.paidCents ?? 0) && !arretee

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
    !retractation?.open &&
    // Une proposition se refuse avec son bouton, plus haut (15/12).
    b.proposal?.state !== 'awaiting'

  const nomChef = b.chef?.displayName ?? 'Votre batch cooker'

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

      <EnTeteCommande booking={b} />

      <Suspense fallback={null}>
        <CheckoutOutcome />
        <CardReturn bookingId={b.id} />
      </Suspense>


      {/* ── Un report proposé par le batch cooker attend votre réponse (17/12) ── */}
      <ReponseReport booking={b} side="client" autre={nomChef} />

      {/* ── Une proposition du batch cooker attend votre réponse ────────── */}
      <PropositionChef booking={b} />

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

      {/* ── Le ticket et la suite (piste B) ──────────────────────────────── */}
      <motion.div
        // fondu : le ticket apparaît en 180 ms
        {...fade}
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[25rem_minmax(0,1fr)]"
      >
        <TicketSession booking={b} />
        <EtMaintenant booking={b} />
      </motion.div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="space-y-5">
          {/* ── Plats ──────────────────────────────────────────────────── */}
          <div className={CARTE}>
            {/* Les badges sortent du `h3`, dont ils polluaient le nom accessible,
                et passent à la ligne sur un téléphone plutôt que de couper le titre. */}
            <TitreCarte
              Icon={Utensils}
              extra={
                <>
                {b.menuFrozen && (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-navy/10 px-2.5 py-1 text-xs font-semibold text-navy">
                    Menu figé
                    <InfoPopover label="Pourquoi le menu est-il figé ?">
                      À 3 jours de la prestation, le menu est figé (une session confirmée
                      plus tard garde 24 heures, jusqu’à 12 heures avant) : vos plats ne changent
                      plus, et votre batch cooker les cuisine tels que vous les avez choisis.
                      Seul un plat devenu incompatible avec une allergie déclarée peut être
                      remplacé.
                    </InfoPopover>
                  </span>
                )}
                <AllergyBadge check={b.allergyCheck} reasons={b.allergyCheckReasons} />
                </>
              }
            >
              Plats prévus
            </TitreCarte>
            {(b.meals?.length ?? 0) === 0 ? (
              <p className="text-sm text-ink-soft">
                Aucun plat rattaché à cette session.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {b.meals!.map((m) => (
                  <li
                    key={m.mealId}
                    className="flex items-center gap-3 rounded-xl border border-[rgba(31,42,55,0.1)] bg-paper px-3 py-2.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#FEF6E9] text-amber-prix">
                      <Utensils className="h-[17px] w-[17px]" aria-hidden />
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
          <div className={CARTE}>
            <TitreCarte
              Icon={ShoppingBasket}
              extra={
                <span className="whitespace-nowrap rounded-full bg-cream-soft px-2.5 py-1 text-xs font-semibold text-ink-mid">
                  {b.shoppingByClient ? 'À votre charge' : 'Faites par le batch cooker'}
                </span>
              }
            >
              Liste de courses
            </TitreCarte>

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
                      <p className="mb-2 text-xs font-semibold text-ink-soft">
                        {aisleLabel(g.aisle, aisles)}
                      </p>
                    )}
                    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {g.lines.map((l, li) => (
                        <li
                          key={`${l.name}-${li}`}
                          className="flex items-center justify-between gap-2.5 rounded-[10px] bg-cream-soft px-3 py-[9px] text-[13px] font-medium"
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
          <div className={CARTE}>
            <TitreCarte Icon={Receipt} as="h4">
              Récapitulatif
            </TitreCarte>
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
                    <Row label={franchiseTva ? 'Total' : 'Total TTC'} value={ttc} />
                  </>
                ) : (
                  <Row label={franchiseTva ? 'Prestation' : 'Prestation TTC'} value={ttc} />
                )}
                {/* Franchise en base : pas de TVA du tout. « TTC » et « 0,00 € de TVA »
                    laissaient croire à un taux de 0 % (MajorD, 15/12). */}
                {franchiseTva && (
                  <Row
                    label="TVA"
                    value="non applicable"
                    sub
                    info="Votre batch cooker bénéficie de la franchise en base de TVA (article 293 B du CGI) : il ne facture pas de TVA, le prix affiché est le prix final."
                  />
                )}
                {!annulee && creditImmediat && credit && (
                  <Row
                    label="Crédit d’impôt immédiat"
                    value={`− ${credit}`}
                    accent
                    info="Avec l’avance immédiate, l’URSSAF retire les 50 % au moment du paiement : vous ne réglez que le reste."
                  />
                )}
                {/* Rien de réglé : pas de « Déjà réglé 0,00 € », le client croirait avoir payé (06/12). */}
                {(b.paidCents ?? 0) > 0 && paye && <Row label="Déjà réglé" value={`− ${paye}`} />}
                {annulee
                  ? !(b.paidCents ?? 0) && (
                      <Row
                        label={resteDu === 0 ? 'Pour cette session' : 'Reste dû après rétractation'}
                        value={
                          resteDu === 0 ? 'Rien à payer' : (euros(resteDu) ?? 'Fixé par notre équipe')
                        }
                        bold
                      />
                    )
                  : creditImmediat
                  ? reste && <Row label="Reste à charge" value={reste} bold />
                  : resteAPayer && (
                      <Row
                        label={apresSession ? 'À payer après la session' : 'Reste à payer'}
                        value={resteAPayer}
                        bold
                      />
                    )}
              </ul>
              {/* HT, TVA et TTC (règle de MajorD) : le régime vient de l'identité légale du
                  batch cooker, jamais d'un taux codé ici. La franchise a sa ligne plus haut. */}
              {ttc && vatMention && !franchiseTva && (
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                  {`${vatMention} : le détail HT, taux de TVA et TTC figure sur la facture.`}
                </p>
              )}
              {!annulee && !creditImmediat && credit && (
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                  Cette prestation vous donne droit à {credit} de crédit d’impôt. Le montant
                  figurera sur votre attestation fiscale annuelle.
                </p>
              )}
              {b.shoppingByClient && (
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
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

          {/* Les documents de la réservation : la facture de chaque paiement par
              carte, demain le mandat de débours. Hors de « Règlement » : une
              commande partagée CESU + carte reste `pending`, et sa part carte a
              déjà sa facture. */}
          <div className={CARTE}>
            <TitreCarte Icon={FileText} as="h4" extra={<PaymentInvoicesInfo side="client" />}>
              Documents
            </TitreCarte>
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

          {/* Reports (17/12) : proposer une autre date, ou suivre sa proposition. */}
          <ProposerReport booking={b} side="client" autre={nomChef} />

          {b.cancellationCharge && (
            <FraisAnnulation bookingId={b.id} charge={b.cancellationCharge} />
          )}

          <Link
            href={`/espace-client/messages?booking=${b.id}`}
            className="flex items-center gap-3 rounded-2xl border border-mint-ink/15 bg-mint px-4 py-3.5 transition-colors hover:border-mint-ink/40"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-paper text-mint-ink">
              <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="text-sm">
              <p className="font-semibold text-navy">Une question ?</p>
              <p className="text-xs text-ink-mid">Écrivez à votre batch cooker.</p>
            </div>
          </Link>

          {annulable ? (
            <button
              onClick={() => setAAnnuler(true)}
              className="min-h-10 w-full text-center text-xs font-medium text-ink-soft underline underline-offset-2 transition-colors hover:text-[var(--bad-ink)]"
            >
              Annuler cette prestation
            </button>
          ) : (
            <PourquoiPasAnnuler booking={b} />
          )}
        </aside>
      </div>

      <AnnulerPrestation booking={b} open={aAnnuler} onClose={() => setAAnnuler(false)} />
    </div>
  )
}

/**
 * À la place du bouton « Annuler », la vraie raison (cahier du 23/12). Pendant le délai
 * de rétractation, l'annulation passe par elle : on y mène, au lieu d'écrire que la
 * session ne s'annule plus. Le montant dû est celui de l'API.
 */
function PourquoiPasAnnuler({ booking: b }: { booking: Booking }) {
  const [maintenant] = useState(() => new Date())
  const commencee = b.status === 'cooking' || new Date(b.startsAt) <= maintenant
  if (['cancelled', 'disputed', 'completed', 'delivered'].includes(b.status)) return null
  // Une proposition se refuse avec son bouton, plus haut.
  if (b.proposal?.state === 'awaiting') return null

  if (b.withdrawal?.open && !commencee) {
    return (
      <div className="text-center">
        <Link
          href="/espace-client/parametres#retractation"
          className="inline-flex min-h-10 items-center text-xs font-medium text-ink-soft underline underline-offset-2 transition-colors hover:text-[var(--bad-ink)]"
        >
          Annuler cette prestation
        </Link>
        <p className="px-1 text-xs leading-relaxed text-ink-soft">
          {b.withdrawal.amountDueCents === 0
            ? 'Vous êtes dans votre délai de rétractation : aujourd’hui, annuler ne vous coûte rien.'
            : 'Vous êtes dans votre délai de rétractation : ce qui reste dû s’affiche avant de confirmer.'}
        </p>
      </div>
    )
  }

  return (
    <p className="flex items-start gap-1.5 px-1 text-xs leading-relaxed text-ink-soft">
      <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
      {commencee
        ? 'La session a commencé : elle ne s’annule plus. Un souci ? Écrivez-nous par la messagerie.'
        : b.status === 'shopping'
          ? 'Les courses ont commencé : pour annuler, écrivez-nous par la messagerie.'
          : 'Cette session est déjà réglée : pour l’annuler, écrivez-nous par la messagerie.'}
    </p>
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
  sub,
  info,
}: {
  label: string
  value: string
  bold?: boolean
  accent?: boolean
  /** Ligne de détail sous un total, en retrait et plus petite. */
  sub?: boolean
  /** L'explication de la ligne, dans un popover (lot 4). */
  info?: string
}) {
  return (
    <li
      className={`flex items-baseline justify-between gap-3 ${sub ? '!mt-0.5 pl-3 text-xs' : ''}`}
    >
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
  const [maintenant] = useState(() => new Date())
  // Passée, même pas encore clôturée : l'API ne ferme le remplacement qu'à la clôture.
  const terminee =
    ['cancelled', 'delivered', 'completed'].includes(booking.status) ||
    new Date(booking.endsAt) <= maintenant
  const chef = useChefPublic(
    booking.allergyConflicts?.length && !terminee ? booking.chef?.id : undefined,
  )
  const moi = useMeProfile().data
  const reglementes = useAllergens(REGULATED_ALLERGENS)
  const fiche = moi?.profileType === 'client' ? (moi.profile as ClientProfile | null) : null
  return (
    <AllergyConflicts
      booking={booking}
      side="client"
      candidates={chef.data?.dishes ?? []}
      allergies={fiche && chef.data ? allergiesDeclarees(fiche, reglementes) : null}
      terminee={terminee}
    />
  )
}
