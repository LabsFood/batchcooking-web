'use client'

import type { ReactNode } from 'react'
import { Gift } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import type { PricingRules } from '@/lib/api/bookings'
import {
  DEFAULT_OFFER_MINUTES,
  OFFER_LIMITS,
  offerDuration,
  offerEuros,
  type ServiceOfferInput,
} from '@/lib/api/service-offers'
import { LIMITES_SUPPLEMENTS, personnesLabel } from '@/lib/offres/supplements'
import { Aide, ChampEuros, Compteur, Interrupteur, Libelle, Partie } from './champs'
import { apercuDuPrix, eurosExacts } from '@/lib/chef/argent'
import { LegendeCreneaux } from './LegendeCreneaux'

/** Les durées qu'on propose d'un clic. Le champ accepte le reste. */
const DUREES = [120, 150, 180, 240, 300, 360]

/**
 * Le formulaire d'une offre, en quatre parties : ce que le client lit, le prix et
 * les personnes, les courses, la place que l'offre prend dans l'agenda.
 */
export function OfferFields({
  value,
  onChange,
  rules,
}: {
  value: ServiceOfferInput
  onChange: (v: ServiceOfferInput) => void
  rules: PricingRules | undefined
}) {
  const set = <K extends keyof ServiceOfferInput>(k: K, v: ServiceOfferInput[K]) =>
    onChange({ ...value, [k]: v })

  return (
    <>
      <Partie titre="L’offre" precision="ce que le client lit">
        <Libelle htmlFor="offre-nom">Nom</Libelle>
        <input
          id="offre-nom"
          value={value.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="Session 4 heures"
          maxLength={120}
          className="input-base py-2.5"
        />

        <div className="mt-4">
          <Libelle htmlFor="offre-description">
            Description <span className="font-normal text-ink-soft">(facultative)</span>
          </Libelle>
          <textarea
            id="offre-description"
            value={value.description ?? ''}
            onChange={(e) => set('description', e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Cinq plats pour la semaine, contenants fournis."
            className="input-base resize-y py-2.5"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span id="offre-plats" className="flex items-center gap-1 text-[13px] font-semibold text-navy">
            Nombre de plats
            <InfoPopover label="Pourquoi un nombre fixe ?">
              La formule est un forfait : le client choisit exactement ce nombre de
              plats sur votre carte. Chaque plat et sa liste de courses suivent le
              nombre de personnes.
            </InfoPopover>
          </span>
          <Compteur
            id="offre-plats"
            label="Nombre de plats"
            value={value.mealsIncluded}
            min={OFFER_LIMITS.mealsMin}
            max={OFFER_LIMITS.mealsMax}
            depart={3}
            onChange={(n) => set('mealsIncluded', n)}
          />
        </div>
      </Partie>

      <Partie titre="Prix et personnes">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Libelle htmlFor="offre-prix">Prix de la session</Libelle>
            <ChampEuros
              id="offre-prix"
              cents={value.priceCents}
              onChange={(c) => set('priceCents', c ?? 0)}
            />
            <Aide>
              {rules
                ? `TTC, payé par le client. Vous en encaissez ${eurosExacts(apercuDuPrix(value.priceCents, rules).netCents)}.`
                : 'TTC, payé par le client.'}
            </Aide>
          </div>
          <div>
            <span id="offre-personnes" className="mb-1.5 block text-[13px] font-semibold text-navy">
              Personnes comprises
            </span>
            <Compteur
              id="offre-personnes"
              label="Personnes comprises"
              value={value.includedPersons}
              min={1}
              max={LIMITES_SUPPLEMENTS.personsMax}
              depart={2}
              onChange={(n) => set('includedPersons', n)}
            />
            {value.includedPersons != null && (
              <Aide>Le prix couvre {personnesLabel(value.includedPersons)}.</Aide>
            )}
          </div>
        </div>
        <div className="mt-4 sm:w-[calc(50%-0.5rem)]">
          <Libelle htmlFor="offre-personne-en-plus">Par personne en plus</Libelle>
          <ChampEuros
            id="offre-personne-en-plus"
            cents={value.extraPersonCents}
            placeholder="18"
            onChange={(c) => set('extraPersonCents', c)}
          />
          <Aide>0 pour l’offrir. Chaque plat est cuisiné pour le nombre de personnes réservé.</Aide>
        </div>
      </Partie>

      <Partie titre="Courses">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p id="offre-courses" className="text-[13px] font-semibold text-navy">
              Je fais les courses
            </p>
            <Aide>
              Le client peut toujours les faire lui-même : le forfait n’est alors pas
              facturé.
            </Aide>
          </div>
          <Interrupteur
            on={value.shoppingIncluded ?? false}
            onChange={(on) => set('shoppingIncluded', on)}
            label="Je fais les courses"
          />
        </div>

        {value.shoppingIncluded && (
          <div className="mt-4 grid grid-cols-1 items-start gap-x-4 gap-y-2 sm:grid-cols-[10rem_1fr]">
            <div>
              <Libelle htmlFor="offre-forfait">Forfait courses</Libelle>
              <ChampEuros
                id="offre-forfait"
                cents={value.shoppingFeeCents ?? 0}
                onChange={(c) => set('shoppingFeeCents', c ?? 0)}
              />
            </div>
            <div className="sm:pt-7">
              {(value.shoppingFeeCents ?? 0) === 0 ? (
                <p className="flex items-center gap-1.5 text-xs text-mint-ink">
                  <Gift className="h-4 w-4" aria-hidden /> Les courses sont offertes.
                </p>
              ) : (
                <p className="text-xs leading-relaxed text-ink-soft">
                  Il rémunère votre temps en magasin, pas le prix des produits.
                </p>
              )}
              {/* Recettes lot 6 : un conseil, jamais un refus. */}
              {rules?.groceries && rules.groceries.recommendedShoppingFeeMinCents > 0 && (
                <p className="mt-1 text-xs text-ink-soft">
                  Minimum conseillé : {offerEuros(rules.groceries.recommendedShoppingFeeMinCents)}.
                </p>
              )}
            </div>
          </div>
        )}
      </Partie>

      <Partie titre="Agenda" precision="la place que l’offre prend">
        <div role="group" aria-label="Créneau bloqué" className="flex flex-wrap gap-1.5">
          <Puce on={value.durationMinutes == null} onClick={() => set('durationMinutes', undefined)}>
            Par défaut
          </Puce>
          {DUREES.map((d) => (
            <Puce key={d} on={value.durationMinutes === d} onClick={() => set('durationMinutes', d)}>
              {offerDuration(d)}
            </Puce>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label htmlFor="offre-duree" className="text-xs text-ink-soft">
            Autre durée, en minutes
          </label>
          <input
            id="offre-duree"
            type="number"
            min={OFFER_LIMITS.durationMin}
            max={OFFER_LIMITS.durationMax}
            step={15}
            value={value.durationMinutes ?? ''}
            onChange={(e) =>
              set('durationMinutes', e.target.value === '' ? undefined : Number(e.target.value))
            }
            placeholder={String(DEFAULT_OFFER_MINUTES)}
            className="input-base w-28 py-2 tabular-nums"
          />
        </div>
        <Aide>
          Le client ne voit pas cette durée : elle réserve le temps dans votre agenda.
          « Par défaut » bloque {offerDuration(DEFAULT_OFFER_MINUTES)}.
        </Aide>
        <LegendeCreneaux minutes={value.durationMinutes || DEFAULT_OFFER_MINUTES} />
      </Partie>
    </>
  )
}

function Puce({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`hit rounded-full border-[1.5px] px-3.5 py-2 text-xs font-semibold transition-colors ${
        on
          ? 'border-navy bg-navy text-white'
          : 'border-[rgba(31,42,55,0.14)] bg-paper text-ink-mid hover:border-navy hover:text-navy'
      }`}
    >
      {children}
    </button>
  )
}
