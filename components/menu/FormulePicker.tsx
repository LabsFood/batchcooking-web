'use client'

import Link from 'next/link'
import { ArrowRight, Check, ShoppingBasket } from 'lucide-react'
import type { PublicServiceOffer } from '@/lib/api/menus'
import {
  offerCoursesLabel,
  offerEuros,
  offerFormulaAfterTaxCents,
  platsLabel,
} from '@/lib/api/service-offers'
import { comprisLabel, supplementsLabel } from '@/lib/offres/supplements'
import { Prix } from '@/components/shared/Prix'

/** Les formules d'un chef, en tête de sa carte : elles fixent combien de plats cocher. */
export function FormulePicker({
  chefName,
  loading,
  offres,
  chosenId,
  onPick,
}: {
  chefName: string
  loading: boolean
  offres: PublicServiceOffer[]
  chosenId: string | null
  onPick: (o: PublicServiceOffer) => void
}) {
  const prenom = chefName.split(/\s+/)[0] || 'Votre batch cooker'
  return (
    <div className="mb-6">
      <p className="mb-3 text-sm font-semibold text-navy">1. Choisissez votre formule</p>
      {loading ? (
        <div className="h-16 animate-pulse rounded-2xl bg-cream-soft" />
      ) : offres.length === 0 ? (
        <div className="rounded-2xl border border-amber/40 bg-amber-soft/50 p-4">
          <p className="text-[13px] leading-relaxed text-navy">
            {chefName} n’a pas encore publié ses formules : il n’est pas réservable en ligne.
          </p>
          <Link href="/espace-client/personnalisation" className="btn btn-outline mt-3 text-xs">
            Faire une demande sur mesure
            <ArrowRight className="icon-arrow h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        /*
          Une formule par ligne, comme une liste de choix : côte à côte dans la
          colonne de la carte, le prix prenait toute la place et le nom se
          cassait mot par mot. Le nom et ce qu'elle comprend à gauche, le prix
          aligné à droite, et la formule retenue se reconnaît à son cadre ambre
          et à sa coche, pas à un aplat de couleur.
        */
        <div role="radiogroup" aria-label="Formules" className="space-y-2">
          {offres.map((o) => {
            const choisie = o.id === chosenId
            const courses = offerCoursesLabel(o, prenom)
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={choisie}
                onClick={() => onPick(o)}
                className={`flex w-full items-start gap-3 rounded-xl border bg-paper px-4 py-3 text-left transition-colors sm:gap-4 ${
                  choisie
                    ? 'border-amber shadow-[inset_0_0_0_1px_var(--amber)]'
                    : 'border-[var(--line-strong)] hover:border-[rgba(31,42,55,0.32)]'
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    choisie ? 'border-navy bg-navy text-white' : 'border-[var(--line-strong)] bg-paper'
                  }`}
                >
                  {choisie && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  {/* Étroit, le prix passe sous le nom : côte à côte, il l'écrasait. */}
                  <span className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-bold leading-snug text-navy">
                        {o.name}
                      </span>
                      {o.mealsIncluded ? (
                        <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                          {platsLabel(o.mealsIncluded)}
                        </span>
                      ) : null}
                      {/* Pour qui est ce prix, et ce que coûte une personne ou une
                          portion de plus : dit avant de choisir, pas après. */}
                      {o.supplements && (
                        <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                          {comprisLabel(o.supplements)}, puis {supplementsLabel(o.supplements)}
                        </span>
                      )}
                      {/* Ce que le batch cooker dit de sa formule : le client la
                          choisit en sachant ce qu'elle comprend. */}
                      {o.description?.trim() && (
                        <span className="mt-1.5 block whitespace-pre-line text-xs leading-relaxed text-ink-mid">
                          {o.description.trim()}
                        </span>
                      )}
                    </span>
                    <Prix
                      // La formule seule (02/12), reste à charge d'abord : le
                      // forfait courses est une option, dit sur sa propre ligne.
                      apresCredit={offerEuros(offerFormulaAfterTaxCents(o))}
                      total={offerEuros(o.priceCents)}
                      taille="md"
                      className="shrink-0 sm:text-right sm:[&>p]:justify-end"
                    />
                  </span>
                  {/* Les courses, à part : offertes, en option avec leur montant,
                      ou à la charge du client. Le client sait avant de choisir
                      ce qu'il paiera s'il les confie au batch cooker. */}
                  <span className="mt-2.5 flex items-start gap-2 border-t border-[var(--line)] pt-2 text-xs leading-relaxed text-ink-mid">
                    <ShoppingBasket aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-soft" />
                    <span>
                      <span className="font-semibold text-navy">{courses.titre}</span> : {courses.detail}
                    </span>
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-soft">
        Envie d’autres plats, ou de plus de plats ? Proposez vos repas dans une{' '}
        <Link
          href="/espace-client/personnalisation"
          className="font-semibold text-navy underline underline-offset-2 hover:text-amber-deep"
        >
          demande sur-mesure
        </Link>
        .
      </p>
    </div>
  )
}
