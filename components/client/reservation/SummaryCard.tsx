'use client'

import {
  CalendarRange,
  ChefHat,
  Clock,
  MapPin,
  ShoppingBasket,
  Sparkles,
  Users,
} from 'lucide-react'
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
    : '—'

  return (
    <aside className="bg-navy text-white rounded-3xl p-5 lg:p-6 relative overflow-hidden">
      <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-amber/25 blur-3xl pointer-events-none" />
      <div className="relative">
        <p className="text-[10px] uppercase tracking-[0.2em] font-mono text-amber mb-3 inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> Récap
        </p>

        <ul className="space-y-2 text-sm">
          {chef && (
            <Line
              Icon={ChefHat}
              label={chef.chef.displayName}
              // Sans menu publié cette semaine, pas de titre : jamais « null · Nice ».
              sub={[chef.title, lieuDuChef(chef.chef)].filter(Boolean).join(' · ')}
            />
          )}
          {offre && (
            <Line
              Icon={Clock}
              label={offre.name}
              // Les plats et les courses ont leur ligne plus bas : ne pas les redire ici.
              sub={offre.supplements ? comprisLabel(offre.supplements) : offerSummary(offre)}
            />
          )}
          <Line
            Icon={Sparkles}
            label={platsDuRecap(meals.length, offre?.mealsIncluded ?? null)}
            sub={
              meals.length > 0
                ? meals.map((m) => m.name).join(', ')
                : 'Au choix avec votre batch cooker'
            }
          />
          <Line Icon={CalendarRange} label={dateLabel} sub={slot || 'Créneau à choisir'} />
          <Line
            Icon={Users}
            label={personnesLabel(persons)}
            sub={
              prix && persons > prix.rules.includedPersons
                ? `${prix.rules.includedPersons} comprise${prix.rules.includedPersons > 1 ? 's' : ''}, ${persons - prix.rules.includedPersons} en supplément`
                : 'Comprises dans la formule'
            }
          />
          {extraMeals > 0 && (
            <Line
              Icon={ChefHat}
              label={`${extraMeals} plat${extraMeals > 1 ? 's' : ''} en plus`}
              sub="Au-delà de ce que comprend la formule"
            />
          )}
          {address && <Line Icon={MapPin} label="Adresse" sub={address} />}
          <Line
            Icon={ShoppingBasket}
            label="Courses"
            sub={
              !offre?.shoppingIncluded
                ? 'À votre charge'
                : coursesParMoi
                  ? 'Vous les faites vous-même'
                  : `Faites par ${chef ? chef.chef.displayName.split(' ')[0] : 'le chef'}`
            }
          />
        </ul>

        <div className="mt-5 pt-5 border-t border-white/10 space-y-1.5">
          {prix ? (
            <>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/50">
                Prestation
              </p>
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
                  <p className="pt-2 text-[10px] font-mono uppercase tracking-[0.2em] text-white/50">
                    Courses
                  </p>
                  <Row label="Forfait courses" value={offerEuros(prix.shoppingFeeCents)} />
                  <p className="text-[11px] leading-relaxed text-white/55">
                    Courses (ingrédients) : payées à part par carte, au montant exact, sans
                    marge. Elles n’ouvrent pas droit au crédit d’impôt.
                  </p>
                </>
              )}
              <div className="pt-3 border-t border-white/10">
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
              <p className="text-[11px] leading-relaxed text-white/55">
                Calcul du total en cours…
              </p>
            </>
          ) : (
            <p className="text-[12px] leading-relaxed text-white/60">
              Choisissez une formule : son prix s&apos;affichera ici.
            </p>
          )}
        </div>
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

function Line({ Icon, label, sub }: { Icon: any; label: string; sub: string }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="w-7 h-7 rounded-lg bg-white/5 text-amber flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-tight">{label}</p>
        <p className="text-[11px] text-white/55 leading-snug truncate">{sub}</p>
      </div>
    </li>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs text-white/65">
      <span>{label}</span>
      <span className="text-white font-semibold">{value}</span>
    </div>
  )
}
