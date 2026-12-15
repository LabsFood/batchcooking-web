'use client'

import { useId, useMemo, useState, type ReactNode } from 'react'
import { Loader2, Minus, Plus } from 'lucide-react'
import DatePicker from '@/components/shared/DatePicker'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import OfferDishesPicker, {
  EMPTY_CHOICE,
  countDishes,
  type OfferDishesChoice,
} from '@/components/chef/offres/OfferDishesPicker'
import { useMenus } from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'
import {
  MAX_OFFER_DISHES,
  SLOT_LABEL,
  centsToEuros,
  previewOffer,
  usePricingRules,
  useSendFreeOffer,
  type TimeSlot,
} from '@/lib/api/quotes'
import { dayKey } from '@/lib/time'
import { track } from '@/lib/analytics'

/* ─────────────────────────────────────────────────────────────────────────────
   L'offre libre (MajorD, 14/12) : le batch cooker propose une prestation comme
   un client fait sa demande sur mesure, sans passer par une formule. Mêmes
   champs que la demande du client (titre, date, créneau, personnes, plats,
   cuisine, texte), sans les régimes ni l'adresse : la séance a lieu à celle du
   profil du client. Le montant est le net perçu, comme dans une réponse à une
   demande ; le client reçoit l'offre dans « Mes demandes » et l'accepte ou la
   refuse.
   ───────────────────────────────────────────────────────────────────────────── */

const SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening']
const VALIDITES = [3, 7, 14]

const dansJours = (n: number) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + n)
  return d
}

