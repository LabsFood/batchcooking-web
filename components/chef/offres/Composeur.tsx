'use client'

import { useId, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Loader2 } from 'lucide-react'
import ChefPage, { Card, Empty } from '@/components/chef/ChefPage'
import ApprovalGate from '@/components/chef/ApprovalGate'
import { BarreBasse } from '@/components/shared/BarreBasse'
import DatePicker from '@/components/shared/DatePicker'
import OfferDishes from '@/components/shared/OfferDishes'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { useMenus } from '@/lib/api/chef-catalog'
import { useOfferDraft, type OfferDraft } from '@/lib/api/chef-assistant'
import {
  MAX_OFFER_DISHES,
  SLOT_LABEL,
  dayLabel,
  useChefQuotes,
  usePricingRules,
  useSendOffer,
  type Quote,
  type TimeSlot,
} from '@/lib/api/quotes'
import { track } from '@/lib/analytics'
import { apercuDuPrix, eurosDits, prixSaisi, refusDuPrix } from '@/lib/chef/argent'
import { nomDuMois } from '@/lib/chef/mois'
import { aParis, dayKey } from '@/lib/time'
import { cn } from '@/lib/utils'
import { Allergies } from './Demandes'
import OfferDishesPicker, { countDishes, type OfferDishesChoice } from './OfferDishesPicker'
import { PlatsEcartes, PlatsPrepares, aPrepare, choixPrepare } from './PlatsPrepares'
import { PrixClient, PrixLu } from './PrixClient'
import { REFUS, refusDit } from './refus'

const SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening']

const dansJours = (n: number) => {
  const d = aParis()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + n)
  return d
}

/**
 * Répondre à une demande sur mesure. Artemis coche les plats du batch cooker qui y
 * répondent ; il relit, fixe le prix payé par le client et envoie lui-même.
 */
export default function Composeur({ quoteId, onBack }: { quoteId: string; onBack: () => void }) {
  const quotes = useChefQuotes()
  const quote = quotes.data?.find((q) => q.id === quoteId)
  const [envoyee, setEnvoyee] = useState(false)
  const ouverte = !!quote && ['submitted', 'in_review', 'declined'].includes(quote.status)

  const retour = (
    <button
      type="button"
      onClick={onBack}
      className="hit inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold text-ink-mid hover:text-navy"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Toutes les demandes
    </button>
  )

  if (quotes.isPending) {
    return (
      <ChefPage title="Offre sur mesure">
        <SkeletonGroup className="space-y-5">
          <Skeleton className="h-5 w-48" />
          <SkeletonCard className="h-64 rounded-2xl" />
          <SkeletonCard className="h-48 rounded-2xl" />
        </SkeletonGroup>
      </ChefPage>
    )
  }
  if (!quote || (!ouverte && !envoyee)) {
    return (
      <ChefPage title="Offre sur mesure">
        <div className="space-y-5">
          {retour}
          <Card>
            <Empty
              text={
                quotes.isError
                  ? 'Cette demande n’a pas pu être chargée.'
                  : 'Cette demande n’attend plus d’offre de votre part.'
              }
            />
          </Card>
        </div>
      </ChefPage>
    )
  }

  return (
    <ChefPage
      title="Offre sur mesure"
      subtitle={[quote.client?.name, quote.address.city].filter(Boolean).join(', ')}
    >
      <div className="space-y-5">
        <div>
          {retour}
          <Demande quote={quote} />
        </div>
        <ApprovalGate quoi="Vos réponses aux demandes partent" />
        {envoyee ? (
          <Envoyee quote={quote} />
        ) : (
          <Formulaire quote={quote} onEnvoyee={() => setEnvoyee(true)} />
        )}
      </div>
    </ChefPage>
  )
}

