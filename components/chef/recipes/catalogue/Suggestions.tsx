'use client'

import { useState } from 'react'
import { Check, Clock, Flame, Users, UtensilsCrossed } from 'lucide-react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { countryLabel } from '@/lib/chef/countries'
import { refLabel, useAllergens, useDiets, useDishCategories } from '@/lib/api/referentials'
import { DIFFICULTY_LABEL, useAdoptSuggestion, useSuggestions } from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'
import type { SuggestionDish, SuggestionMenu } from './constantes'
import { Empty, Failure, TabSkeleton } from './Etats'
import { SuggestionDialog } from './SuggestionDialog'
import { MenuDishRow } from './MenusTab'

/** Ce qu'on s'apprête à adopter, le temps de le confirmer. */
interface ADopter {
  id: string
  nom: string
  genre: 'plat' | 'carte'
}

export function SuggestionsTab() {
  const toast = useToast()
  const query = useSuggestions()
  const adopt = useAdoptSuggestion()
  const diets = useDiets()
  const allergens = useAllergens()
  const categories = useDishCategories()
  const [aDopter, setADopter] = useState<ADopter | null>(null)
  const [detail, setDetail] = useState<SuggestionDish | null>(null)

  /*
   * L'API exige `{ consent: true }` et **enregistre** ce consentement : elle
   * ne copie rien chez quelqu'un sans qu'il l'ait voulu. L'envoyer au clic,
   * sans rien demander, viderait la garantie de son sens. On demande donc,
   * une fois, avant de copier.
   */
  function confirmerAdoption() {
    const quoi = aDopter
    if (!quoi) return
    adopt.mutate(
      { id: quoi.id, consent: true },
      {
        onSuccess: () => {
          setADopter(null)
          setDetail(null)
          toast.success(
            `« ${quoi.nom} » ${quoi.genre === 'plat' ? 'ajouté à vos plats' : 'ajoutée à vos cartes'}`,
            'Une copie, en brouillon : modifiez-la comme vous voulez.',
          )
        },
        onError: (e) =>
          toast.error('L’adoption a échoué', apiMessage(e)),
      },
    )
  }

  if (query.isPending) return <TabSkeleton layout="propositions" />
  if (query.isError) return <Failure onRetry={() => query.refetch()} what="les propositions" />

  const { dishes = [], menus = [] } = query.data ?? {}

  if (dishes.length === 0 && menus.length === 0) {
    return (
      <Empty
        icon={UtensilsCrossed}
        title="Rien à vous proposer aujourd’hui"
        text="Lab’s Food publie des plats et des cartes prêts à adopter. Quand il y en aura, ils apparaîtront ici."
      />
    )
  }

  return (
    <section className="space-y-7">
      <p className="max-w-prose text-sm leading-relaxed text-ink-mid">
        Adopter crée <strong className="font-semibold text-navy">une copie chez vous</strong> :
        vous la modifiez comme n’importe quel plat, et l’original reste à Lab’s Food.
      </p>

      {dishes.length > 0 && (
        <div>
          <h3 className="font-display text-base font-bold text-navy">
            Des plats
            <span className="ml-2 text-sm font-normal text-ink-soft">{dishes.length}</span>
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {dishes.map((d) => (
              <SuggestionCard
                key={d.id}
                dish={d}
                dietList={diets}
                allergenList={allergens}
                categoryList={categories}
                onOpen={() => setDetail(d)}
                onAdopt={() => setADopter({ id: d.id, nom: d.name, genre: 'plat' })}
                adopting={adopt.isPending}
              />
            ))}
          </ul>
        </div>
      )}

      {menus.length > 0 && (
        <div>
          <h3 className="font-display text-base font-bold text-navy">
            Des cartes entières
            <span className="ml-2 text-sm font-normal text-ink-soft">{menus.length}</span>
          </h3>
          <ul className="mt-3 space-y-4">
            {menus.map((m) => (
              <SuggestionMenuCard
                key={m.id}
                menu={m}
                onAdopt={() => setADopter({ id: m.id, nom: m.title, genre: 'carte' })}
                adopting={adopt.isPending}
              />
            ))}
          </ul>
        </div>
      )}

      {/* La fiche complète d'une proposition, avant de décider. */}
      <SuggestionDialog
        dish={detail}
        onClose={() => setDetail(null)}
        dietList={diets}
        allergenList={allergens}
        categoryList={categories}
        onAdopt={() =>
          detail && setADopter({ id: detail.id, nom: detail.name, genre: 'plat' })
        }
        adopting={adopt.isPending}
      />

      {/* Le consentement, demandé une fois, puis enregistré par l'API. */}
      <ConfirmDialog
        open={aDopter !== null}
        onClose={() => setADopter(null)}
        onConfirm={confirmerAdoption}
        pending={adopt.isPending}
        title={aDopter ? `Adopter « ${aDopter.nom} » ?` : ''}
        lead={`Une copie entre dans vos ${
          aDopter?.genre === 'plat' ? 'plats' : 'cartes'
        }, en brouillon : vous la modifiez, la publiez ou la supprimez librement. L’original reste à Lab’s Food.`}
        detail="Si Lab’s Food corrige plus tard les allergènes, les régimes ou le pays, votre copie est signalée et vous êtes prévenu — elle n’est jamais modifiée à votre place."
        confirmLabel={adopt.isPending ? 'Copie en cours…' : 'Oui, adopter'}
      />
    </section>
  )
}