export default function OffreLibre({
  clientId,
  clientName,
  onClose,
}: {
  clientId: string
  clientName: string
  onClose: () => void
}) {
  const id = useId()
  const toast = useToast()
  const rules = usePricingRules()
  const menus = useMenus()
  const envoyer = useSendFreeOffer()

  const [titre, setTitre] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [jour, setJour] = useState<Date | undefined>()
  const [creneau, setCreneau] = useState<TimeSlot>('afternoon')
  const [personnes, setPersonnes] = useState(2)
  const [plats, setPlats] = useState(4)
  const [texte, setTexte] = useState('')
  const [net, setNet] = useState('')
  const [validite, setValidite] = useState(7)
  const [choix, setChoix] = useState<OfferDishesChoice>(EMPTY_CHOICE)
  const [erreur, setErreur] = useState<string | null>(null)

  const menuDishes = useMemo(
    () =>
      new Map(
        (menus.data ?? [])
          .filter((m) => m.status === 'published')
          .map((m) => [m.id, m.dishes.map((d) => d.id)]),
      ),
    [menus.data],
  )
  const nbPlatsChoisis = countDishes(choix, menuDishes)

  const netEuros = Number(net.replace(',', '.'))
  const netCents = Number.isFinite(netEuros) ? Math.round(netEuros * 100) : 0
  const apercu = rules.data && netCents >= 1000 ? previewOffer(netCents, rules.data) : null

  // Un bouton grisé dit ce qu'il attend.
  const manque = [
    !clientId && 'un client',
    !titre.trim() && 'un titre',
    !cuisine.trim() && 'un style culinaire',
    !jour && 'une date',
    !texte.trim() && 'ce que vous proposez',
    netCents < 1000 && 'un net perçu de 10 € au moins',
  ].filter(Boolean) as string[]

  function verifier(): string | null {
    if (!Number.isFinite(netEuros) || netEuros < 10) return 'Votre net perçu est d’au moins 10 €.'
    if (netEuros > 20_000) return 'Votre net perçu ne peut pas dépasser 20 000 €.'
    if (nbPlatsChoisis > MAX_OFFER_DISHES)
      return `Une offre porte ${MAX_OFFER_DISHES} plats au plus, menus compris.`
    return null
  }

  function soumettre() {
    if (manque.length > 0 || !jour || envoyer.isPending) return
    const probleme = verifier()
    if (probleme) return setErreur(probleme)
    setErreur(null)
    envoyer.mutate(
      {
        clientId,
        title: titre.trim(),
        desiredDate: dayKey(jour),
        timeSlot: creneau,
        persons: personnes,
        mealsCount: plats,
        cuisine: cuisine.trim(),
        brief: texte.trim(),
        netCents,
        validityDays: validite,
        dishIds: choix.dishIds.length ? choix.dishIds : undefined,
        menuIds: choix.menuIds.length ? choix.menuIds : undefined,
        expressDishes: choix.express.length ? choix.express : undefined,
      },
      {
        onSuccess: () => {
          track('chef_free_offer_sent', {
            persons: personnes,
            dishes: nbPlatsChoisis,
          })
          toast.success(
            'Offre envoyée',
            `${clientName} la retrouve dans ses demandes sur mesure et peut l’accepter pendant ${validite} jours.`,
          )
          onClose()
        },
        onError: (e) => setErreur(apiMessage(e, 'L’offre n’a pas pu être envoyée.')),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Champ label="Titre de l’offre" htmlFor={`${id}-titre`}>
          <input
            id={`${id}-titre`}
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
            maxLength={255}
            placeholder="Ex. Les repas de la semaine"
            className="input-base"
          />
        </Champ>
        <Champ label="Style culinaire" htmlFor={`${id}-cuisine`}>
          <input
            id={`${id}-cuisine`}
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            maxLength={120}
            placeholder="Ex. méditerranéen"
            className="input-base"
          />
        </Champ>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-navy">Date</p>
        <DatePicker
          mode="single"
          selected={jour}
          disabled={{ before: dansJours(1), after: dansJours(365) }}
          startMonth={dansJours(1)}
          onSelect={(d: Date | undefined) => setJour(d)}
        />
      </div>

      <Champ label="Créneau" htmlFor={`${id}-creneau`}>
        <select
          id={`${id}-creneau`}
          value={creneau}
          onChange={(e) => setCreneau(e.target.value as TimeSlot)}
          className="input-base sm:max-w-xs"
        >
          {SLOTS.map((s) => (
            <option key={s} value={s}>
              {SLOT_LABEL[s]}
            </option>
          ))}
        </select>
      </Champ>

      <div className="flex flex-wrap gap-6">
        <Compteur label="Personnes" value={personnes} onChange={setPersonnes} max={200} />
        <Compteur label="Plats" value={plats} onChange={setPlats} max={50} />
      </div>

      <OfferDishesPicker value={choix} onChange={setChoix} />

      <Champ label="Ce que vous proposez" htmlFor={`${id}-texte`}>
        <textarea
          id={`${id}-texte`}
          rows={3}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          maxLength={2000}
          placeholder="Ce que vous cuisinez, qui fait les courses, ce qu’il faut prévoir…"
          className="input-base resize-y"
        />
      </Champ>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center gap-1">
            <label htmlFor={`${id}-net`} className="text-sm font-semibold text-navy">
              Votre net perçu
            </label>
            <InfoPopover label="Qu’est-ce que le net perçu ?">
              Ce que vous touchez pour la prestation. Le prix payé par votre client s’en déduit,
              commission et TVA comprises.
            </InfoPopover>
          </div>
          <div className="relative w-full max-w-[11rem]">
            <input
              id={`${id}-net`}
              inputMode="decimal"
              value={net}
              onChange={(e) => setNet(e.target.value)}
              placeholder="120"
              className="input-base pr-10 font-display text-xl font-bold tabular-nums"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-display text-xl font-bold text-ink-soft"
            >
              €
            </span>
          </div>
          <p className="mt-1.5 text-[13px] text-ink-soft">10 € au moins.</p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold text-navy">Validité</p>
          <div role="group" aria-label="Validité de l’offre" className="flex flex-wrap gap-2">
            {VALIDITES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setValidite(d)}
                aria-pressed={validite === d}
                className={`rounded-xl px-3 py-2 text-sm font-semibold tabular-nums transition-colors ${
                  validite === d
                    ? 'bg-amber text-navy'
                    : 'bg-cream-soft text-ink-mid hover:bg-cream-deep'
                }`}
              >
                {d} jours
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Le récapitulatif, au taux en vigueur lu depuis l'API : HT, TVA et TTC. */}
      <aside className="rounded-2xl bg-navy p-5 text-white">
        <h3 className="font-display text-base font-bold text-white">Ce que dit cette offre</h3>
        {apercu && rules.data ? (
          <dl className="mt-3 tabular-nums">
            <Ligne label="Votre net perçu" value={centsToEuros(netCents)} fort />
            <Ligne
              label={`Commission Lab’s Food (${(rules.data.commissionBps / 100).toLocaleString('fr-FR')} %)`}
              value={centsToEuros(apercu.commissionCents)}
            />
            <div className="my-2 border-t border-white/15" />
            <Ligne label="Prix HT" value={centsToEuros(apercu.htCents)} fort />
            <Ligne
              label={`TVA (${(apercu.vatRateBps / 100).toLocaleString('fr-FR')} %)`}
              value={centsToEuros(apercu.vatCents)}
            />
            <div className="my-2 border-t border-white/15" />
            <Ligne
              label={`Ce que paie ${clientName}, TTC`}
              value={centsToEuros(apercu.clientPriceCents)}
              fort
            />
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-3xl font-bold text-amber">
                {centsToEuros(apercu.afterTaxCreditCents)}
              </span>
              <span className="text-xs text-white/70">après crédit d’impôt</span>
            </p>
          </dl>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-white/70">
            {rules.isError
              ? 'Le prix client sera calculé à l’envoi.'
              : 'Saisissez votre net perçu pour voir le prix de votre client.'}
          </p>
        )}
      </aside>

      {erreur && (
        <p role="alert" className="text-[13px] leading-relaxed text-red-700">
          {erreur}
        </p>
      )}
      {manque.length > 0 && (
        <p className="text-[13px] text-ink-soft">
          Pour envoyer, indiquez {manque.join(', ').replace(/, ([^,]*)$/, ' et $1')}.
        </p>
      )}

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={soumettre}
          disabled={manque.length > 0 || envoyer.isPending}
          className="btn btn-primary text-sm disabled:opacity-50"
        >
          {envoyer.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Envoyer l’offre
        </button>
        <button onClick={onClose} className="btn btn-ghost text-sm">
          Annuler
        </button>
      </div>
    </div>
  )
}

function Champ({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-navy">
        {label}
      </label>
      {children}
    </div>
  )
}

function Compteur({
  label,
  value,
  onChange,
  max,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  max: number
}) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-navy">{label}</p>
      <div className="inline-flex items-center gap-3 rounded-xl border border-[color:var(--line-strong)] px-2 py-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, value - 1))}
          disabled={value <= 1}
          aria-label={`Moins de ${label.toLowerCase()}`}
          className="hit rounded-lg bg-cream-soft p-1 text-ink-mid disabled:opacity-40"
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span className="min-w-[1.5rem] text-center font-semibold tabular-nums text-navy">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Plus de ${label.toLowerCase()}`}
          className="hit rounded-lg bg-cream-soft p-1 text-ink-mid disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

function Ligne({ label, value, fort }: { label: string; value: string; fort?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <dt className={`text-xs ${fort ? 'font-semibold text-white' : 'text-white/70'}`}>{label}</dt>
      <dd className={`shrink-0 text-sm ${fort ? 'font-bold text-white' : 'text-white/75'}`}>
        {value}
      </dd>
    </div>
  )
}
