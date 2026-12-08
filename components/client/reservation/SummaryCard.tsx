'use client'

import type { ReactNode } from 'react'
import { Clock, MapPin, Plus, ShoppingBasket, Star, Users, UtensilsCrossed } from 'lucide-react'
import type { WeekCard, PublicServiceOffer } from '@/lib/api/menus'
import { lieuDuChef } from '@/lib/menu/lieu'
import { personnesLabel } from '@/lib/offres/supplements'
import { offerEuros, offerSummary, platsLabel, type OfferPrice } from '@/lib/api/service-offers'

/**
 * Le récapitulatif (maquette revue avec MajorD le 06/12).
 *
 * En tête le batch cooker, puis la date comme une page de calendrier, une
 * ligne par sujet avec son icône, et les prix jusqu'à ce qui reste à payer.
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
  const jour = date ? new Date(`${date}T12:00:00`) : null
  const nom = chef?.chef.displayName ?? null
  const prenom = nom ? nom.split(' ')[0] : 'votre batch cooker'
  const lieu = chef ? lieuDuChef(chef.chef) : null
  const note = chef?.chef.rating ?? null
  const avis = chef?.chef.reviewCount ?? null
  // « 12 rue des Carmes, 44000 Nantes » : la rue, puis le code postal et la ville.
  const coupe = (address ?? '').lastIndexOf(', ')
  const rue = coupe > 0 ? (address ?? '').slice(0, coupe) : (address ?? '')
  const ville = coupe > 0 ? (address ?? '').slice(coupe + 2) : ''
  const supplementPersonnes = prix ? persons - prix.rules.includedPersons : 0
  const chefFaitCourses = !!offre?.shoppingIncluded && !coursesParMoi

  return (
    <aside className="rounded-3xl bg-navy p-5 text-white lg:p-6">
      {nom && (
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-amber font-display text-[22px] font-bold text-navy shadow-[0_0_0_3px_theme(colors.navy.DEFAULT),0_0_0_4.5px_rgba(243,156,18,0.6)]"
          >
            {nom.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/75">Votre batch cooker</p>
            <p className="mt-0.5 truncate font-display text-[19px] font-bold leading-tight">
              {nom}
            </p>
            {(note != null || lieu) && (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/90">
                {note != null && (
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="h-3.5 w-3.5 fill-[#F5B041] text-[#F5B041]" aria-hidden />
                    {note.toLocaleString('fr-FR', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                    {avis ? ` · ${avis} avis` : ''}
                  </span>
                )}
                {lieu && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#F5B041]" aria-hidden />
                    {lieu.replace(' · ', ', ')}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
      )}

      {/* La date, comme une page de calendrier. */}
      <div
        className={`flex items-center gap-3.5 border-y border-white/10 py-3.5 ${nom ? 'mt-[18px]' : ''}`}
      >
        <span
          aria-hidden
          className="w-14 shrink-0 overflow-hidden rounded-xl bg-white text-center text-navy"
        >
          <span className="block bg-amber py-1 text-xs font-bold">
            {jour ? jour.toLocaleDateString('fr-FR', { month: 'short' }) : 'date'}
          </span>
          <span className="block pb-[7px] pt-1.5 font-display text-2xl font-bold leading-none">
            {jour ? jour.getDate() : '?'}
          </span>
        </span>
        <span className="min-w-0">
          <span className="block font-display text-base font-bold leading-snug first-letter:uppercase">
            {jour
              ? jour.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
              : 'Date à choisir'}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-white/80">
            <Clock className="h-4 w-4 shrink-0 text-[#F5B041]" aria-hidden />
            {slot && jour ? slot : 'Créneau à choisir'}
            {slot && jour && offre ? ` · ${duree(offre.durationMinutes)}` : ''}
          </span>
        </span>
      </div>

      <ul className="mt-4 space-y-3.5">
        {address && (
          <Ligne Icon={MapPin} label="Où" valeur={rue}>
            {ville && <Sous>{ville}</Sous>}
          </Ligne>
        )}
        <Ligne Icon={UtensilsCrossed} label="Formule" valeur={offre?.name ?? 'Formule à choisir'}>
          {offre && (
            <Sous>
              {[
                platsDuRecap(meals.length, offre.mealsIncluded ?? null),
                offre.supplements
                  ? `${personnesLabel(offre.supplements.includedPersons)} comprise${offre.supplements.includedPersons > 1 ? 's' : ''}`
                  : offerSummary(offre),
              ].join(', ')}
            </Sous>
          )}
          {meals.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {meals.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-2 text-xs font-medium text-white/90"
                >
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber" />
                  {m.name}
                </li>
              ))}
            </ul>
          ) : (
            <Sous>Plats au choix avec votre batch cooker</Sous>
          )}
        </Ligne>
        <Ligne Icon={Users} label="Personnes" valeur={personnesLabel(persons)}>
          <Sous>
            {prix && supplementPersonnes > 0
              ? `${prix.rules.includedPersons} comprise${prix.rules.includedPersons > 1 ? 's' : ''}, ${supplementPersonnes} en supplément`
              : 'Comprises dans la formule'}
          </Sous>
        </Ligne>
        {extraMeals > 0 && (
          <Ligne Icon={Plus} label="En plus" valeur={platsLabel(extraMeals)}>
            <Sous>Au-delà de ce que comprend la formule</Sous>
          </Ligne>
        )}
        <Ligne
          Icon={ShoppingBasket}
          label="Courses"
          valeur={
            !offre?.shoppingIncluded
              ? 'À votre charge'
              : coursesParMoi
                ? 'Vous les faites vous-même'
                : `Faites par ${prenom}`
          }
        >
          {/* CGV 10 : les ingrédients sont des débours, payés à part. */}
          {chefFaitCourses && <Sous>Ingrédients payés à part, au ticket, sans marge</Sous>}
        </Ligne>
      </ul>

      <div className="mt-[18px] border-t border-white/10 pt-3.5">
        {prix ? (
          <>
            <Row label="Formule" value={offerEuros(prix.priceCents)} />
            {prix.extraPersonsCents > 0 && (
              <Row
                label={`+ ${supplementPersonnes} personne${supplementPersonnes > 1 ? 's' : ''}`}
                value={offerEuros(prix.extraPersonsCents)}
              />
            )}
            {prix.extraMealsCents > 0 && (
              <Row label={`+ ${platsLabel(extraMeals)}`} value={offerEuros(prix.extraMealsCents)} />
            )}
            {/* CGV 10 : le forfait est le temps du batch cooker, il ouvre droit au crédit d'impôt. */}
            {prix.shoppingFeeCents > 0 && (
              <Row label="Forfait courses" value={offerEuros(prix.shoppingFeeCents)} />
            )}
            <Row label="Total avant déduction" value={offerEuros(prix.amountTtc)} />
            {prix.amountTtc > prix.amountAfterTax && (
              <Row
                label="Crédit d’impôt"
                value={`− ${offerEuros(prix.amountTtc - prix.amountAfterTax)}`}
                tone="text-mint-deep"
              />
            )}
            <div className="mt-3 flex items-end justify-between gap-3 border-t border-white/10 pt-3.5">
              <span>
                <span className="block text-[13px] font-semibold">Ce que vous payez</span>
                <span className="mt-0.5 block text-xs text-white/85">après crédit d’impôt</span>
              </span>
              <span className="font-display text-[34px] font-bold leading-none tabular-nums text-amber">
                {offerEuros(prix.amountAfterTax)}
              </span>
            </div>
          </>
        ) : offre ? (
          /* En attendant la réponse de l'API : le prix de l'offre seule,
             annoncé comme tel plutôt que pris pour un total. */
          <>
            <Row label="À partir de" value={offerEuros(offre.priceCents)} />
            <p className="text-xs leading-relaxed text-white/70">Calcul du total en cours…</p>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-white/75">
            Choisissez une formule : son prix s’affichera ici.
          </p>
        )}
      </div>
    </aside>
  )
}

