'use client'

import type { ReactNode } from 'react'
import type { WeekCard, PublicServiceOffer } from '@/lib/api/menus'
import { Prix } from '@/components/shared/Prix'
import { lieuDuChef } from '@/lib/menu/lieu'
import { comprisLabel, personnesLabel } from '@/lib/offres/supplements'
import { offerEuros, offerSummary, platsLabel, type OfferPrice } from '@/lib/api/service-offers'

/**
 * Le récapitulatif.
 *
 * Il ne calcule rien : `GET /service-offers/{id}/price` rend chaque ligne, y
 * compris les suppléments par personne et par plat, et le montant après
 * crédit d'impôt. C'est le même calcul que celui qui s'appliquera à la
 * réservation : ce que le client lit ici est ce qu'il paiera.
 *
 * Le batch cooker n'y figure que par son nom (MajorD, 06/12) : ni dénomination,
 * ni statut, ni contact à l'écran. On le joint par la messagerie.
 */
export function SummaryCard({
  chef,
  meals,
  date,
  slot,
  persons,
  extraMeals,
  offre,
  coursesParMoi,
  prix,
  address,
}: {
  chef: WeekCard | null
  meals: { id: string; name: string }[]
  date: string
  slot: string
  persons: number
  extraMeals: number
  offre: PublicServiceOffer | null
  coursesParMoi: boolean
  /** `null` tant que l'API n'a pas répondu. */
  prix: OfferPrice | null
  address?: string
}) {
  const dateLabel = date
    ? new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
    : null
  const nom = chef?.chef.displayName ?? null
  // Sans menu publié cette semaine, pas de titre : jamais « null · Nice ».
  const sousNom = chef ? [chef.title, lieuDuChef(chef.chef)].filter(Boolean).join(' · ') : ''

  return (
    <aside className="rounded-3xl bg-navy p-5 text-white lg:p-6">
      {nom && (
        <div className="flex items-center gap-3 border-b border-white/10 pb-4">
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber font-display text-lg font-bold text-navy"
          >
            {nom.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold leading-tight">{nom}</p>
            <p className="mt-0.5 truncate text-xs text-white/65">
              Votre batch cooker{sousNom ? ` · ${sousNom}` : ''}
            </p>
          </div>
        </div>
      )}

      <dl className={`grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2.5 text-[13px] leading-snug ${nom ? 'mt-4' : ''}`}>
        <Ligne label="Quand">
          {dateLabel ? (
            <>
              <span className="first-letter:uppercase">{dateLabel}</span>
              <Sous>{slot || 'Créneau à choisir'}</Sous>
            </>
          ) : (
            <span className="text-white/65">Date à choisir</span>
          )}
        </Ligne>
        {address && <Ligne label="Où">{address}</Ligne>}
        {offre && (
          <Ligne label="Formule">
            {offre.name}
            {/* Les plats et les courses ont leur ligne plus bas : ne pas les redire ici. */}
            <Sous>{offre.supplements ? comprisLabel(offre.supplements) : offerSummary(offre)}</Sous>
          </Ligne>
        )}
        <Ligne label="Plats">
          {platsDuRecap(meals.length, offre?.mealsIncluded ?? null)}
          <Sous>
            {meals.length > 0 ? meals.map((m) => m.name).join(', ') : 'Au choix avec votre batch cooker'}
          </Sous>
        </Ligne>
        <Ligne label="Personnes">
          {personnesLabel(persons)}
          <Sous>
            {prix && persons > prix.rules.includedPersons
              ? `${prix.rules.includedPersons} comprise${prix.rules.includedPersons > 1 ? 's' : ''}, ${persons - prix.rules.includedPersons} en supplément`
              : 'Comprises dans la formule'}
          </Sous>
        </Ligne>
        {extraMeals > 0 && (
          <Ligne label="En plus">
            {`${extraMeals} plat${extraMeals > 1 ? 's' : ''}`}
            <Sous>Au-delà de ce que comprend la formule</Sous>
          </Ligne>
        )}
        <Ligne label="Courses">
          {!offre?.shoppingIncluded
            ? 'À votre charge'
            : coursesParMoi
              ? 'Vous les faites vous-même'
              : `Faites par ${nom ? nom.split(' ')[0] : 'votre batch cooker'}`}
        </Ligne>
      </dl>

      <div className="mt-5 space-y-1.5 border-t border-white/10 pt-5">
        {prix ? (
          <>
            <Row label="Formule" value={offerEuros(prix.priceCents)} />
            {prix.extraPersonsCents > 0 && (
              <Row
                label={`+ ${persons - prix.rules.includedPersons} personne${persons - prix.rules.includedPersons > 1 ? 's' : ''}`}
                value={offerEuros(prix.extraPersonsCents)}
              />
            )}
            {prix.extraMealsCents > 0 && (
              <Row
                label={`+ ${extraMeals} plat${extraMeals > 1 ? 's' : ''}`}
                value={offerEuros(prix.extraMealsCents)}
              />
            )}
            {prix.shoppingFeeCents > 0 && (
              <>
                {/* CGV 10 : le forfait est le temps du batch cooker, il ouvre droit
                    au crédit d'impôt ; les ingrédients sont des débours, à part. */}
                <Row label="Forfait courses" value={offerEuros(prix.shoppingFeeCents)} />
                <p className="text-xs leading-relaxed text-white/60">
                  Les ingrédients sont payés à part, au montant exact des tickets, sans marge.
                  Ils n’ouvrent pas droit au crédit d’impôt.
                </p>
              </>
            )}
            <div className="border-t border-white/10 pt-3">
              <Prix
                apresCredit={offerEuros(prix.amountAfterTax)}
                total={offerEuros(prix.amountTtc)}
                lead="Ce que vous payez"
                tone="dark"
                taille="lg"
                align="right"
              />
            </div>
          </>
        ) : offre ? (
          /* En attendant la réponse de l'API : le prix de l'offre seule,
             annoncé comme tel plutôt que pris pour un total. */
          <>
            <Row label="À partir de" value={offerEuros(offre.priceCents)} />
            <p className="text-xs leading-relaxed text-white/60">Calcul du total en cours…</p>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-white/65">
            Choisissez une formule : son prix s’affichera ici.
          </p>
        )}
      </div>
    </aside>
  )
}

/** « 3 plats », et « 2 plats choisis sur 3 » tant qu'il en manque : jamais « 3 sur 3 ». */
function platsDuRecap(choisis: number, compris: number | null): string {
  if (compris == null || choisis === compris) return platsLabel(choisis)
  if (choisis === 0) return `${platsLabel(compris)} à choisir`
  return `${platsLabel(choisis)} choisi${choisis > 1 ? 's' : ''} sur ${compris}`
}

function Ligne({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-white/60">{label}</dt>
      <dd className="min-w-0 font-semibold">{children}</dd>
    </>
  )
}

function Sous({ children }: { children: ReactNode }) {
  return <span className="mt-0.5 block text-xs font-normal text-white/65">{children}</span>
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-[13px] text-white/70">
      <span>{label}</span>
      <span className="font-semibold tabular-nums text-white">{value}</span>
    </div>
  )
}
