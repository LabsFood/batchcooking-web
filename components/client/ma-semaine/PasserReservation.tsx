'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import type { LastSession, MealPlan } from '@/lib/api/meal-plan'
import { jourDeParis, jourMois } from '@/lib/client/jours'
import {
  adresseAutreFormule,
  adresseReserver,
  adresseSurMesure,
  manque,
  pluriel,
  prenomDe,
  refaitLaDerniere,
} from '@/lib/client/menu-semaine'
import { cn } from '@/lib/utils'
import { BarreBasse } from '@/components/shared/BarreBasse'

/** Trois façons de réserver le menu, une conseillée d'après ce qu'il contient. */
export function PasserReservation({
  plan,
  derniere,
}: {
  plan: MealPlan
  derniere: LastSession | null
}) {
  const router = useRouter()
  const reprise = refaitLaDerniere(plan, derniere)
  const { mealsIncluded } = plan.offer
  const blocage = manque(plan)
  // Plus de plats que la formule n'en comprend : aucune formule ne le prend tel quel.
  const depasse = mealsIncluded !== null && plan.items.length > mealsIncluded
  const conseille = depasse ? 'sur-mesure' : 'refaire'

  const choix = [
    {
      id: 'refaire',
      titre: reprise
        ? `Refaire ma prestation du ${jourMois(jourDeParis(reprise.startsAt))}`
        : 'Réserver ce menu',
      sous: reprise
        ? 'Même batch cooker, même formule. Vous choisissez la date.'
        : `Avec ${prenomDe(plan.chef.displayName)}, formule « ${plan.offer.name} ». Vous choisissez la date.`,
      vers: adresseReserver(plan),
      empeche: blocage,
    },
    {
      id: 'nouvelle',
      titre: 'Réserver une nouvelle prestation',
      sous: 'Une autre formule ou un autre batch cooker.',
      vers: adresseAutreFormule(plan),
      empeche: null,
    },
    {
      id: 'sur-mesure',
      titre: 'Demander une offre sur mesure',
      sous: 'Si votre menu dépasse la formule : le batch cooker vous fait un prix.',
      vers: adresseSurMesure(plan),
      empeche: null,
    },
  ]
  const [choisi, setChoisi] = useState(
    choix.find((c) => c.id === conseille && !c.empeche)?.id ?? 'nouvelle',
  )
  const vers = choix.find((c) => c.id === choisi)!.vers
  const continuer = (
    <button type="button" className="btn btn-amber w-full" onClick={() => router.push(vers)}>
      Continuer
    </button>
  )

  return (
    // Page courte : la hauteur garde la barre contre la navigation du téléphone.
    <div className="mx-auto flex min-h-[calc(100dvh-13rem)] max-w-2xl flex-col lg:block lg:min-h-0">
      <Link
        href="/espace-client/ma-semaine/assistant"
        className="btn btn-outline mb-4 self-start"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Assistant
      </Link>
      <p className="mb-3 text-sm leading-relaxed text-ink-mid">
        Votre menu de {pluriel(plan.items.length, 'plat')} est gardé, quel que soit votre choix.
      </p>
      <div role="radiogroup" aria-label="Comment réserver" className="mb-6 space-y-3">
        {choix.map((c) => {
          const coche = choisi === c.id
          return (
            <label
              key={c.id}
              className={cn(
                'panel block p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber sm:p-5',
                coche ? '!border-amber shadow-[inset_0_0_0_1px_var(--amber)]' : '',
                c.empeche ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
              )}
            >
              <input
                type="radio"
                name="reservation"
                className="sr-only"
                checked={coche}
                disabled={!!c.empeche}
                onChange={() => setChoisi(c.id)}
              />
              <span className="block text-[15px] font-semibold leading-snug text-navy">
                {c.titre}
              </span>
              <span className="mt-1 block text-[13px] leading-relaxed text-ink-mid">{c.sous}</span>
              {c.empeche ? (
                <span className="mt-2 block text-[13px] font-semibold text-amber-ink">
                  Avant de réserver ce menu : {c.empeche.charAt(0).toLowerCase() + c.empeche.slice(1)}.{' '}
                  <Link
                    href="/espace-client/ma-semaine"
                    className="underline underline-offset-2"
                  >
                    Ouvrir mon menu
                  </Link>
                </span>
              ) : (
                c.id === conseille && (
                  <span className="mt-2 inline-block rounded-full bg-mint px-2.5 py-0.5 text-[12px] font-semibold text-mint-ink">
                    Conseillé pour vous
                  </span>
                )
              )}
            </label>
          )
        })}
      </div>
      <div className="hidden lg:block">{continuer}</div>
      <BarreBasse className="mt-auto">{continuer}</BarreBasse>
    </div>
  )
}