/** « 3 heures », « 2 h 30 », « 45 minutes ». */
function duree(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} minutes`
  if (m === 0) return `${h} heure${h > 1 ? 's' : ''}`
  return `${h} h ${String(m).padStart(2, '0')}`
}

/** « 3 plats », et « 2 plats choisis sur 3 » tant qu'il en manque : jamais « 3 sur 3 ». */
function platsDuRecap(choisis: number, compris: number | null): string {
  if (compris == null || choisis === compris) return platsLabel(choisis)
  if (choisis === 0) return `${platsLabel(compris)} à choisir`
  return `${platsLabel(choisis)} choisi${choisis > 1 ? 's' : ''} sur ${compris}`
}

function Ligne({
  Icon,
  label,
  valeur,
  children,
}: {
  Icon: typeof MapPin
  label: string
  valeur: string
  children?: ReactNode
}) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3">
      <span
        aria-hidden
        className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-amber text-navy"
      >
        <Icon className="h-4 w-4" strokeWidth={1.9} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-white/70">{label}</span>
        <span className="mt-0.5 block text-[13px] font-semibold leading-snug">{valeur}</span>
        {children}
      </span>
    </li>
  )
}

function Sous({ children }: { children: ReactNode }) {
  return <span className="mt-px block text-xs leading-relaxed text-white/75">{children}</span>
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between text-[13px] leading-[1.9]">
      <span className="text-white/90">{label}</span>
      <span className={`font-semibold tabular-nums ${tone ?? 'text-white'}`}>{value}</span>
    </div>
  )
}
