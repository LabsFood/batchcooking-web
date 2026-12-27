'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, ChevronLeft } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { ApiError } from '@/lib/api/client'
import {
  usePlanGroceries,
  useSetPantry,
  type GroceryLine,
  type PlanGroceries,
} from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { adresseReserver, de, pluriel, prenomDe } from '@/lib/client/menu-semaine'
import { displayQuantity } from '@/lib/recipe-fields'
import { cn } from '@/lib/utils'
import { MenuErreur, MenuSkeleton } from './Etats'
import { BarreBasse } from '@/components/shared/BarreBasse'
import { LignePrix, RecapMontants } from './Recap'

/** Les courses du menu, avant de réserver : par rayon, avec ce qui est déjà à la maison. */
export function CoursesDuMenu() {
  const courses = usePlanGroceries()
  const router = useRouter()
  const sansMenu = courses.error instanceof ApiError && courses.error.status === 404

  if (courses.isPending) return <MenuSkeleton />
  if (sansMenu) {
    return (
      <div className="panel mx-auto max-w-xl p-8 text-center">
        <h2 className="font-display text-xl font-bold text-navy">Aucun menu en préparation</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-mid">
          La liste se calcule d’après les plats de votre menu. Commencez par le composer.
        </p>
        <Link href="/espace-client/ma-semaine" className="btn btn-navy mt-5">
          Composer mon menu
        </Link>
      </div>
    )
  }
  if (courses.isLoadingError) return <MenuErreur error={courses.error} onRetry={() => courses.refetch()} />

  const { plan } = courses.data
  const reserver = (
    <button
      type="button"
      className="btn btn-amber w-full"
      disabled={!plan.ready}
      onClick={() => router.push(adresseReserver(plan))}
    >
      {plan.ready ? 'Réserver' : 'Votre menu n’est pas complet'}
      {plan.ready && <ArrowRight className="icon-arrow h-4 w-4" aria-hidden />}
    </button>
  )

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
      <Liste courses={courses.data} />
      <aside className="panel mt-6 space-y-4 p-5 lg:sticky lg:top-28 lg:mt-0 lg:space-y-5 lg:p-6">
        <h2 className="panel-title">Votre session</h2>
        <RecapMontants plan={plan} />
        <div className="hidden lg:block">{reserver}</div>
      </aside>
      <BarreBasse className="space-y-3">
        <LignePrix plan={plan} />
        {reserver}
      </BarreBasse>
    </div>
  )
}

function Liste({ courses }: { courses: PlanGroceries }) {
  const { plan, groups, providedByChef, fromHistory } = courses
  const prenom = prenomDe(plan.chef.displayName)
  const parChef = plan.offer.shoppingIncluded

  return (
    <div className="space-y-5">
      <Link href="/espace-client/ma-semaine" className="btn btn-outline">
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Menu
      </Link>
      <p className="text-[15px] leading-relaxed text-ink-mid">
        Calculées depuis les recettes {de(prenom)} pour {pluriel(plan.persons, 'personne')}.{' '}
        {parChef
          ? `${prenom} les achète, vous les remboursez sur ticket.`
          : 'Avec cette formule, vous les faites avant la session.'}
      </p>
      {fromHistory > 0 && (
        <p className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-[13px] font-semibold leading-snug text-mint-ink">
          <Check className="h-4 w-4 shrink-0" aria-hidden />
          {pluriel(fromHistory, 'produit pré-coché', 'produits pré-cochés')} d’après vos semaines
          précédentes
        </p>
      )}

      {groups.map((group) => (
        <section key={group.aisle} aria-labelledby={`rayon-${group.aisle}`}>
          <h2
            id={`rayon-${group.aisle}`}
            className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-ink-soft"
          >
            {group.label}
          </h2>
          <ul className="panel divide-y divide-[var(--line)] overflow-hidden">
            {group.lines.map((line) => (
              <Ligne key={`${line.name}-${line.unit}`} line={line} />
            ))}
          </ul>
        </section>
      ))}

      {providedByChef.length > 0 && (
        <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-ink-soft">
          <span>
            {prenom} apporte : {providedByChef.map((p) => p.name.toLowerCase()).join(', ')}.
          </span>
          <InfoPopover label="Pourquoi ces produits ne sont-ils pas à acheter ?">
            {prenom} vient avec ses produits de base. Ils ne sont pas sur votre ticket.
          </InfoPopover>
        </p>
      )}
    </div>
  )
}

function Ligne({ line }: { line: GroceryLine }) {
  const garder = useSetPantry()
  const toast = useToast()
  const quantite = displayQuantity(line.qty, line.unit)
  const note = line.alreadyHave
    ? line.haveFrom === 'history'
      ? 'toujours chez vous'
      : 'déjà chez vous'
    : line.haveQty !== null
      ? `il en manque ${displayQuantity(line.toBuyQty, line.unit)}`
      : line.haveNote

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-[15px] font-semibold leading-snug text-navy',
            line.alreadyHave && 'text-ink-soft line-through',
          )}
        >
          {line.name}
          {line.optional && <span className="font-normal text-ink-soft"> (facultatif)</span>}
        </p>
        <p className="mt-0.5 text-[13px] tabular-nums text-ink-soft">
          {quantite}
          {note && <span className="font-semibold text-mint-ink"> · {note}</span>}
        </p>
      </div>
      <button
        type="button"
        aria-pressed={line.alreadyHave}
        aria-label={`${line.name} : j’en ai déjà`}
        onClick={() =>
          garder.mutate([{ name: line.name, unit: line.unit, have: !line.alreadyHave }], {
            onError: (e) =>
              toast.error('Non enregistré', apiMessage(e, 'Réessayez dans un instant.')),
          })
        }
        className={cn(
          'inline-flex min-h-10 min-w-[5.25rem] shrink-0 items-center justify-center gap-1 rounded-xl border px-3 text-[13px] font-semibold transition-colors',
          line.alreadyHave
            ? 'border-transparent bg-mint text-mint-ink'
            : 'border-[var(--line-strong)] bg-paper text-navy hover:bg-cream-soft',
        )}
      >
        {line.alreadyHave && <Check className="h-3.5 w-3.5" aria-hidden />}
        {line.alreadyHave ? 'Je l’ai' : 'J’ai déjà'}
      </button>
    </li>
  )
}
