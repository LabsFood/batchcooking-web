'use client'

import Link from 'next/link'
import { Check, UtensilsCrossed, X } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { countryLabel } from '@/lib/chef/countries'
import { refLabel } from '@/lib/api/referentials'
import { DIFFICULTY_LABEL } from '@/lib/api/chef-catalog'
import type { SuggestionDish } from './constantes'

/**
 * La fiche d'une proposition.
 *
 * Tout ce que l'API donne, sauf la recette : elle n'est pas dans la réponse.
 * On le dit, plutôt que de laisser croire qu'un plat adopté arriverait sans
 * ingrédients.
 */
export function SuggestionDialog({
  dish,
  onClose,
  dietList,
  allergenList,
  categoryList,
  onAdopt,
  adopting,
  adoptLabel = 'Adopter ce plat',
  offer = false,
}: {
  dish: SuggestionDish | null
  onClose: () => void
  dietList: { code: string; label: string }[]
  allergenList: { code: string; label: string }[]
  categoryList: { code: string; label: string }[]
  onAdopt: () => void
  adopting: boolean
  adoptLabel?: string
  /** Une offre devient la vôtre (pas une copie) : le texte le dit. */
  offer?: boolean
}) {
  if (!dish) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={dish.name}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper sm:rounded-2xl"
      >
        {dish.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={dish.imageUrl} alt="" className="aspect-[16/9] w-full object-cover" />
        ) : (
          <span
            aria-hidden
            className="flex aspect-[16/9] w-full items-center justify-center bg-cream-soft text-ink-soft"
          >
            <UtensilsCrossed className="h-8 w-8" />
          </span>
        )}

        <div className="p-5 lg:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold leading-tight text-navy">
                {dish.name}
              </h2>
              <p className="mt-1 text-xs text-ink-soft">
                {[
                  countryLabel(dish.country) || 'Origine à préciser',
                  dish.category ? refLabel(categoryList, dish.category) : null,
                  dish.difficulty ? DIFFICULTY_LABEL[dish.difficulty] : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Fermer"
              className="hit flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cream-soft text-ink-mid hover:text-navy"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {dish.description && (
            <p className="mt-3 text-sm leading-relaxed text-ink-mid">{dish.description}</p>
          )}

          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            <Stat label="portions" value={String(dish.portions)} />
            <Stat label="préparation" value={`${dish.prepMinutes} min`} prive />
            <Stat
              label="cuisson"
              value={dish.cookMinutes ? `${dish.cookMinutes} min` : '—'}
              prive
            />
          </dl>

          <Section title="Régimes couverts">
            {dish.diets.length === 0 && dish.customDiets.length === 0 ? (
              <p className="text-[13px] text-ink-soft">Aucun régime déclaré.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {dish.diets.map((d) => (
                  <span
                    key={d}
                    className="rounded-full bg-mint/50 px-2.5 py-1 text-[12px] text-mint-ink"
                  >
                    {refLabel(dietList, d)}
                  </span>
                ))}
                {dish.customDiets.map((d) => (
                  <span
                    key={d}
                    className="rounded-full bg-mint/40 px-2.5 py-1 text-xs text-mint-ink"
                  >
                    {d}
                  </span>
                ))}
              </div>
            )}
          </Section>

          <Section title="Allergènes">
            {dish.allergensNone ? (
              <p className="text-[13px] text-mint-ink">
                Aucun des 14 allergènes réglementés — déclaré explicitement.
              </p>
            ) : dish.allergens.length === 0 && dish.customAllergens.length === 0 ? (
              <p className="text-[13px] text-amber-ink">
                Non renseignés. À vérifier avant de publier votre copie.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {dish.allergens.map((a) => (
                  <span
                    key={a}
                    className="rounded-full bg-red-50 px-2.5 py-1 text-[12px] text-red-700"
                  >
                    {refLabel(allergenList, a)}
                  </span>
                ))}
                {dish.customAllergens.map((a) => (
                  <span
                    key={a}
                    className="rounded-full bg-red-50 px-2.5 py-1 text-xs text-red-700"
                  >
                    {a}
                  </span>
                ))}
              </div>
            )}
          </Section>

          <p className="mt-4 rounded-xl bg-cream-soft px-3.5 py-3 text-[12px] leading-relaxed text-ink-mid">
            La recette — ingrédients, étapes, réchauffage — n’est pas montrée
            ici. {offer
              ? 'Elle arrive avec le plat quand vous l’acceptez, et vous pourrez la modifier comme la vôtre.'
              : 'Elle arrive avec votre copie, et vous pourrez la modifier comme la vôtre.'}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {dish.adoptedCopyId ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-ink">
                  <Check className="h-3.5 w-3.5" aria-hidden /> Déjà dans vos plats
                </span>
                <Link
                  href={`/espace-chef/recettes/${dish.adoptedCopyId}`}
                  className="btn btn-outline text-xs"
                >
                  Ouvrir ma copie
                </Link>
              </>
            ) : (
              <button onClick={onAdopt} disabled={adopting} className="btn btn-primary text-xs">
                {adoptLabel}
              </button>
            )}
            <button onClick={onClose} className="btn btn-outline text-xs">
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  prive,
}: {
  label: string
  value: string
  /** Absent de la vitrine publique : on le dit (temps et calories). */
  prive?: boolean
}) {
  return (
    <div className="rounded-xl bg-cream-soft p-2.5">
      <dt className="flex items-center justify-center gap-0.5 text-xs uppercase tracking-wide text-ink-soft">
        {label}
        {prive && (
          <InfoPopover label={`Qui voit la ${label} ?`}>
            Visible par vous seulement, pas par les clients.
          </InfoPopover>
        )}
      </dt>
      <dd className="font-display text-base font-bold text-navy">{value}</dd>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
        {title}
      </p>
      {children}
    </div>
  )
}
