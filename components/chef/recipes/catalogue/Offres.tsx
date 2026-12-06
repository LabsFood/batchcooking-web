'use client'

import { useState } from 'react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { useAllergens, useDiets, useDishCategories } from '@/lib/api/referentials'
import { useAnswerOffer, useOffers } from '@/lib/api/chef-catalog'
import { apiMessage } from '@/lib/api/messages'
import type { SuggestionDish } from './constantes'
import { SuggestionCard, SuggestionMenuCard } from './Suggestions'
import { SuggestionDialog } from './SuggestionDialog'

// ── Offres : préparées pour ce batch cooker seul ────────────────────────────

/** L'offre qu'on s'apprête à accepter ou refuser, le temps de le confirmer. */
interface AnswerOffer {
  id: string
  nom: string
  genre: 'plat' | 'carte'
  accept: boolean
}

/**
 * Ce que Lab's Food a réservé à ce batch cooker depuis la console
 * (`GET /me/offers`). Personne d'autre ne le voit. Accepter le lui transfère
 * tel quel, en brouillon (pas une copie) ; refuser le rend à Lab's Food.
 * Rien ne s'affiche quand il n'y a pas d'offre.
 */
export function OffersSection() {
  const toast = useToast()
  const query = useOffers()
  const answer = useAnswerOffer()
  const diets = useDiets()
  const allergens = useAllergens()
  const categories = useDishCategories()
  const [aRepondre, setARepondre] = useState<AnswerOffer | null>(null)
  const [detail, setDetail] = useState<SuggestionDish | null>(null)

  const { dishes = [], menus = [] } = query.data ?? {}
  if (dishes.length === 0 && menus.length === 0) return null

  function confirmer() {
    const quoi = aRepondre
    if (!quoi) return
    answer.mutate(
      { id: quoi.id, accept: quoi.accept },
      {
        onSuccess: () => {
          setARepondre(null)
          setDetail(null)
          if (quoi.accept) {
            toast.success(
              `« ${quoi.nom} » ${quoi.genre === 'plat' ? 'est dans vos plats' : 'est dans vos cartes'}`,
              'En brouillon : relisez-le, puis publiez-le quand il vous convient.',
            )
          } else {
            toast.success(`« ${quoi.nom} » refusé`, 'Il retourne à Lab’s Food.')
          }
        },
        onError: (e) =>
          toast.error(
            quoi.accept ? 'L’acceptation a échoué' : 'Le refus a échoué',
            apiMessage(e),
          ),
      },
    )
  }

  const n = dishes.length + menus.length

  return (
    <section
      aria-labelledby="offres-titre"
      className="space-y-5 rounded-3xl border border-amber/40 bg-amber-soft/40 p-5 lg:p-6"
    >
      <div>
        <h2 id="offres-titre" className="font-display text-lg font-bold text-navy">
          Préparé pour vous seul
          <span className="ml-2 text-sm font-normal text-ink-soft">{n}</span>
        </h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-mid">
          Lab’s Food vous réserve {n > 1 ? 'ces recettes' : 'cette recette'} : aucun
          autre batch cooker ne {n > 1 ? 'les' : 'la'} voit. En acceptant,{' '}
          <strong className="font-semibold text-navy">
            {n > 1 ? 'elles deviennent les vôtres' : 'elle devient la vôtre'}
          </strong>
          , en brouillon. En refusant, {n > 1 ? 'elles retournent' : 'elle retourne'} à
          Lab’s Food.
        </p>
      </div>

      {dishes.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {dishes.map((d) => (
            <SuggestionCard
              key={d.id}
              dish={d}
              dietList={diets}
              allergenList={allergens}
              categoryList={categories}
              onOpen={() => setDetail(d)}
              onAdopt={() => setARepondre({ id: d.id, nom: d.name, genre: 'plat', accept: true })}
              onDecline={() =>
                setARepondre({ id: d.id, nom: d.name, genre: 'plat', accept: false })
              }
              adopting={answer.isPending}
              adoptLabel="Accepter"
            />
          ))}
        </ul>
      )}

      {menus.length > 0 && (
        <ul className="space-y-4">
          {menus.map((m) => (
            <SuggestionMenuCard
              key={m.id}
              menu={m}
              onAdopt={() => setARepondre({ id: m.id, nom: m.title, genre: 'carte', accept: true })}
              onDecline={() =>
                setARepondre({ id: m.id, nom: m.title, genre: 'carte', accept: false })
              }
              adopting={answer.isPending}
              adoptLabel="Accepter cette carte"
            />
          ))}
        </ul>
      )}

      <SuggestionDialog
        dish={detail}
        onClose={() => setDetail(null)}
        dietList={diets}
        allergenList={allergens}
        categoryList={categories}
        onAdopt={() =>
          detail &&
          setARepondre({ id: detail.id, nom: detail.name, genre: 'plat', accept: true })
        }
        adopting={answer.isPending}
        adoptLabel="Accepter ce plat"
        offer
      />

      <ConfirmDialog
        open={aRepondre !== null}
        onClose={() => setARepondre(null)}
        onConfirm={confirmer}
        pending={answer.isPending}
        tone={aRepondre?.accept === false ? 'danger' : 'primary'}
        title={
          aRepondre
            ? aRepondre.accept
              ? `Accepter « ${aRepondre.nom} » ?`
              : `Refuser « ${aRepondre.nom} » ?`
            : ''
        }
        lead={
          aRepondre?.accept
            ? aRepondre.genre === 'plat'
              ? 'Le plat entre dans vos plats, en brouillon : il est à vous, vous le modifiez, le publiez ou le supprimez librement.'
              : 'La carte entre dans vos cartes, en brouillon, et ses plats sont copiés dans vos plats : tout est à vous.'
            : 'Elle retourne à Lab’s Food, qui pourra la proposer à quelqu’un d’autre. Vous ne la verrez plus ici.'
        }
        detail={
          aRepondre?.accept
            ? 'Votre accord est enregistré, comme pour une adoption.'
            : undefined
        }
        confirmLabel={
          answer.isPending
            ? 'Un instant…'
            : aRepondre?.accept
              ? 'Oui, accepter'
              : 'Oui, refuser'
        }
      />
    </section>
  )
}
