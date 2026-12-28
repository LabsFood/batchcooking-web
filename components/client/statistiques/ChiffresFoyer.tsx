'use client'

import { useState, type ReactNode } from 'react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { Skeleton, SkeletonCard, SkeletonGroup } from '@/components/shared/Skeleton'
import { useHouseholdStats, type HouseholdFigures } from '@/lib/api/household'
import { apiMessage } from '@/lib/api/messages'
import { offerEuros } from '@/lib/api/service-offers'
import { pluriel } from '@/lib/client/menu-semaine'
import { cn } from '@/lib/utils'

const PERIODES = [
  ['month', 'Ce mois-ci'],
  ['all', 'Depuis le début'],
] as const

const nombre = (n: number, decimales = 0) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: decimales })

/** « 2,4 kg », « 350 g », « 6 pièces » : ce que le foyer avait déjà, et qui a été cuisiné. */
function poids({ grams, pieces }: HouseholdFigures['savedProducts']) {
  if (grams >= 1000) return `${nombre(grams / 1000, 1)} kg`
  if (grams > 0) return `${nombre(grams)} g`
  return pieces > 0 ? pluriel(pieces, 'pièce') : '0 g'
}

/** Trois blocs, calculés par l'API sur les sessions réalisées : rien n'est estimé ici. */
export function ChiffresFoyer() {
  const stats = useHouseholdStats()
  const [periode, setPeriode] = useState<'month' | 'all'>('month')

  if (stats.isPending) {
    return (
      <SkeletonGroup className="space-y-4">
        <Skeleton className="h-11 w-64 rounded-full" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} className="h-24" />
          ))}
        </div>
      </SkeletonGroup>
    )
  }
  if (stats.isLoadingError) {
    return (
      <div className="panel p-6 text-center">
        <p className="text-sm leading-relaxed text-ink-mid">
          {apiMessage(stats.error, 'Vos chiffres n’arrivent pas. Réessayez dans un instant.')}
        </p>
        <button type="button" className="btn btn-outline mt-4" onClick={() => stats.refetch()}>
          Réessayer
        </button>
      </div>
    )
  }

  const f = stats.data[periode]
  return (
    <div className="space-y-5">
      <div
        role="group"
        aria-label="Période"
        className="inline-flex rounded-full bg-cream-soft p-1"
      >
        {PERIODES.map(([cle, label]) => (
          <button
            key={cle}
            type="button"
            aria-pressed={periode === cle}
            onClick={() => setPeriode(cle)}
            className={cn(
              'min-h-10 rounded-full px-4 text-[13px] font-semibold transition-colors',
              periode === cle ? 'bg-navy text-white' : 'text-ink-mid hover:text-navy',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Bloc titre="Temps et argent">
        <Chiffre
          label="Heures gagnées"
          valeur={`${nombre(f.hoursSaved, 1)} h`}
          sous={f.sessions > 0 ? `${nombre(f.hoursSaved / f.sessions, 1)} h par session` : undefined}
        />
        <Chiffre label="Crédit d’impôt" valeur={offerEuros(f.taxCreditCents)} />
        <Chiffre
          label="Prix d’un repas"
          info="Le prix de vos sessions après crédit d’impôt, divisé par le nombre de repas. Les courses n’y sont pas : elles se paient à part."
          valeur={f.mealPrice ? `${offerEuros(f.mealPrice.ttcCents)} TTC` : '—'}
          sous={
            f.mealPrice
              ? `${offerEuros(f.mealPrice.htCents)} HT · TVA ${nombre(f.mealPrice.vatRateBps / 100, 1)} %`
              : 'après votre première session'
          }
        />
        <Chiffre label="Sessions" valeur={nombre(f.sessions)} />
      </Bloc>

      <Bloc
        titre="Anti-gaspi"
        note="En France, chaque habitant jette en moyenne 19 kg d’aliments encore mangeables par an chez lui (SDES, 2024)."
      >
        <Chiffre
          label="Plats mangés à temps"
          valeur={f.eatenInTime ? `${f.eatenInTime.count} sur ${f.eatenInTime.total}` : '—'}
          sous={f.eatenInTime ? 'd’après « Mon frigo »' : 'marquez vos plats dans « Mon frigo »'}
        />
        <Chiffre
          label="Produits optimisés"
          info={
            f.savedProducts.grams > 0 && f.savedProducts.pieces > 0
              ? `Les produits que vous aviez déjà et que votre batch cooker a cuisinés, d’après vos listes de courses. ${pluriel(f.savedProducts.pieces, 'produit compté', 'produits comptés')} à la pièce ne ${f.savedProducts.pieces > 1 ? 'sont' : 'est'} pas dans ce poids.`
              : 'Les produits que vous aviez déjà et que votre batch cooker a cuisinés, d’après vos listes de courses.'
          }
          valeur={poids(f.savedProducts)}
          sous="déjà chez vous, cuisinés"
        />
      </Bloc>

      <Bloc titre="Bien-être">
        <Chiffre label="Repas faits maison" valeur={nombre(f.homemadeMeals)} />
        <Chiffre label="Recettes différentes" valeur={nombre(f.differentRecipes)} />
      </Bloc>
    </div>
  )
}

function Bloc({ titre, note, children }: { titre: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-navy">{titre}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{children}</div>
      {note && <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-ink-soft">{note}</p>}
    </section>
  )
}

function Chiffre({
  label,
  valeur,
  sous,
  info,
}: {
  label: string
  valeur: string
  sous?: string
  info?: string
}) {
  return (
    <div className="panel p-4">
      <p className="text-[13px] leading-snug text-ink-mid">
        {label}{' '}
        {info && <InfoPopover label={`${label} : ce qui est compté`}>{info}</InfoPopover>}
      </p>
      <p className="mt-1 whitespace-nowrap font-display text-[22px] font-bold leading-tight tabular-nums text-navy sm:text-2xl">
        {valeur}
      </p>
      {sous && <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">{sous}</p>}
    </div>
  )
}
