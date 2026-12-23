'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { useReplaceDish, type LastSession, type MealPlan } from '@/lib/api/meal-plan'
import { apiMessage } from '@/lib/api/messages'
import { jourDeParis, jourMois } from '@/lib/client/jours'
import { adresseReserver, refaitLaDerniere } from '@/lib/client/menu-semaine'
import { BulleArtemis, Paragraphes } from './Bulles'

const JOURS_FRAIS = 7

/** Le menu du dimanche se montre la semaine où il a été préparé, pas après. */
export const menuPrepare = (plan: MealPlan) =>
  plan.prepared && Date.now() - new Date(plan.prepared.at).getTime() < JOURS_FRAIS * 86_400_000
    ? plan.prepared
    : null

/**
 * Le menu qui se souvient : chaque plat dit pourquoi il est là, et ce qui a été écarté
 * est nommé. La liste est le menu lui-même : un plat remplacé y est remplacé aussitôt.
 */
export function MenuPrepare({
  plan,
  prepare,
  derniere,
  occupe,
}: {
  plan: MealPlan
  prepare: { at: string; leftOut: string[] }
  derniere: LastSession | null
  occupe: boolean
}) {
  const [retires, setRetires] = useState<string[]>([])
  const remplacer = useReplaceDish()
  const [enCours, setEnCours] = useState(false)
  const toast = useToast()
  const jour = jourDeParis(prepare.at)
  const dimanche = new Date(`${jour}T12:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'long',
    timeZone: 'UTC',
  })
  const reprise = refaitLaDerniere(plan, derniere)
  const aRemplacer = plan.items.filter((item) => retires.includes(item.id))

  async function remplacerDecoches() {
    setEnCours(true)
    try {
      // Un par un : chaque remplaçant doit savoir quels plats sont déjà au menu.
      for (const item of aRemplacer) await remplacer.mutateAsync({ itemId: item.id })
    } catch (e) {
      toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.'))
    } finally {
      setRetires([])
      setEnCours(false)
    }
  }

  return (
    <BulleArtemis large>
      <Paragraphes
        textes={[
          `**${dimanche.charAt(0).toUpperCase()}${dimanche.slice(1)} ${jourMois(jour)}** Votre menu de la semaine est prêt, d’après ce que vous avez aimé :`,
        ]}
      />
      <ul className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line-strong)]">
        {plan.items.map((item) => (
          <li key={item.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
              <input
                type="checkbox"
                className="case-plat"
                checked={!retires.includes(item.id)}
                disabled={occupe || enCours}
                onChange={(e) =>
                  setRetires((ids) =>
                    e.target.checked ? ids.filter((id) => id !== item.id) : [...ids, item.id],
                  )
                }
              />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-snug text-navy">
                  {item.dish.name}
                </span>
                {item.reason && (
                  <span className="block text-[13px] leading-snug text-ink-soft">
                    {item.reason}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <Paragraphes textes={prepare.leftOut} />
      <div className="flex flex-wrap gap-2 pt-0.5">
        {aRemplacer.length > 0 ? (
          <button
            type="button"
            className="btn btn-amber"
            disabled={occupe || enCours}
            onClick={() => void remplacerDecoches()}
          >
            {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {aRemplacer.length > 1 ? `Remplacer ces ${aRemplacer.length} plats` : 'Remplacer ce plat'}
          </button>
        ) : plan.ready ? (
          <Link href={adresseReserver(plan)} className="btn btn-amber">
            {reprise
              ? `Refaire ma prestation du ${jourMois(jourDeParis(reprise.startsAt))}`
              : 'Réserver ce menu'}
          </Link>
        ) : (
          <Link href="/espace-client/ma-semaine" className="btn btn-amber">
            Compléter mon menu
          </Link>
        )}
        <Link href="/espace-client/ma-semaine/reserver" className="btn btn-outline">
          Autre choix
        </Link>
      </div>
      <p className="text-[13px] leading-relaxed text-ink-soft">
        <Link
          href="/espace-client/profil/artemis"
          className="font-semibold text-navy underline underline-offset-2"
        >
          Voir ce qu’Artemis retient
        </Link>
      </p>
    </BulleArtemis>
  )
}