/** Ses mots d'abord : l'offre y répond. */
function Demande({ quote }: { quote: Quote }) {
  return (
    <div className="mt-1 max-w-3xl px-2">
      <p className="text-sm font-semibold text-navy">
        {[quote.client?.name ?? 'Client', quote.address.city].filter(Boolean).join(', ')}
      </p>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-mid">
        « {quote.brief} »
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-[13px] tabular-nums text-ink-mid">
        {[
          `${quote.persons} pers.`,
          `${quote.mealsCount} plats`,
          quote.desiredDate ? dayLabel(quote.desiredDate) : 'date libre',
          quote.budgetCents != null && `budget ${eurosDits(quote.budgetCents)}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        <Allergies liste={quote.allergies} />
        <Link
          href={`/espace-chef/messagerie?quote=${quote.id}`}
          className="ml-1 font-semibold text-navy underline underline-offset-[3px] hover:text-amber-ink"
        >
          Écrire au client
        </Link>
      </p>
    </div>
  )
}

function Formulaire({ quote, onEnvoyee }: { quote: Quote; onEnvoyee: () => void }) {
  const id = useId()
  const rules = usePricingRules()
  const send = useSendOffer()
  const menus = useMenus()
  const brouillon = useOfferDraft(quote.id)
  const prepare = brouillon.data
  const prenom = quote.client?.name?.trim().split(/\s+/)[0] ?? 'le client'

  /* Tant qu'il n'a rien touché, ce sont les plats et le prix de départ ; ensuite les siens. */
  const [plats, setPlats] = useState<OfferDishesChoice | null>(null)
  const [prix, setPrix] = useState<string | null>(null)
  const choix = plats ?? choixPrepare(prepare)
  const depart = quote.budgetCents ?? prepare?.reference?.clientPriceCents
  const saisie = prix ?? (depart != null ? String(depart / 100).replace('.', ',') : '')
  const [autresPlats, setAutresPlats] = useState(false)

  const [validityDays, setValidityDays] = useState(7)
  /* Sur une prestation sur-mesure, le client fait les courses (décision du 15/11). */
  const [conditions, setConditions] = useState(
    'Courses à la charge du client. Déplacement compris dans un rayon de 30 km.',
  )
  /* Sans date demandée il n'y a pas de date à garder : on en propose une. */
  const [otherDate, setOtherDate] = useState(!quote.desiredDate)
  const [date, setDate] = useState(quote.desiredDate ?? '')
  const [slot, setSlot] = useState<TimeSlot>(quote.timeSlot ?? 'evening')
  const [error, setError] = useState<string | null>(null)

  const cents = prixSaisi(saisie)
  const apercu = rules.data && cents != null ? apercuDuPrix(cents, rules.data) : null
  const lecture = brouillon.isFetching && !plats
  const voirChoix = autresPlats || (!lecture && !aPrepare(prepare))

  // Les règles de l'API (`quote.rules.ts`), répétées pour le message : elle revérifie tout.
  const problem = (): string | null => {
    const refus = refusDuPrix(cents, apercu)
    if (refus) return refus
    const menuDishes = new Map(
      (menus.data ?? []).map((m) => [m.id, m.dishes.map((d) => d.id)] as const),
    )
    if (countDishes(choix, menuDishes) > MAX_OFFER_DISHES) return REFUS.OFFER_TOO_MANY_DISHES
    if (otherDate) {
      if (!date) return 'Indiquez la date que vous proposez.'
      if (date < dayKey(dansJours(1))) return REFUS.DATE_TOO_SOON
      if (date > dayKey(dansJours(365))) return REFUS.DATE_TOO_FAR
    }
    return null
  }

  const submit = () => {
    const refused = problem()
    if (refused || cents == null) return setError(refused)
    setError(null)
    send.mutate(
      {
        quoteId: quote.id,
        clientPriceCents: cents,
        validityDays,
        conditions: conditions.trim() || undefined,
        ...(otherDate && date ? { proposedDate: date, proposedTimeSlot: slot } : {}),
        ...(choix.menuIds.length ? { menuIds: choix.menuIds } : {}),
        ...(choix.dishIds.length ? { dishIds: choix.dishIds } : {}),
        ...(choix.express.length ? { expressDishes: choix.express } : {}),
      },
      {
        onSuccess: () => {
          track('offre_envoyee', { prepare: aPrepare(prepare), retouche: plats !== null })
          onEnvoyee()
          window.scrollTo({ top: 0 })
        },
        onError: (cause) =>
          setError(refusDit(cause, 'L’offre n’a pas pu être envoyée. Réessayez dans un instant.')),
      },
    )
  }

  const envoi = (
    <>
      {error && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2.5 text-[13px] leading-relaxed text-red-800">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={send.isPending || lecture}
        className="btn btn-amber w-full"
      >
        {send.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Envoyer l’offre
      </button>
    </>
  )

  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-5">
          <Card title="Les plats">
            {lecture ? (
              <SkeletonGroup className="space-y-3">
                <p className="text-sm text-ink-mid">Artemis lit la demande et regarde vos plats…</p>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-9 w-full max-w-sm" />
                ))}
              </SkeletonGroup>
            ) : (
              <>
                {aPrepare(prepare) && (
                  <PlatsPrepares prepare={prepare} choix={choix} onChange={setPlats} />
                )}
                {prepare && <PlatsEcartes prepare={prepare} prenom={prenom} />}
                {!voirChoix && (
                  <button
                    type="button"
                    onClick={() => setAutresPlats(true)}
                    className="btn btn-outline mt-3 text-sm"
                  >
                    Ajouter d’autres plats
                  </button>
                )}
                {voirChoix && (
                  <div className={cn(aPrepare(prepare) && 'mt-4 border-t border-[var(--line)] pt-4')}>
                    <OfferDishesPicker quote={quote} value={choix} onChange={setPlats} />
                  </div>
                )}
              </>
            )}
          </Card>

          <Card>
            <PrixClient
              id={`${id}-prix`}
              valeur={saisie}
              onChange={(valeur) => {
                setPrix(valeur)
                setError(null)
              }}
              apercu={apercu}
              indisponible={rules.isError}
            >
              {prepare?.reference && <Repere reference={prepare.reference} />}
            </PrixClient>
          </Card>

          <Card title="La date et les conditions">
            <div className="space-y-6">
              <Champ label="Date de la prestation">
                <p className="text-sm leading-relaxed text-ink-mid">
                  Demandée :{' '}
                  <strong className="font-semibold text-navy">
                    {quote.desiredDate ? dayLabel(quote.desiredDate) : 'non précisée'}
                  </strong>
                  {quote.timeSlot ? `, ${SLOT_LABEL[quote.timeSlot].toLowerCase()}` : ''}
                </p>
                {quote.desiredDate && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Choix on={!otherDate} onClick={() => setOtherDate(false)}>
                      Je garde cette date
                    </Choix>
                    <Choix on={otherDate} onClick={() => setOtherDate(true)}>
                      J’en propose une autre
                    </Choix>
                  </div>
                )}
                {otherDate && (
                  <div className="mt-3 flex flex-wrap items-start gap-4">
                    <DatePicker
                      mode="single"
                      selected={date ? new Date(`${date}T12:00:00`) : undefined}
                      onSelect={(d) => d && setDate(dayKey(d))}
                      disabled={{ before: dansJours(1), after: dansJours(365) }}
                      startMonth={dansJours(1)}
                      className="w-fit rounded-2xl bg-cream-soft p-3"
                    />
                    <div className="min-w-[11rem] flex-1">
                      <label
                        htmlFor={`${id}-slot`}
                        className="mb-1.5 block text-[13px] font-semibold text-navy"
                      >
                        Créneau
                      </label>
                      <select
                        id={`${id}-slot`}
                        value={slot}
                        onChange={(e) => setSlot(e.target.value as TimeSlot)}
                        className="input-base"
                      >
                        {SLOTS.map((sl) => (
                          <option key={sl} value={sl}>
                            {SLOT_LABEL[sl]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </Champ>

              <Champ
                label="Validité de l’offre"
                hint="Passé ce délai, l’offre expire et la demande vous revient."
              >
                <div role="group" aria-label="Validité de l’offre" className="flex flex-wrap gap-2">
                  {[3, 7, 14].map((d) => (
                    <Choix key={d} on={validityDays === d} onClick={() => setValidityDays(d)}>
                      {d} jours
                    </Choix>
                  ))}
                </div>
              </Champ>

              <Champ
                htmlFor={`${id}-conditions`}
                label="Conditions"
                hint="Ce qui est compris, ce qui ne l’est pas. C’est ce que le client lit avant d’accepter."
              >
                <textarea
                  id={`${id}-conditions`}
                  rows={3}
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  maxLength={2000}
                  className="input-base resize-y"
                />
              </Champ>
            </div>
          </Card>
        </div>

        <aside className="h-fit space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-navy p-5 text-white">
            <PrixLu clientName={prenom} apercu={apercu} />
            <p className="mt-4 border-t border-white/15 pt-4 text-[13px] leading-relaxed text-white/70">
              {prenom} paie une fois la prestation faite, jamais en acceptant l’offre.
            </p>
          </div>
          <div className="hidden lg:block">{envoi}</div>
        </aside>
      </div>
      <BarreBasse>{envoi}</BarreBasse>
    </>
  )
}

/** Son propre prix sur une demande proche. Un repère : jamais un prix conseillé. */
function Repere({ reference: r }: { reference: NonNullable<OfferDraft['reference']> }) {
  return (
    <p className="mt-3 text-[13px] leading-relaxed tabular-nums text-ink-mid">
      Votre offre sur une demande proche, en {nomDuMois(r.on.slice(0, 7))}
      {r.persons ? ` (${r.persons} pers.)` : ''} : {eurosDits(r.clientPriceCents)} TTC
      {r.accepted ? ', acceptée' : ''}. Repère seulement, vous fixez votre prix.
    </p>
  )
}

function Envoyee({ quote }: { quote: Quote }) {
  const offre = quote.activeOffer
  return (
    <Card>
      <div className="py-6 text-center" role="status">
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-deep text-mint-ink">
          <Check className="h-6 w-6" aria-hidden />
        </span>
        <p className="font-display text-lg font-bold text-navy">Offre envoyée</p>
        <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-ink-mid">
          Elle passera en « Vue » dès que {quote.client?.name ?? 'le client'} l’aura ouverte. Vous
          la retrouvez dans le suivi de vos demandes.
        </p>
      </div>
      {offre && (
        <div className="mx-auto max-w-md">
          <OfferDishes
            dishes={offre.dishes ?? []}
            allergy={offre.allergy}
            viewer="chef"
            talkHref={`/espace-chef/messagerie?quote=${quote.id}`}
          />
        </div>
      )}
    </Card>
  )
}

/** Un champ : une étiquette qui pointe vraiment sur son champ. */
function Champ({
  htmlFor,
  label,
  hint,
  children,
}: {
  htmlFor?: string
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="block text-sm font-semibold text-navy">
          {label}
        </label>
      ) : (
        <p className="text-sm font-semibold text-navy">{label}</p>
      )}
      {hint && <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">{hint}</p>}
      <div className="mt-2">{children}</div>
    </div>
  )
}

/** Un choix parmi deux ou trois, assez large pour le pouce. */
function Choix({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        'min-h-[40px] rounded-xl px-3.5 text-[13px] font-semibold tabular-nums transition-colors',
        on ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid hover:bg-cream-deep',
      )}
    >
      {children}
    </button>
  )
}