export function SuggestionCard({
  dish,
  dietList,
  allergenList,
  categoryList,
  onOpen,
  onAdopt,
  adopting,
  adoptLabel = 'Adopter',
  onDecline,
}: {
  dish: SuggestionDish
  dietList: { code: string; label: string }[]
  allergenList: { code: string; label: string }[]
  categoryList: { code: string; label: string }[]
  onOpen: () => void
  onAdopt: () => void
  adopting: boolean
  adoptLabel?: string
  /** Une offre se refuse ; une suggestion commune s'ignore. */
  onDecline?: () => void
}) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-paper">
      <button
        type="button"
        onClick={onOpen}
        className="group block text-left"
        aria-label={`Voir le détail de ${dish.name}`}
      >
        {dish.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dish.imageUrl}
            alt=""
            className="aspect-[4/3] w-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex aspect-[4/3] w-full items-center justify-center bg-cream-soft text-ink-soft"
          >
            <UtensilsCrossed className="h-7 w-7" />
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col p-4">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            onClick={onOpen}
            className="font-display text-base font-bold leading-tight text-navy underline-offset-2 hover:underline"
          >
            {dish.name}
          </button>
          {/* Mis en vedette par l'équipe dans la console : l'API l'envoie en tête. */}
          {dish.isFeatured && (
            <span className="status status-warn">
              <Flame className="h-4 w-4" aria-hidden /> Vedette
            </span>
          )}
          {dish.category && (
            <span className="rounded-lg bg-cream-soft px-2 py-0.5 text-xs font-semibold text-ink-mid">
              {refLabel(categoryList, dish.category)}
            </span>
          )}
        </p>

        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-soft">
          <span>{countryLabel(dish.country) || 'Origine à préciser'}</span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" aria-hidden /> {dish.portions}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden />
            {dish.cookMinutes
              ? `${dish.prepMinutes} + ${dish.cookMinutes} min`
              : `${dish.prepMinutes} min`}
          </span>
          {dish.difficulty && <span>{DIFFICULTY_LABEL[dish.difficulty]}</span>}
        </p>

        {dish.description && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ink-mid">
            {dish.description}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {dish.diets.slice(0, 3).map((d) => (
            <span
              key={d}
              className="rounded-full bg-mint/50 px-2 py-0.5 text-xs text-mint-ink"
            >
              {refLabel(dietList, d)}
            </span>
          ))}
          {dish.allergensNone ? (
            <span className="rounded-full bg-cream-soft px-2 py-0.5 text-xs text-navy">
              Sans allergène
            </span>
          ) : (
            dish.allergens.slice(0, 2).map((a) => (
              <span key={a} className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">
                {refLabel(allergenList, a)}
              </span>
            ))
          )}
        </div>

        <div className="mt-auto pt-3.5">
          {dish.adoptedCopyId ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-ink">
              <Check className="h-3.5 w-3.5" aria-hidden /> Déjà dans vos plats
            </span>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button onClick={onAdopt} disabled={adopting} className="btn btn-primary text-xs">
                {adoptLabel}
              </button>
              <button onClick={onOpen} className="btn btn-outline text-xs">
                Voir le détail
              </button>
              {onDecline && (
                <button
                  onClick={onDecline}
                  disabled={adopting}
                  className="px-2 text-xs font-semibold text-ink-mid underline-offset-2 hover:text-navy hover:underline disabled:opacity-50"
                >
                  Refuser
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export function SuggestionMenuCard({
  menu,
  onAdopt,
  adopting,
  adoptLabel = 'Adopter cette carte',
  onDecline,
}: {
  menu: SuggestionMenu
  onAdopt: () => void
  adopting: boolean
  adoptLabel?: string
  onDecline?: () => void
}) {
  return (
    <li className="rounded-2xl bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-tight text-navy">{menu.title}</p>
          <p className="mt-0.5 text-xs text-ink-soft">
            {menu.dishes.length} plat{menu.dishes.length > 1 ? 's' : ''}
          </p>
          {menu.pitch && (
            <p className="mt-1.5 max-w-prose text-[13px] leading-relaxed text-ink-mid">
              {menu.pitch}
            </p>
          )}
        </div>
        {menu.adoptedCopyId ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-mint-ink">
            <Check className="h-3.5 w-3.5" aria-hidden /> Déjà dans vos cartes
          </span>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button onClick={onAdopt} disabled={adopting} className="btn btn-primary text-xs">
              {adoptLabel}
            </button>
            {onDecline && (
              <button
                onClick={onDecline}
                disabled={adopting}
                className="px-2 text-xs font-semibold text-ink-mid underline-offset-2 hover:text-navy hover:underline disabled:opacity-50"
              >
                Refuser
              </button>
            )}
          </div>
        )}
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {menu.dishes.map((d) => (
          <MenuDishRow key={d.id} dish={d} />
        ))}
      </ul>
    </li>
  )
}
