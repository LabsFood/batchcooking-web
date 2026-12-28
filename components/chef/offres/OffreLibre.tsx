'use client'

import { useId, useMemo, useState, type ReactNode } from 'react'
import { Loader2, Minus, Plus } from 'lucide-react'
import DatePicker from '@/components/shared/DatePicker'
import { useToast } from '@/components/shared/Toaster'
import OfferDishesPicker, {
  EMPTY_CHOICE,
  countDishes,
  type OfferDishesChoice,
} from '@/components/chef/offres/OfferDishesPicker'
import { PrixClient, PrixLu } from '@/components/chef/offres/PrixClient'
import { useMenus } from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'
import {
  MAX_OFFER_DISHES,
  SLOT_LABEL,
  usePricingRules,
  useSendFreeOffer,
  type TimeSlot,
} from '@/lib/api/quotes'
import { apercuDuPrix, prixSaisi, refusDuPrix } from '@/lib/chef/argent'
import { aParis, dayKey } from '@/lib/time'
import { track } from '@/lib/analytics'

/* ─────────────────────────────────────────────────────────────────────────────
   L'offre libre (MajorD, 14/12) : le batch cooker propose une prestation comme
   un client fait sa demande sur mesure, sans passer par une formule. Mêmes
   champs que la demande du client (titre, date, créneau, personnes, plats,
   cuisine, texte), sans les régimes ni l'adresse : la séance a lieu à celle du
   profil du client. Le montant est le prix payé par le client, TTC, comme dans une
   réponse à une demande ; le client reçoit l'offre dans « Mes demandes » et l'accepte ou la
   refuse.
   ───────────────────────────────────────────────────────────────────────────── */

const SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening']
const VALIDITES = [3, 7, 14]

const dansJours = (n: number) => {
  const d = aParis()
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
  const [prix, setPrix] = useState('')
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

  const cents = prixSaisi(prix)
  const apercu = rules.data && cents != null ? apercuDuPrix(cents, rules.data) : null

  // Un bouton grisé dit ce qu'il attend.
  const manque = [
    !clientId && 'un client',
    !titre.trim() && 'un titre',
    !cuisine.trim() && 'un style culinaire',
    !jour && 'une date',
    !texte.trim() && 'ce que vous proposez',
    cents == null && 'le prix payé par le client',
  ].filter(Boolean) as string[]

  function verifier(): string | null {
    const refus = refusDuPrix(cents, apercu)
    if (refus) return refus
    if (nbPlatsChoisis > MAX_OFFER_DISHES)
      return `Une offre porte ${MAX_OFFER_DISHES} plats au plus, menus compris.`
    return null
  }

  function soumettre() {
    if (manque.length > 0 || !jour || cents == null || envoyer.isPending) return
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
        clientPriceCents: cents,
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

      <div className="grid gap-5 border-t border-[var(--line)] pt-4 sm:grid-cols-2">
        <PrixClient
          id={`${id}-prix`}
          valeur={prix}
          onChange={setPrix}
          apercu={apercu}
          indisponible={rules.isError}
        />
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

      <aside className="rounded-2xl bg-navy p-5 text-white">
        <PrixLu clientName={clientName} apercu={apercu} />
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
